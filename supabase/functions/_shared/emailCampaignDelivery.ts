import { buildRecipientVariables, renderEmailSubject, renderEmailTemplate, appendEmailFooter, unsubscribeHeaders } from './emailRender.ts';
import { sanitizeEmailHtml } from './emailSanitize.ts';
import { formatSender, RESEND_BATCH_LIMIT, sendResendBatch } from './emailResend.ts';
import { buildUnsubscribeUrl, signUnsubscribeToken } from './emailUnsubscribe.ts';
import type { EmailSettings } from './emailSettings.ts';

export const TIME_BUDGET_MS = 40_000;
export const LEASE_MS = 120_000;

function ensureNoError(error: unknown): void {
  if (error) throw error;
}

function sleep(milliseconds: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
}

async function updateFinalOutcome(admin: any, recipients: { id: number; attempts: number }[], fields: { status: 'SENT' | 'FAILED'; last_error: string | null; sent_at?: string }): Promise<void> {
  const byAttempts = new Map<number, number[]>();
  for (const recipient of recipients) {
    const ids = byAttempts.get(recipient.attempts) || [];
    ids.push(recipient.id);
    byAttempts.set(recipient.attempts, ids);
  }
  for (const [attempts, ids] of byAttempts) {
    const { error } = await admin.from('email_campaign_recipients').update({ ...fields, attempts: attempts + 1 }).in('id', ids);
    ensureNoError(error);
  }
}

