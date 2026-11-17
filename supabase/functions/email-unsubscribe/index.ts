import { emailAdmin } from '../_shared/emailAuth.ts';
import { emailJson, handleEmailOptions } from '../_shared/emailCors.ts';
import { loadSecret } from '../_shared/emailSecrets.ts';
import { maskEmail, unsubscribeEmail, verifyUnsubscribeToken } from '../_shared/emailUnsubscribe.ts';

declare const Deno: { serve(handler: (req: Request) => Response | Promise<Response>): void };

type PageTone = 'info' | 'success' | 'error';

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] || character);
}

function page({
  title,
  heading,
  message,
  tone,
  confirm = false,
}: {
  title: string;
  heading: string;
  message: string;
  tone: PageTone;
  confirm?: boolean;
}): Response {
  const toneColor = tone === 'error' ? '#5b6472' : '#4b5563';
  const content = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:24px;background:#f3f5f9;font-family:Arial,sans-serif;color:#374151;">
<main style="box-sizing:border-box;width:100%;max-width:560px;margin:48px auto;padding:36px 28px;background:#ffffff;border-radius:12px;text-align:center;box-shadow:0 8px 28px rgba(35,62,144,0.10);">
<h1 style="margin:0 0 18px;color:#233e90;font-size:26px;line-height:1.25;">${escapeHtml(heading)}</h1>
<p style="margin:0;color:${toneColor};font-size:16px;line-height:1.6;">${escapeHtml(message)}</p>
${confirm ? '<form method="POST" action="" style="margin-top:28px;"><button type="submit" style="border:0;border-radius:6px;padding:13px 20px;background:#233e90;color:#ffffff;font-size:16px;font-weight:600;cursor:pointer;">Confirmar descadastro</button></form>' : ''}
</main>
</body>
</html>`;
  return new Response(content, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex',
      'Access-Control-Allow-Origin': '*',
    },
  });
}

function jsonResponse(body: unknown, status = 200): Response {
  const response = emailJson(body, status);
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Robots-Tag', 'noindex');
  return new Response(response.body, { status: response.status, headers });
}

async function resolveToken(req: Request): Promise<string | null> {
  const url = new URL(req.url);
  const queryToken = url.searchParams.get('token');
  if (queryToken !== null) return queryToken;
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type') || '')) return null;
  try {
    const body = await req.json();
    return body && typeof body.token === 'string' ? body.token : null;
  } catch {
    return null;
  }
}

function errorPage(message: string, status = 200): Response {
  const response = page({ title: 'Descadastro de e-mails', heading: 'Link indisponível', message, tone: 'error' });
  return status === 200 ? response : new Response(response.body, { status, headers: response.headers });
}

Deno.serve(async req => {
  const options = handleEmailOptions(req);
  if (options) return options;
  if (req.method !== 'GET' && req.method !== 'POST') {
    return jsonResponse({ error: 'Método não permitido.' }, 405);
  }

  const isJson = /^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type') || '');
  try {
    const secret = await loadSecret(emailAdmin, 'email_unsubscribe_secret');
    if (!secret) {
      return errorPage('Este link está temporariamente indisponível. Tente novamente mais tarde ou responda ao e-mail para solicitar a remoção.');
    }

    const token = await resolveToken(req);
    const verified = token ? await verifyUnsubscribeToken(secret, token) : null;
    if (!verified) {
      const message = 'Este link não é válido. Responda ao e-mail para solicitar a remoção da lista.';
      if (req.method === 'POST') {
        console.log('[email-unsubscribe] result=invalid_token');
        return isJson ? jsonResponse({ error: message }, 400) : errorPage(message, 400);
      }
      console.log('[email-unsubscribe] result=invalid_link');
      return errorPage(message);
    }

    const maskedEmail = maskEmail(verified.email);
    if (req.method === 'GET') {
      console.log(`[email-unsubscribe] email=${maskedEmail} result=confirmation_shown`);
      return page({
        title: 'Confirmar descadastro',
        heading: 'Cancelar inscrição',
        message: `Confirme o descadastro de ${maskedEmail} da lista de e-mails.`,
        tone: 'info',
        confirm: true,
      });
    }

    await unsubscribeEmail(emailAdmin, verified.email, verified.campaignId);
    console.log(`[email-unsubscribe] email=${maskedEmail} result=unsubscribed`);
    if (isJson) return jsonResponse({ ok: true, email: maskedEmail });
    return page({
      title: 'Descadastro confirmado',
      heading: 'Você não receberá mais nossos e-mails',
      message: 'Seu descadastro foi registrado. Pode levar alguns instantes para que ele entre em vigor.',
      tone: 'success',
    });
  } catch {
    console.error('[email-unsubscribe] result=internal_error');
    if (isJson) return jsonResponse({ error: 'Não foi possível concluir o descadastro. Tente novamente mais tarde.' }, 500);
    return errorPage('Não foi possível concluir o descadastro. Tente novamente mais tarde.', 500);
  }
});
