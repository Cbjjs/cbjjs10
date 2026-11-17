export const RESEND_BATCH_LIMIT = 100;

export function formatSender(fromName: string | null, fromEmail: string): string {
  const name = fromName?.replace(/["<>]/g, '').trim();
  return name ? `${name} <${fromEmail}>` : fromEmail;
}

export async function sendResendBatch(apiKey: string, emails: {
  from: string;
  to: string;
  subject: string;
  html: string;
  reply_to?: string;
  headers?: Record<string, string>;
}[]): Promise<{ ok: true; ids: (string | null)[] } | { ok: false; retryable: boolean; status: number; message: string }> {
  let response: Response;
  try {
    response = await fetch('https://api.resend.com/emails/batch', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(emails),
    });
  } catch (error) {
    return {
      ok: false,
      retryable: true,
      status: 0,
      message: error instanceof Error ? error.message : 'Falha de conexão com o Resend.',
    };
  }

  const body = await response.text();
  let parsed: unknown = null;
  try {
    parsed = body ? JSON.parse(body) : null;
  } catch {
    parsed = null;
  }

  if (response.ok) {
    const rows = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && 'data' in parsed && Array.isArray(parsed.data)
        ? parsed.data : [];
    return { ok: true, ids: emails.map((_email, index) => {
      const row = rows[index];
      return row && typeof row === 'object' && 'id' in row && typeof row.id === 'string' ? row.id : null;
    }) };
  }

  const providerMessage = parsed && typeof parsed === 'object' && 'message' in parsed && typeof parsed.message === 'string'
    ? parsed.message : body.slice(0, 500) || response.statusText || 'Erro sem detalhes.';
  return {
    ok: false,
    retryable: response.status === 429 || response.status >= 500,
    status: response.status,
    message: `Resend ${response.status}: ${providerMessage.slice(0, 500)}`,
  };
}
