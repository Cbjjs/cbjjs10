function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] || character);
}

export function renderEmailTemplate(source: string, values: Record<string, string>, escape: boolean): string {
  return source.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    if (!Object.prototype.hasOwnProperty.call(values, key)) return '';
    return escape ? escapeHtml(values[key]) : values[key];
  });
}

export function buildRecipientVariables(recipient: {
  email: string;
  recipient_name: string | null;
  recipient_belt: string | null;
  recipient_academy: string | null;
}, federationId: string | null): Record<string, string> {
  const name = recipient.recipient_name?.trim() || 'atleta';
  return {
    nome: name,
    primeiro_nome: name.split(/\s+/)[0] || 'atleta',
    faixa: recipient.recipient_belt || '',
    academia: recipient.recipient_academy || '',
    email: recipient.email,
    id_federacao: federationId || '',
  };
}

export function renderEmailSubject(subject: string, values: Record<string, string>): string {
  return renderEmailTemplate(subject, values, false).replace(/[\r\n\s]+/g, ' ').trim();
}

export function appendEmailFooter(html: string, footer: string | null, unsubscribeUrl: string): string {
  const content = footer?.trim()
    ? `<p style="margin:0 0 8px;">${escapeHtml(footer.trim()).replace(/\r\n|\r|\n/g, '<br>')}</p>`
    : '';
  return `${html}\n<div style="max-width:600px;margin:16px auto 0;text-align:center;font-family:Arial,sans-serif;font-size:11px;color:#99a5b7;">${content}<a href="${escapeHtml(unsubscribeUrl)}" style="color:#233e90;">Cancelar inscrição</a></div>`;
}

export function unsubscribeHeaders(unsubscribeUrl: string): Record<string, string> {
  return {
    'List-Unsubscribe': `<${unsubscribeUrl}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  };
}
