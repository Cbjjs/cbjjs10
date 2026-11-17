import { emailAdmin } from './emailAuth.ts';
import { LEASE_MS } from './emailCampaignDelivery.ts';

function ensureNoError(error: unknown): void {
  if (error) throw error;
}

export async function claimEmailCampaign(nowIso: string) {
  const { data: resumable, error: resumableError } = await emailAdmin.from('email_campaigns')
    .select('*').eq('status', 'RUNNING').lt('locked_until', nowIso)
    .order('scheduled_at', { ascending: true }).limit(1).maybeSingle();
  ensureNoError(resumableError);

  let candidate = resumable;
  if (!candidate) {
    const { data: scheduled, error: scheduledError } = await emailAdmin.from('email_campaigns')
      .select('*').eq('status', 'SCHEDULED').lte('scheduled_at', nowIso)
      .order('scheduled_at', { ascending: true }).limit(1).maybeSingle();
    ensureNoError(scheduledError);
    candidate = scheduled;
  }
  if (!candidate) return null;

  let claimQuery = emailAdmin.from('email_campaigns').update({
    status: 'RUNNING',
    locked_until: new Date(Date.now() + LEASE_MS).toISOString(),
    ...(candidate.status === 'SCHEDULED' ? { started_at: nowIso, last_error: null } : {}),
  }).eq('id', candidate.id).eq('status', candidate.status);
  if (candidate.status === 'RUNNING') claimQuery = claimQuery.lt('locked_until', nowIso);
  const { data: campaign, error: claimError } = await claimQuery.select('*').maybeSingle();
  ensureNoError(claimError);
  if (!campaign) return null;

  console.log(`[email-campaign-send] Claimed campaign ${campaign.id} (${candidate.status}).`);
  return { campaign, candidateStatus: candidate.status };
}

export async function resetSendingRecipients(campaignId: string): Promise<void> {
  const { error } = await emailAdmin.from('email_campaign_recipients')
    .update({ status: 'PENDING' }).eq('campaign_id', campaignId).eq('status', 'SENDING');
  ensureNoError(error);
}

export async function countSentToday(): Promise<number> {
  const saoPauloDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
  const todayStart = new Date(`${saoPauloDate}T00:00:00-03:00`);
  const { count, error } = await emailAdmin.from('email_campaign_recipients')
    .select('id', { count: 'exact', head: true }).eq('status', 'SENT').gte('sent_at', todayStart.toISOString());
  ensureNoError(error);
  return count || 0;
}
