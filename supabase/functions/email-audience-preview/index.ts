import { requireEmailAdmin } from '../_shared/emailAuth.ts';
import { emailErrorMessage, emailJson, handleEmailOptions } from '../_shared/emailCors.ts';
import { countAudience, normalizeAudienceFilter } from '../_shared/emailAudience.ts';

declare const Deno: { serve(handler: (req: Request) => Response | Promise<Response>): void };

Deno.serve(async req => {
  const options = handleEmailOptions(req);
  if (options) return options;
  if (req.method !== 'POST') return emailJson({ error: 'Método não permitido.' }, 405);
  const auth = await requireEmailAdmin(req);
  if (auth.ok === false) return auth.response;
  try {
    const body = await req.json();
    const filter = normalizeAudienceFilter(body?.filter);
    const count = await countAudience(auth.admin, filter);
    return emailJson({ count });
  } catch (error) {
    console.error('[email-audience-preview] Falha ao calcular público:', error);
    return emailJson({ error: emailErrorMessage(error) }, 500);
  }
});
