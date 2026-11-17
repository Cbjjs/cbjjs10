// @ts-ignore Deno resolves this remote import in the Edge Function runtime.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0';
import { emailJson } from './emailCors.ts';

declare const Deno: { env: { get(name: string): string | undefined } };

export const emailAdmin = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  { auth: { persistSession: false, autoRefreshToken: false } },
);

export async function requireEmailAdmin(req: Request): Promise<
  { ok: true; admin: typeof emailAdmin; userId: string } | { ok: false; response: Response }
> {
  const authorization = req.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return { ok: false, response: emailJson({ error: 'Não autorizado.' }, 401) };
  const token = authorization.slice(7).trim();
  if (!token) return { ok: false, response: emailJson({ error: 'Não autorizado.' }, 401) };
  try {
    const { data: { user }, error } = await emailAdmin.auth.getUser(token);
    if (error || !user) return { ok: false, response: emailJson({ error: 'Sessão inválida.' }, 401) };
    const { data: profile, error: profileError } = await emailAdmin.from('profiles').select('role').eq('id', user.id).maybeSingle();
    if (profileError || profile?.role !== 'ADMIN') return { ok: false, response: emailJson({ error: 'Apenas administradores podem realizar esta ação.' }, 403) };
    return { ok: true, admin: emailAdmin, userId: user.id };
  } catch {
    return { ok: false, response: emailJson({ error: 'Não foi possível validar a sessão.' }, 500) };
  }
}
