const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SAFE_EMAIL = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const rolesAllowed = ['STUDENT', 'PROFESSOR'];
const academyStatusesAllowed = ['PENDING', 'APPROVED', 'REJECTED'];
const paymentStatusesAllowed = ['PENDING', 'PAID', 'OVERDUE'];
const beltsAllowed = ['Branca', 'Cinza', 'Amarela', 'Laranja', 'Verde', 'Azul', 'Roxa', 'Marrom', 'Preta', 'Preta 1º Grau', 'Preta 2º Grau', 'Preta 3º Grau', 'Preta 4º Grau', 'Preta 5º Grau', 'Preta 6º Grau', 'Vermelha e Preta', 'Preta e Vermelha', 'Vermelha e Branca', 'Vermelha'];
const datePattern = /^\d{4}-\d{2}-\d{2}$/;

export interface AudienceFilter {
  roles: string[];
  belts: string[];
  academyIds: string[];
  academyStatuses: string[];
  paymentStatuses: string[];
  federationApproved: 'ANY' | 'YES' | 'NO';
  onboardingComplete: 'ANY' | 'YES' | 'NO';
  ageMin: number | null;
  ageMax: number | null;
  registeredFrom: string | null;
  registeredTo: string | null;
}

const validDate = (value: unknown): value is string => {
  if (typeof value !== 'string' || !datePattern.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
const enumValue = (value: unknown, allowed: string[]) => typeof value === 'string' && allowed.includes(value);
const ageValue = (value: unknown): number | null => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 120 ? value as number : null;

export function normalizeAudienceFilter(raw: unknown): AudienceFilter {
  const value = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
  const list = (key: string, validate: (item: unknown) => boolean) => Array.isArray(value[key]) ? [...new Set((value[key] as unknown[]).filter(validate) as string[])] : [];
  return {
    roles: list('roles', item => enumValue(item, rolesAllowed)),
    belts: list('belts', item => typeof item === 'string' && beltsAllowed.includes(item)),
    academyIds: list('academyIds', item => item === 'NONE' || (typeof item === 'string' && UUID.test(item))),
    academyStatuses: list('academyStatuses', item => enumValue(item, academyStatusesAllowed)),
    paymentStatuses: list('paymentStatuses', item => enumValue(item, paymentStatusesAllowed)),
    federationApproved: value.federationApproved === 'YES' || value.federationApproved === 'NO' ? value.federationApproved : 'ANY',
    onboardingComplete: value.onboardingComplete === 'YES' || value.onboardingComplete === 'NO' ? value.onboardingComplete : 'ANY',
    ageMin: ageValue(value.ageMin),
    ageMax: ageValue(value.ageMax),
    registeredFrom: validDate(value.registeredFrom) ? value.registeredFrom : null,
    registeredTo: validDate(value.registeredTo) ? value.registeredTo : null,
  };
}

function subtractYears(years: number): string {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(date.getUTCFullYear() - years);
  return date.toISOString().slice(0, 10);
}

export function applyAudienceFilters(initialQuery: any, filter: AudienceFilter): any {
  let query = initialQuery.not('email', 'is', null).neq('email', '');
  query = query.in('role', filter.roles.length ? filter.roles : rolesAllowed);
  if (filter.belts.length) query = query.in('belt', filter.belts);
  const ids = filter.academyIds.filter(id => id !== 'NONE');
  if (filter.academyIds.includes('NONE') && ids.length) {
    query = query.or(`academy_id.is.null,academy_id.in.(${ids.join(',')})`);
  } else if (filter.academyIds.includes('NONE')) {
    query = query.is('academy_id', null);
  } else if (ids.length) {
    query = query.in('academy_id', ids);
  }
  if (filter.academyStatuses.length) query = query.in('academy_status', filter.academyStatuses);
  if (filter.paymentStatuses.length) query = query.in('payment_status', filter.paymentStatuses);
  if (filter.federationApproved !== 'ANY') query = query.eq('is_federation_approved', filter.federationApproved === 'YES');
  if (filter.onboardingComplete !== 'ANY') query = query.eq('is_boarding_complete', filter.onboardingComplete === 'YES');
  if (filter.ageMin !== null) query = query.lte('dob', subtractYears(filter.ageMin));
  if (filter.ageMax !== null) query = query.gt('dob', subtractYears(filter.ageMax + 1));
  if (filter.registeredFrom) query = query.gte('created_at', `${filter.registeredFrom}T00:00:00.000Z`);
  if (filter.registeredTo) {
    const nextDay = new Date(`${filter.registeredTo}T00:00:00.000Z`);
    nextDay.setUTCDate(nextDay.getUTCDate() + 1);
    query = query.lt('created_at', nextDay.toISOString());
  }
  return query;
}

export async function loadSuppressedEmails(admin: any): Promise<Set<string>> {
  const emails = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin.from('email_suppressions').select('email').range(from, from + 999);
    if (error) throw error;
    for (const row of data || []) if (typeof row.email === 'string') emails.add(row.email.toLowerCase());
    if (!data || data.length < 1000) break;
  }
  return emails;
}

function withoutSuppressed(query: any, suppressions: Set<string>): any {
  const safe = [...suppressions].filter(email => SAFE_EMAIL.test(email));
  return safe.length ? query.not('email', 'in', `(${safe.map(email => `"${email}"`).join(',')})`) : query;
}

export async function countAudience(admin: any, filter: AudienceFilter): Promise<number> {
  const suppressions = await loadSuppressedEmails(admin);
  let query = applyAudienceFilters(admin.from('profiles').select('id', { count: 'exact', head: true }), filter)
    .filter('email', 'match', SAFE_EMAIL.source);
  query = withoutSuppressed(query, suppressions);
  const { count, error } = await query;
  if (error) throw error;
  return count || 0;
}

export async function resolveAudience(admin: any, filter: AudienceFilter): Promise<{ recipients: { profile_id: string; email: string; full_name: string | null; belt: string | null; academy: string | null }[]; suppressedCount: number }> {
  const suppressions = await loadSuppressedEmails(admin);
  const candidates: any[] = [];
  for (let from = 0; ; from += 1000) {
    const query = applyAudienceFilters(admin.from('profiles').select('id, email, full_name, belt, academy_id'), filter).order('id').range(from, from + 999);
    const { data, error } = await query;
    if (error) throw error;
    candidates.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  const seen = new Set<string>();
  const recipients = candidates.filter(row => {
    if (typeof row.email !== 'string' || !SAFE_EMAIL.test(row.email)) return false;
    const email = row.email.toLowerCase();
    if (suppressions.has(email) || seen.has(email)) return false;
    seen.add(email);
    return true;
  });
  const suppressedCount = candidates.filter(row => typeof row.email === 'string' && SAFE_EMAIL.test(row.email) && suppressions.has(row.email.toLowerCase())).length;
  const academyIds = [...new Set(recipients.map(row => row.academy_id).filter((id): id is string => typeof id === 'string' && UUID.test(id)))];
  const academyNames = new Map<string, string>();
  for (let index = 0; index < academyIds.length; index += 500) {
    const { data, error } = await admin.from('academies').select('id, name').in('id', academyIds.slice(index, index + 500));
    if (error) throw error;
    for (const academy of data || []) academyNames.set(academy.id, academy.name);
  }
  return {
    recipients: recipients.map(row => ({ profile_id: row.id, email: row.email, full_name: row.full_name, belt: row.belt, academy: row.academy_id ? academyNames.get(row.academy_id) || null : null })),
    suppressedCount,
  };
}