export async function deliverEmailCampaign({ admin, campaign, settings, suppressions, unsubscribeSecret, supabaseUrl, apiKey, sentToday }: {
  admin: any;
  campaign: any;
  settings: EmailSettings;
  suppressions: Set<string>;
  unsubscribeSecret: string;
  supabaseUrl: string;
  apiKey: string;
  sentToday: number;
}) {
  const dailyLimit = campaign.daily_limit ?? settings.dailyLimit;
  const chunkSize = campaign.batch_size ?? settings.batchSize;
  let remaining = Math.max(0, Math.min(chunkSize, dailyLimit - sentToday));
  let sent = 0;
  let failed = 0;
  let skipped = 0;
  let stopped: string | null = null;
  const startedAt = Date.now();
  const sentAtClaim = Number(campaign.sent_count) || 0;
  const failedAtClaim = Number(campaign.failed_count) || 0;
  const sanitizedBody = sanitizeEmailHtml(campaign.body_html);

  while (remaining > 0 && Date.now() - startedAt < TIME_BUDGET_MS) {
    const { data: current, error: statusError } = await admin.from('email_campaigns').select('status').eq('id', campaign.id).maybeSingle();
    ensureNoError(statusError);
    if (current?.status !== 'RUNNING') {
      stopped = 'external_status';
      console.log(`[email-campaign-send] Stopped campaign ${campaign.id}: external status.`);
      break;
    }
    const batchLimit = Math.min(RESEND_BATCH_LIMIT, remaining);
    const { data: recipients, error: recipientsError } = await admin.from('email_campaign_recipients')
      .select('id, profile_id, email, recipient_name, recipient_belt, recipient_academy, attempts')
      .eq('campaign_id', campaign.id).eq('status', 'PENDING').order('id', { ascending: true }).limit(batchLimit);
    ensureNoError(recipientsError);
    if (!recipients?.length) break;

    const suppressed = recipients.filter((recipient: any) => suppressions.has(String(recipient.email).trim().toLowerCase()));
    if (suppressed.length) {
      const { error } = await admin.from('email_campaign_recipients').update({ status: 'SKIPPED', last_error: 'Destinatário descadastrado.' }).in('id', suppressed.map((recipient: any) => recipient.id));
      ensureNoError(error);
      skipped += suppressed.length;
    }
    const sendable = recipients.filter((recipient: any) => !suppressions.has(String(recipient.email).trim().toLowerCase()));
    if (sendable.length) {
      const profileIds = [...new Set(sendable.map((recipient: any) => recipient.profile_id).filter(Boolean))];
      const federationIds = new Map<string, string>();
      if (profileIds.length) {
        const { data: profiles, error: profilesError } = await admin.from('profiles').select('id, federation_id').in('id', profileIds);
        ensureNoError(profilesError);
        for (const profile of profiles || []) federationIds.set(String(profile.id), profile.federation_id == null ? '' : String(profile.federation_id));
      }
      const ids = sendable.map((recipient: any) => recipient.id);
      const { error: sendingError } = await admin.from('email_campaign_recipients').update({ status: 'SENDING' }).in('id', ids).eq('status', 'PENDING');
      ensureNoError(sendingError);
      const replyTo = campaign.reply_to ?? settings.replyTo;
      const emails = await Promise.all(sendable.map(async (recipient: any) => {
        const variables = buildRecipientVariables(recipient, federationIds.get(String(recipient.profile_id)) || null);
        const token = await signUnsubscribeToken(unsubscribeSecret, recipient.email, campaign.id);
        const unsubscribeUrl = buildUnsubscribeUrl(supabaseUrl, token);
        return {
          from: formatSender(campaign.from_name ?? settings.fromName, settings.fromEmail as string),
          to: recipient.email,
          subject: renderEmailSubject(campaign.subject, variables),
          html: appendEmailFooter(renderEmailTemplate(sanitizedBody, variables, true), settings.unsubscribeFooter, unsubscribeUrl),
          headers: unsubscribeHeaders(unsubscribeUrl),
          ...(replyTo?.trim() ? { reply_to: replyTo.trim() } : {}),
        };
      }));
      const result = await sendResendBatch(apiKey, emails);
      if (result.ok === true) {
        const sentAt = new Date().toISOString();
        await updateFinalOutcome(admin, sendable, { status: 'SENT', last_error: null, sent_at: sentAt });
        sent += sendable.length;
        remaining -= sendable.length;
        console.log(`[email-campaign-send] Batch outcome campaign ${campaign.id}: sent=${sendable.length}, skipped=${suppressed.length}.`);
      } else if (result.status === 401 || result.status === 403) {
        const { error } = await admin.from('email_campaign_recipients').update({ status: 'PENDING' }).in('id', ids).eq('status', 'SENDING');
        ensureNoError(error);
        stopped = 'config_error';
        const { error: campaignError } = await admin.from('email_campaigns').update({ last_error: result.message }).eq('id', campaign.id);
        ensureNoError(campaignError);
        console.log(`[email-campaign-send] Batch outcome campaign ${campaign.id}: sent=0, failed=0, skipped=${suppressed.length}.`);
        console.log(`[email-campaign-send] Stopped campaign ${campaign.id}: config error.`);
      } else if (result.retryable) {
        const { error } = await admin.from('email_campaign_recipients').update({ status: 'PENDING' }).in('id', ids).eq('status', 'SENDING');
        ensureNoError(error);
        stopped = 'transient_error';
        const { error: campaignError } = await admin.from('email_campaigns').update({ last_error: result.message }).eq('id', campaign.id);
        ensureNoError(campaignError);
        console.log(`[email-campaign-send] Batch outcome campaign ${campaign.id}: sent=0, failed=0, skipped=${suppressed.length}.`);
        console.log(`[email-campaign-send] Stopped campaign ${campaign.id}: transient error.`);
      } else {
        await updateFinalOutcome(admin, sendable, { status: 'FAILED', last_error: result.message });
        failed += sendable.length;
        stopped = 'permanent_error';
        const { error: campaignError } = await admin.from('email_campaigns').update({ last_error: result.message }).eq('id', campaign.id);
        ensureNoError(campaignError);
        console.log(`[email-campaign-send] Batch outcome campaign ${campaign.id}: sent=0, failed=${sendable.length}, skipped=${suppressed.length}.`);
        console.log(`[email-campaign-send] Stopped campaign ${campaign.id}: permanent error.`);
      }
      if (stopped) {
        const { error: progressError } = await admin.from('email_campaigns').update({ sent_count: sentAtClaim + sent, failed_count: failedAtClaim + failed, locked_until: new Date(Date.now() + LEASE_MS).toISOString() }).eq('id', campaign.id);
        ensureNoError(progressError);
        break;
      }
    } else {
      console.log(`[email-campaign-send] Batch outcome campaign ${campaign.id}: sent=0, skipped=${suppressed.length}.`);
    }
    const { error: progressError } = await admin.from('email_campaigns').update({
      sent_count: sentAtClaim + sent,
      failed_count: failedAtClaim + failed,
      locked_until: new Date(Date.now() + LEASE_MS).toISOString(),
    }).eq('id', campaign.id);
    ensureNoError(progressError);
    if (sendable.length && remaining > 0) {
      const delay = Math.min(Math.round(sendable.length / settings.ratePerSecond * 1000), Math.max(0, TIME_BUDGET_MS - (Date.now() - startedAt)));
      if (delay > 0) await sleep(delay);
    }
  }

  const { count: pendingCount, error: pendingError } = await admin.from('email_campaign_recipients').select('id', { count: 'exact', head: true }).eq('campaign_id', campaign.id).in('status', ['PENDING', 'SENDING']);
  ensureNoError(pendingError);
  const { data: finalCampaign, error: finalReadError } = await admin.from('email_campaigns').select('status').eq('id', campaign.id).maybeSingle();
  ensureNoError(finalReadError);
  let finalStatus = finalCampaign?.status || campaign.status;
  const finalFields: Record<string, unknown> = { sent_count: sentAtClaim + sent, failed_count: failedAtClaim + failed };
  if (finalStatus === 'RUNNING') {
    if ((pendingCount || 0) === 0) {
      finalFields.status = sentAtClaim + sent === 0 && failed > 0 ? 'FAILED' : 'COMPLETED';
      finalFields.finished_at = new Date().toISOString();
      finalFields.locked_until = null;
    } else finalFields.locked_until = new Date().toISOString();
    const { data: finalized, error: finalizeError } = await admin.from('email_campaigns').update(finalFields).eq('id', campaign.id).eq('status', 'RUNNING').select('status').maybeSingle();
    ensureNoError(finalizeError);
    if (finalized) finalStatus = finalized.status;
    else {
      const { data: latest, error: latestError } = await admin.from('email_campaigns').select('status').eq('id', campaign.id).maybeSingle();
      ensureNoError(latestError);
      finalStatus = latest?.status || finalStatus;
    }
  } else {
    const { error: countersError } = await admin.from('email_campaigns').update(finalFields).eq('id', campaign.id);
    ensureNoError(countersError);
  }
  if (stopped) console.log(`[email-campaign-send] Finalized campaign ${campaign.id}: stopped=${stopped}.`);
  return { campaignId: campaign.id, status: finalStatus, sent, failed, skipped, remaining, stopped };
}
