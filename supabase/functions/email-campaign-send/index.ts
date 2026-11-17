import { emailAdmin, requireEmailAdmin } from '../_shared/emailAuth.ts';
import { emailErrorMessage, emailErrorStatus, emailJson, handleEmailOptions } from '../_shared/emailCors.ts';
import { loadSuppressedEmails } from '../_shared/emailAudience.ts';
import { loadEmailSettings } from '../_shared/emailSettings.ts';
import { loadSecret, timingSafeEqual } from '../_shared/emailSecrets.ts';
import { claimEmailCampaign, countSentToday, resetSendingRecipients } from '../_shared/emailCampaignQueue.ts';
import { deliverEmailCampaign } from '../_shared/emailCampaignDelivery.ts';

declare const Deno: {
  serve(handler: (req: Request) => Response | Promise<Response>): void;
  env: { get(name: string): string | undefined };
};

const WORKER_TOKEN_HEADER = 'x-worker-token';

Deno.serve(async req => {
  const options = handleEmailOptions(req);
  if (options) return options;
  if (req.method !== 'POST') return emailJson({ error: 'Método não permitido.' }, 405);

  const workerToken = req.headers.get(WORKER_TOKEN_HEADER);
  if (workerToken !== null) {
    let storedToken: string | null;
    try {
      storedToken = await loadSecret(emailAdmin, 'email_worker_token');
    } catch {
      return emailJson({ error: 'Não foi possível validar a execução agendada.' }, 500);
    }
    if (!storedToken) return emailJson({ error: 'Token de execução não configurado.' }, 500);
    if (!timingSafeEqual(workerToken, storedToken)) return emailJson({ error: 'Token de execução inválido.' }, 401);
  } else {
    const auth = await requireEmailAdmin(req);
    if (auth.ok === false) return auth.response;
  }

  try {
    const apiKey = Deno.env.get('RESEND_API_KEY')?.trim() || '';
    if (!apiKey) return emailJson({ skipped: 'missing_api_key', message: 'A chave do Resend não está configurada.' });
    const settings = await loadEmailSettings(emailAdmin);
    if (!settings.fromEmail?.trim()) return emailJson({ skipped: 'missing_sender', message: 'O endereço do remetente não está configurado.' });
    const unsubscribeSecret = await loadSecret(emailAdmin, 'email_unsubscribe_secret');
    if (!unsubscribeSecret) return emailJson({ skipped: 'missing_unsubscribe_secret', message: 'O descadastro por e-mail não está configurado.' });
    const supabaseUrl = Deno.env.get('SUPABASE_URL')?.trim() || '';
    if (!supabaseUrl) return emailJson({ skipped: 'missing_public_url', message: 'O endereço público do serviço não está configurado.' });

    const claimed = await claimEmailCampaign(new Date().toISOString());
    if (!claimed) return emailJson({ skipped: 'no_campaign' });
    const { campaign } = claimed;
    await resetSendingRecipients(campaign.id);
    const suppressions = await loadSuppressedEmails(emailAdmin);
    const sentToday = await countSentToday();
    const result = await deliverEmailCampaign({ admin: emailAdmin, campaign, settings, suppressions, unsubscribeSecret, supabaseUrl, apiKey, sentToday });
    return emailJson(result);
  } catch (error) {
    console.error('[email-campaign-send] Worker failure:', error instanceof Error ? error.message : error);
    return emailJson({ error: emailErrorMessage(error) }, emailErrorStatus(error));
  }
});
