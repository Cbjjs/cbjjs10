import { timingSafeEqual } from './emailSecrets.ts';

function encodeBase64Url(value: Uint8Array): string {
  let binary = '';
  for (const byte of value) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeBase64Url(value: string): Uint8Array {
  const base64 = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - value.length % 4) % 4);
  const binary = atob(base64);
  return Uint8Array.from(binary, character => character.charCodeAt(0));
}

async function signPayload(secret: string, encodedPayload: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(encodedPayload));
  return encodeBase64Url(new Uint8Array(signature));
}

export async function signUnsubscribeToken(secret: string, email: string, campaignId?: string | null): Promise<string> {
  const payload = { v: 1, e: email.trim().toLowerCase(), c: campaignId ?? null };
  const encodedPayload = encodeBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  return `${encodedPayload}.${await signPayload(secret, encodedPayload)}`;
}

export async function verifyUnsubscribeToken(
  secret: string,
  token: string,
): Promise<{ email: string; campaignId: string | null } | null> {
  try {
    if (token.length > 2048) return null;
    const parts = token.split('.');
    if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
    const expectedSignature = await signPayload(secret, parts[0]);
    if (!timingSafeEqual(parts[1], expectedSignature)) return null;
    const payload = JSON.parse(new TextDecoder().decode(decodeBase64Url(parts[0])));
    if (
      !payload || typeof payload !== 'object' || payload.v !== 1 ||
      typeof payload.e !== 'string' || !payload.e.trim() ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.e) ||
      !(payload.c === null || typeof payload.c === 'string')
    ) return null;
    return { email: payload.e, campaignId: payload.c };
  } catch {
    return null;
  }
}

export function buildUnsubscribeUrl(supabaseUrl: string, token: string): string {
  return `${supabaseUrl.replace(/\/$/, '')}/functions/v1/email-unsubscribe?token=${encodeURIComponent(token)}`;
}

export function maskEmail(email: string): string {
  const separator = email.lastIndexOf('@');
  if (separator <= 0) return '•••';
  return `${email.slice(0, 1)}•••${email.slice(separator)}`;
}

export async function unsubscribeEmail(
  admin: any,
  email: string,
  campaignId: string | null,
): Promise<{ alreadySuppressed: boolean; skippedPending: number }> {
  const normalized = email.trim().toLowerCase();
  const profilePattern = normalized.replace(/[\\%_]/g, '\\$&');
  const { data: profile, error: profileError } = await admin.from('profiles')
    .select('id, email').ilike('email', profilePattern).limit(1).maybeSingle();
  if (profileError) throw profileError;

  const { data: existing, error: suppressionError } = await admin.from('email_suppressions')
    .select('id').eq('email', normalized).maybeSingle();
  if (suppressionError) throw suppressionError;

  let alreadySuppressed = Boolean(existing);
  if (!alreadySuppressed) {
    const { error: insertError } = await admin.from('email_suppressions').insert({
      email: normalized,
      profile_id: profile?.id ?? null,
      reason: 'UNSUBSCRIBE',
      source_campaign_id: campaignId,
      created_by: null,
    });
    if (insertError?.code === '23505') {
      alreadySuppressed = true;
    } else if (insertError) {
      throw insertError;
    }
  }

  let skippedPending = 0;
  if (profile?.id) {
    const { count, error } = await admin.from('email_campaign_recipients').update({
      status: 'SKIPPED',
      last_error: 'Destinatário descadastrado.',
    }, { count: 'exact' }).eq('profile_id', profile.id).eq('status', 'PENDING');
    if (error) throw error;
    skippedPending = count || 0;
  }

  return { alreadySuppressed, skippedPending };
}
