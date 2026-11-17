export async function loadSecret(admin: any, key: string): Promise<string | null> {
  const { data, error } = await admin.from('app_secrets').select('value').eq('key', key).maybeSingle();
  if (error) throw error;
  return typeof data?.value === 'string' && data.value.trim() ? data.value.trim() : null;
}

export function timingSafeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const left = encoder.encode(a);
  const right = encoder.encode(b);
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) difference |= left[index] ^ right[index];
  return difference === 0;
}
