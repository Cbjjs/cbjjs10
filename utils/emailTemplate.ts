import DOMPurify from 'dompurify';

export const EMAIL_TEMPLATE_VARIABLES = [
  { token: '{{nome}}', label: 'Nome do destinatário', sample: 'João Silva' },
  { token: '{{primeiro_nome}}', label: 'Primeiro nome', sample: 'João' },
  { token: '{{faixa}}', label: 'Faixa do atleta', sample: 'Azul' },
  { token: '{{academia}}', label: 'Nome da academia', sample: 'Academia Alliance' },
  { token: '{{id_federacao}}', label: 'ID de federado', sample: '000132' },
  { token: '{{email}}', label: 'E-mail', sample: 'joao.silva@exemplo.com' },
];

export const DEFAULT_TEMPLATE_BODY = `<div style="max-width:600px;margin:0 auto;padding:38px 35px;color:#34425a;font-family:Arial,sans-serif;line-height:1.8;">
<p style="color:#233e90;font-size:12px;letter-spacing:2px;font-weight:700;margin:0 0 18px;">CBJJS · JUNTOS NO TATAME</p>
<h1 style="color:#202b3e;font-size:25px;line-height:1.35;margin:0 0 20px;">Uma nova conquista<br>começa com você.</h1>
<p style="margin:15px 0;">Olá, <strong>{{nome}}</strong>!</p>
<p style="margin:15px 0;">É um prazer ter você fazendo parte da nossa comunidade. Cada treino, cada desafio e cada conquista ajudam a construir a sua história no jiu-jitsu.</p>
<h2 style="color:#202b3e;font-size:20px;line-height:1.4;margin:28px 0 12px;">Seu próximo passo no tatame</h2>
<p style="margin:15px 0;">Fique por dentro das novidades da CBJJS e acompanhe as oportunidades para os atletas da <strong>{{academia}}</strong>.</p>
<p style="text-align:center;margin:28px 0;"><a href="https://cbjjs.com.br" style="display:inline-block;background:#233e90;color:#ffffff;padding:12px 25px;border-radius:8px;text-decoration:none;font-weight:600;">Acessar meu painel →</a></p>
<p style="margin:15px 0;">Nos vemos no tatame!<br><strong>Equipe CBJJS</strong></p>
<p style="border-top:1px solid #e4eaf2;padding-top:20px;font-size:11px;color:#99a5b7;margin:24px 0 0;">Confederação Brasileira de Jiu-Jitsu<br>Respeito, disciplina e evolução.</p>
</div>`;

const allowedTags = 'p,br,strong,b,em,i,u,s,h1,h2,h3,h4,h5,h6,ul,ol,li,blockquote,a,img,span,div,table,thead,tbody,tfoot,tr,td,th,hr,small,center,font';
const allowedAttributes = 'style,href,src,alt,title,width,height,align,valign,target,rel,colspan,rowspan,border,cellpadding,cellspacing,bgcolor,color';

export function sanitizeTemplateHtml(html: string): string {
  const clean = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: allowedTags.split(','),
    ALLOWED_ATTR: allowedAttributes.split(','),
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select', 'style', 'link', 'meta', 'base', 'svg'],
    ALLOW_DATA_ATTR: false,
    ALLOWED_URI_REGEXP: /^(?:(?:https?):|data:image\/)/i,
    RETURN_DOM: true,
  }) as unknown as HTMLElement;

  clean.querySelectorAll('*').forEach(element => {
    Array.from(element.attributes).forEach(attribute => {
      const name = attribute.name.toLowerCase();
      const value = attribute.value.trim();
      if (name.startsWith('on')) element.removeAttribute(attribute.name);
      if (name === 'href' && !/^https?:\/\//i.test(value)) element.removeAttribute(attribute.name);
      if (name === 'src' && !(/^https?:\/\//i.test(value) || /^data:image\//i.test(value))) element.removeAttribute(attribute.name);
    });
  });

  return clean.innerHTML;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character] || character);
}

export function renderTemplateVariables(html: string, values: Record<string, string>): string {
  return html.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, key: string) => (
    Object.prototype.hasOwnProperty.call(values, key) ? escapeHtml(values[key]) : match
  ));
}

export function renderSample(html: string): string {
  const values = Object.fromEntries(EMAIL_TEMPLATE_VARIABLES.map(variable => [
    variable.token.slice(2, -2), variable.sample,
  ]));
  return renderTemplateVariables(html, values);
}

export function extractPlainText(html: string): string {
  const plain = html.replace(/<br\s*\/?>/gi, ' ').replace(/<\/(p|div|h[1-6]|li|tr)>/gi, ' ')
    .replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;/gi, "'");
  return plain.replace(/\s+/g, ' ').trim();
}
