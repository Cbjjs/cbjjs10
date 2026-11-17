const ALLOWED_TAGS = new Set('p,br,strong,b,em,i,u,s,h1,h2,h3,h4,h5,h6,ul,ol,li,blockquote,a,img,span,div,table,thead,tbody,tfoot,tr,td,th,hr,small,center,font'.split(','));
const ALLOWED_ATTRIBUTES = new Set('style,href,src,alt,title,width,height,align,valign,target,rel,colspan,rowspan,border,cellpadding,cellspacing,bgcolor,color'.split(','));
const FORBIDDEN_CONTENT = new Set('script,style,iframe,object,embed,form,input,button,textarea,select,svg,noscript,template,link,meta,base'.split(','));

function escapeMalformed(value: string): string {
  return value.replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function safeStyle(value: string): boolean {
  if (/expression\(|javascript:|behaviou?r:/i.test(value)) return false;
  const urls = value.matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/gi);
  for (const match of urls) {
    if (!/^(https?:\/\/|data:image\/)/i.test(match[2].trim())) return false;
  }
  return true;
}

function sanitizeTag(raw: string): string | null {
  const match = /^<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9:-]*)([\s\S]*?)\s*(\/?)>$/.exec(raw);
  if (!match) return escapeMalformed(raw);
  const closing = match[1] === '/';
  const name = match[2].toLowerCase();
  if (!ALLOWED_TAGS.has(name)) return '';
  if (closing) return `</${name}>`;
  const attributes: string[] = [];
  const source = match[3];
  const attrPattern = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let attribute: RegExpExecArray | null;
  while ((attribute = attrPattern.exec(source))) {
    const attrName = attribute[1].toLowerCase();
    const value = attribute[2] ?? attribute[3] ?? attribute[4] ?? '';
    if (!ALLOWED_ATTRIBUTES.has(attrName) || attrName.startsWith('on') || /[<>]/.test(value)) continue;
    const trimmed = value.trim();
    if (attrName === 'href' && !/^https?:\/\//i.test(trimmed)) continue;
    if (attrName === 'src' && !/^(https?:\/\/|data:image\/)/i.test(trimmed)) continue;
    if (attrName === 'style' && !safeStyle(value)) continue;
    attributes.push(`${attrName}="${value.replace(/"/g, '&quot;')}"`);
  }
  return `<${name}${attributes.length ? ` ${attributes.join(' ')}` : ''}${match[4] ? '/' : ''}>`;
}

export function sanitizeEmailHtml(html: string): string {
  try {
    let output = '';
    let index = 0;
    const blocked: { tag: string; depth: number }[] = [];
    while (index < html.length) {
      const open = html.indexOf('<', index);
      if (open === -1) {
        if (!blocked.length) output += html.slice(index);
        break;
      }
      if (!blocked.length) output += html.slice(index, open);
      if (html.startsWith('<!--', open)) {
        const end = html.indexOf('-->', open + 4);
        index = end === -1 ? html.length : end + 3;
        continue;
      }
      let end = open + 1;
      let quote = '';
      for (; end < html.length; end += 1) {
        const character = html[end];
        if (quote) {
          if (character === quote) quote = '';
        } else if (character === '"' || character === "'") quote = character;
        else if (character === '>') break;
      }
      if (end >= html.length) {
        if (!blocked.length) output += escapeMalformed(html.slice(open));
        break;
      }
      const raw = html.slice(open, end + 1);
      if (/^<\s*[!?]/.test(raw)) {
        index = end + 1;
        continue;
      }
      const tagMatch = /^<\s*(\/?)\s*([a-zA-Z][a-zA-Z0-9:-]*)/.exec(raw);
      if (!tagMatch) {
        if (!blocked.length) output += escapeMalformed(raw);
        index = end + 1;
        continue;
      }
      const name = tagMatch[2].toLowerCase();
      const closing = tagMatch[1] === '/';
      if (blocked.length) {
        const current = blocked[blocked.length - 1];
        if (name === current.tag) {
          if (closing) current.depth -= 1;
          else if (!/\/\s*>$/.test(raw)) current.depth += 1;
          if (current.depth === 0) blocked.pop();
        }
        index = end + 1;
        continue;
      }
      if (FORBIDDEN_CONTENT.has(name)) {
        if (!closing && !/\/\s*>$/.test(raw) && !['input', 'embed', 'link', 'meta', 'base'].includes(name)) blocked.push({ tag: name, depth: 1 });
        index = end + 1;
        continue;
      }
      const sanitized = sanitizeTag(raw);
      if (sanitized !== null) output += sanitized;
      index = end + 1;
    }
    return output;
  } catch {
    return escapeMalformed(html);
  }
}
