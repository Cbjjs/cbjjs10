import { requireEmailAdmin } from '../_shared/emailAuth.ts';
import { emailErrorMessage, emailJson, handleEmailOptions } from '../_shared/emailCors.ts';
import { normalizeAudienceFilter, resolveAudience } from '../_shared/emailAudience.ts';
import { loadEmailSettings } from '../_shared/emailSettings.ts';

declare const Deno: { serve(handler: (req: Request) => Response | Promise<Response>): void };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TEST_EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const statusError = (status: number, message: string) => Object.assign(new Error(message), { status });

Deno.serve(async req => {
  const options = handleEmailOptions(req);
  if (options) return options;
  if (req.method !== 'POST') return emailJson({ error: 'Método não permitido.' }, 405);
  const auth = await requireEmailAdmin(req);
  if (auth.ok === false) return auth.response;
  let campaignId: string | null = null;
  try {
    const body = await req.json();
    if (typeof body?.requestId !== 'string' || !UUID.test(body.requestId)) throw statusError(400, 'Identificador da requisição inválido.');
    const requestId = body.requestId;
    const { data: existingCampaign, error: existingCampaignError } = await auth.admin.from('email_campaigns')
      .select('id, total_recipients, suppressed_count, scheduled_at').eq('request_id', requestId).maybeSingle();
    if (existingCampaignError) throw existingCampaignError;
    if (existingCampaign) {
      return emailJson({ campaignId: existingCampaign.id, totalRecipients: existingCampaign.total_recipients, suppressedCount: existingCampaign.suppressed_count, scheduledAt: existingCampaign.scheduled_at });
    }
    if (typeof body?.templateId !== 'string' || !UUID.test(body.templateId)) throw statusError(400, 'ID de template inválido.');
    const { data: template, error: templateError } = await auth.admin.from('email_templates')
      .select('id, name, subject, body_html').eq('id', body.templateId).maybeSingle();
    if (templateError) throw templateError;
    if (!template) throw statusError(404, 'O template selecionado não existe.');

    const testMode = body?.testMode === true;
    const filter = normalizeAudienceFilter(body.filter);
    let recipients: { profile_id: string; email: string; full_name: string | null; belt: string | null; academy: string | null }[];
    let suppressedCount = 0;
    let audienceFilter: unknown = filter;
    let audienceSummary: string;
    if (testMode) {
      const { data: profile, error: profileError } = await auth.admin.from('profiles')
        .select('id, email, full_name, belt, academy_id').eq('id', auth.userId).maybeSingle();
      if (profileError) throw profileError;
      if (!profile) throw statusError(422, 'Não foi possível identificar o administrador para o teste.');
      const requestedTestEmail = typeof body?.testEmail === 'string' ? body.testEmail.trim() : '';
      const email = requestedTestEmail || (typeof profile.email === 'string' ? profile.email.trim() : '');
      if (!TEST_EMAIL_PATTERN.test(email)) throw statusError(422, 'Informe um e-mail de teste válido.');
      let academy: string | null = null;
      if (profile.academy_id) {
        const { data: academyRecord, error: academyError } = await auth.admin.from('academies')
          .select('name').eq('id', profile.academy_id).maybeSingle();
        if (academyError) throw academyError;
        academy = academyRecord?.name || null;
      }
      recipients = [{ profile_id: profile.id, email, full_name: profile.full_name, belt: profile.belt, academy }];
      audienceFilter = { test: true };
      audienceSummary = `Disparo de teste · apenas ${email}`;
    } else {
      const resolved = await resolveAudience(auth.admin, filter);
      recipients = resolved.recipients;
      suppressedCount = resolved.suppressedCount;
      if (!recipients.length) throw statusError(422, 'Nenhum destinatário elegível foi encontrado para os filtros selecionados.');
      audienceSummary = typeof body.audienceSummary === 'string' ? body.audienceSummary.trim().slice(0, 1000) : '';
    }
    const settings = await loadEmailSettings(auth.admin);
    const requestedDate = typeof body.scheduledAt === 'string' ? new Date(body.scheduledAt) : null;
    const now = new Date();
    const scheduledAt = requestedDate && !Number.isNaN(requestedDate.getTime()) && requestedDate.getTime() >= now.getTime()
      ? requestedDate.toISOString() : now.toISOString();

    const { data: campaign, error: createError } = await auth.admin.from('email_campaigns').insert({
      template_id: template.id,
      template_name: template.name,
      subject: template.subject,
      body_html: template.body_html,
      from_name: settings.fromName,
      from_email: settings.fromEmail,
      reply_to: settings.replyTo,
      audience_filter: audienceFilter,
      audience_summary: audienceSummary,
      request_id: requestId,
      total_recipients: recipients.length,
      sent_count: 0,
      failed_count: 0,
      suppressed_count: suppressedCount,
      status: 'SCHEDULED',
      scheduled_at: scheduledAt,
      batch_size: settings.batchSize,
      daily_limit: settings.dailyLimit,
      created_by: auth.userId,
    }).select('id').single();
    if (createError) {
      const isRequestIdConflict = createError.code === '23505'
        && (createError.constraint === 'email_campaigns_request_id_key'
          || `${createError.message} ${createError.details || ''}`.includes('email_campaigns_request_id_key'));
      if (isRequestIdConflict) {
        const { data: concurrentCampaign, error: concurrentCampaignError } = await auth.admin.from('email_campaigns')
          .select('id, total_recipients, suppressed_count, scheduled_at').eq('request_id', requestId).maybeSingle();
        if (concurrentCampaignError) throw concurrentCampaignError;
        if (concurrentCampaign) {
          return emailJson({ campaignId: concurrentCampaign.id, totalRecipients: concurrentCampaign.total_recipients, suppressedCount: concurrentCampaign.suppressed_count, scheduledAt: concurrentCampaign.scheduled_at });
        }
      }
      throw createError;
    }
    campaignId = campaign.id;

    for (let offset = 0; offset < recipients.length; offset += 500) {
      const batch = recipients.slice(offset, offset + 500).map(recipient => ({
        campaign_id: campaignId,
        profile_id: recipient.profile_id,
        email: recipient.email,
        recipient_name: recipient.full_name,
        recipient_belt: recipient.belt,
        recipient_academy: recipient.academy,
        status: 'PENDING',
        attempts: 0,
      }));
      const { error } = await auth.admin.from('email_campaign_recipients').insert(batch);
      if (error) throw error;
    }

    const { error: totalsError } = await auth.admin.from('email_campaigns')
      .update({ total_recipients: recipients.length, suppressed_count: suppressedCount }).eq('id', campaignId);
    if (totalsError) throw totalsError;
    return emailJson({ campaignId, totalRecipients: recipients.length, suppressedCount, scheduledAt });
  } catch (error) {
    if (campaignId) {
      const { error: cleanupError } = await auth.admin.from('email_campaigns').delete().eq('id', campaignId);
      if (cleanupError) console.error('[email-campaign-create] Falha ao remover disparo incompleto:', cleanupError);
    }
    const status = typeof error === 'object' && error !== null && 'status' in error && typeof error.status === 'number' ? error.status : 500;
    console.error('[email-campaign-create] Falha ao criar disparo:', error);
    return emailJson({ error: emailErrorMessage(error) }, status);
  }
});
