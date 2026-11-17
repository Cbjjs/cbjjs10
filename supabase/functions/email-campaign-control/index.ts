import { requireEmailAdmin } from '../_shared/emailAuth.ts';
import { emailErrorMessage, emailErrorStatus, emailJson, handleEmailOptions } from '../_shared/emailCors.ts';
import { loadEmailSettings } from '../_shared/emailSettings.ts';

declare const Deno: {
  serve(handler: (req: Request) => Response | Promise<Response>): void;
  env: { get(name: string): string | undefined };
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type CampaignAction = 'pause' | 'resume' | 'cancel' | 'retry-failed';
const ACTIONS: CampaignAction[] = ['pause', 'resume', 'cancel', 'retry-failed'];
const statusError = (status: number, message: string) => Object.assign(new Error(message), { status });

Deno.serve(async req => {
  const options = handleEmailOptions(req);
  if (options) return options;
  if (req.method !== 'POST') return emailJson({ error: 'Método não permitido.' }, 405);
  const auth = await requireEmailAdmin(req);
  if (auth.ok === false) return auth.response;

  try {
    let body: { campaignId?: unknown; action?: unknown };
    try {
      body = await req.json();
    } catch {
      throw statusError(400, 'Corpo da requisição inválido.');
    }
    if (typeof body?.campaignId !== 'string' || !UUID.test(body.campaignId)) {
      throw statusError(400, 'ID do disparo inválido.');
    }
    if (typeof body.action !== 'string' || !ACTIONS.includes(body.action as CampaignAction)) {
      throw statusError(400, 'Ação inválida para o disparo.');
    }

    const campaignId = body.campaignId;
    const action = body.action as CampaignAction;
    const { data: campaign, error: campaignError } = await auth.admin.from('email_campaigns')
      .select('id, status, started_at, failed_count').eq('id', campaignId).maybeSingle();
    if (campaignError) throw campaignError;
    if (!campaign) throw statusError(404, 'O disparo informado não existe.');

    const status = campaign.status as string;
    const allowed = action === 'pause'
      ? ['SCHEDULED', 'RUNNING'].includes(status)
      : action === 'resume'
        ? status === 'PAUSED'
        : action === 'cancel'
          ? ['SCHEDULED', 'RUNNING', 'PAUSED'].includes(status)
          : ['COMPLETED', 'FAILED'].includes(status);
    if (!allowed) throw statusError(409, `Não é possível executar esta ação quando o disparo está ${status}.`);

    if (action === 'resume' || action === 'retry-failed') {
      const settings = await loadEmailSettings(auth.admin);
      if (!settings.fromEmail) throw statusError(422, 'Configure o e-mail remetente antes de retomar disparos.');
    }

    const now = new Date().toISOString();
    let updates: Record<string, string | number | null>;
    if (action === 'pause') {
      updates = { status: 'PAUSED', paused_at: now };
    } else if (action === 'resume') {
      updates = campaign.started_at === null
        ? { status: 'SCHEDULED', paused_at: null }
        : { status: 'RUNNING', paused_at: null, locked_until: now };
    } else if (action === 'cancel') {
      updates = { status: 'CANCELLED', cancelled_at: now };
    } else {
      updates = { status: 'RUNNING', finished_at: null, locked_until: now, failed_count: 0 };
    }

    const { data: updated, error: updateError } = await auth.admin.from('email_campaigns')
      .update(updates).eq('id', campaignId).eq('status', status).select('id').maybeSingle();
    if (updateError) throw updateError;
    if (!updated) throw statusError(409, 'O disparo mudou de estado. Atualize a tela e tente novamente.');

    if (action === 'cancel') {
      const { error } = await auth.admin.from('email_campaign_recipients').update({
        status: 'CANCELLED', last_error: 'Disparo cancelado.',
      }).eq('campaign_id', campaignId).in('status', ['PENDING', 'SENDING']);
      if (error) throw error;
    } else if (action === 'retry-failed') {
      const { error } = await auth.admin.from('email_campaign_recipients').update({ status: 'PENDING' })
        .eq('campaign_id', campaignId).eq('status', 'FAILED');
      if (error) throw error;
    }

    return emailJson({ ok: true, action, campaignId });
  } catch (error) {
    console.error('[email-campaign-control] Falha ao controlar disparo:', error instanceof Error ? error.message : error);
    return emailJson({ error: emailErrorMessage(error) }, emailErrorStatus(error));
  }
});
