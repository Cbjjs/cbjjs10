import {
  AnnualMembership,
  AnnualMembershipPaymentStatus,
  AnnualMembershipStatus,
  AnnualMembershipSummary,
  AnnualMembershipType
} from '../types';

export const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;
export const RENEWAL_NOTICE_DAYS = 30;

export type DateOnly = {
  timestamp: number;
  label: string;
};

export type RenewalNoticeKind = 'EXPIRING' | 'EXPIRED' | 'PENDING_PAYMENT';

export type OwnerRenewalNotice = {
  kind: RenewalNoticeKind;
  membership: AnnualMembership;
  daysUntilExpiration: number | null;
};

export type AnnualOwnerState = {
  memberships: AnnualMembership[];
  pendingRenewal: AnnualMembership | null;
  currentMembership: AnnualMembership | null;
  summary: AnnualMembershipSummary | null;
  notice: OwnerRenewalNotice | null;
};

export type AnnualStatusTone = 'ok' | 'warn' | 'danger' | 'info';

export type AnnualStatusDescriptor = {
  period: number;
  label: string;
  tone: AnnualStatusTone;
  showPay: boolean;
  validUntilLabel: string | null;
};

export const parseDateOnly = (value: string | null | undefined): DateOnly | null => {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const timestamp = Date.UTC(year, month - 1, day);
  const parsed = new Date(timestamp);

  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }

  return {
    timestamp,
    label: new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: 'UTC'
    }).format(parsed)
  };
};

export const getTodayUtc = (): number => {
  const now = new Date();
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
};

export const daysUntil = (timestamp: number, todayUtc: number = getTodayUtc()): number =>
  Math.round((timestamp - todayUtc) / DAY_IN_MILLISECONDS);

export const ANNUAL_MEMBERSHIP_SELECT =
  'id, membership_period, profile_id, dependent_id, membership_type, status, payment_status, valid_from, valid_until, activated_at, created_at, updated_at, exemption_reason, exemption_granted_by, exemption_granted_at';

export const mapAnnualMembership = (row: any): AnnualMembership => ({
  id: row.id,
  membershipPeriod: row.membership_period,
  profileId: row.profile_id,
  dependentId: row.dependent_id,
  membershipType: row.membership_type as AnnualMembershipType,
  status: row.status as AnnualMembershipStatus,
  paymentStatus: row.payment_status as AnnualMembershipPaymentStatus,
  validFrom: row.valid_from,
  validUntil: row.valid_until,
  activatedAt: row.activated_at,
  exemptionReason: row.exemption_reason,
  exemptionGrantedBy: row.exemption_granted_by,
  exemptionGrantedAt: row.exemption_granted_at,
  createdAt: row.created_at,
  updatedAt: row.updated_at
});

export const ownerKeyOf = (membership: AnnualMembership): string =>
  membership.profileId ? `profile:${membership.profileId}` : `dependent:${membership.dependentId}`;

export const groupMembershipsByOwner = (memberships: AnnualMembership[]): Map<string, AnnualMembership[]> => {
  const grouped = new Map<string, AnnualMembership[]>();
  memberships.forEach(membership => {
    const key = ownerKeyOf(membership);
    const current = grouped.get(key) || [];
    current.push(membership);
    grouped.set(key, current);
  });
  return grouped;
};

const orderMemberships = (memberships: AnnualMembership[]): AnnualMembership[] =>
  [...memberships].sort((a, b) => {
    if (b.membershipPeriod !== a.membershipPeriod) return b.membershipPeriod - a.membershipPeriod;
    return String(b.createdAt).localeCompare(String(a.createdAt));
  });

const hasPaidOrExemptHistory = (memberships: AnnualMembership[]): boolean =>
  memberships.some(membership =>
    (membership.status === AnnualMembershipStatus.ACTIVE || membership.status === AnnualMembershipStatus.EXPIRED) &&
    (membership.paymentStatus === AnnualMembershipPaymentStatus.PAID ||
      membership.paymentStatus === AnnualMembershipPaymentStatus.EXEMPT)
  );

/**
 * Consolida a situação anual de um titular (perfil ou dependente):
 * resumo para exibição e aviso de renovação, sempre a partir do vencimento real.
 */
export const resolveOwnerState = (
  memberships: AnnualMembership[],
  todayUtc: number = getTodayUtc()
): AnnualOwnerState => {
  const ordered = orderMemberships(memberships);

  const pendingRenewal = ordered.find(membership =>
    membership.membershipType === AnnualMembershipType.RENEWAL &&
    membership.status === AnnualMembershipStatus.PENDING &&
    (membership.paymentStatus === AnnualMembershipPaymentStatus.PENDING ||
      membership.paymentStatus === AnnualMembershipPaymentStatus.OVERDUE ||
      membership.paymentStatus === AnnualMembershipPaymentStatus.EXEMPT)
  ) || null;

  const currentMembership = ordered.find(membership =>
    membership.status === AnnualMembershipStatus.ACTIVE || membership.status === AnnualMembershipStatus.EXPIRED
  ) || null;

  const reference = currentMembership || pendingRenewal;

  if (!reference) {
    return { memberships, pendingRenewal, currentMembership, summary: null, notice: null };
  }

  const dateOnly = parseDateOnly(reference.validUntil);
  const daysRemaining = dateOnly ? daysUntil(dateOnly.timestamp, todayUtc) : null;
  const isExempt = reference.paymentStatus === AnnualMembershipPaymentStatus.EXEMPT;
  const isExpired =
    reference.status === AnnualMembershipStatus.EXPIRED ||
    (dateOnly !== null && dateOnly.timestamp < todayUtc);
  const isExpiringSoon =
    !isExpired &&
    reference.status === AnnualMembershipStatus.ACTIVE &&
    daysRemaining !== null &&
    daysRemaining >= 0 &&
    daysRemaining <= RENEWAL_NOTICE_DAYS;
  const isActivePaid =
    reference.status === AnnualMembershipStatus.ACTIVE &&
    !isExpired &&
    (reference.paymentStatus === AnnualMembershipPaymentStatus.PAID || isExempt);
  const needsPayment =
    pendingRenewal !== null && pendingRenewal.paymentStatus !== AnnualMembershipPaymentStatus.EXEMPT;

  const summary: AnnualMembershipSummary = {
    membershipId: reference.id,
    membershipPeriod: reference.membershipPeriod,
    membershipType: pendingRenewal ? pendingRenewal.membershipType : reference.membershipType,
    status: reference.status,
    paymentStatus: reference.paymentStatus,
    validFrom: reference.validFrom,
    validUntil: reference.validUntil,
    daysUntilExpiration: daysRemaining,
    isExempt,
    isActivePaid,
    isExpired,
    isExpiringSoon,
    needsPayment,
    shouldOfferPayment: !isExempt && (!isActivePaid || needsPayment || isExpired || isExpiringSoon)
  };

  let notice: OwnerRenewalNotice | null = null;
  if (hasPaidOrExemptHistory(memberships)) {
    if (pendingRenewal) {
      const pendingDate = parseDateOnly(pendingRenewal.validUntil);
      notice = {
        kind: pendingRenewal.paymentStatus === AnnualMembershipPaymentStatus.EXEMPT ? 'EXPIRED' : 'PENDING_PAYMENT',
        membership: pendingRenewal,
        daysUntilExpiration: pendingDate ? daysUntil(pendingDate.timestamp, todayUtc) : null
      };
    } else if (isExpired) {
      notice = { kind: 'EXPIRED', membership: reference, daysUntilExpiration: daysRemaining };
    } else if (isExpiringSoon) {
      notice = { kind: 'EXPIRING', membership: reference, daysUntilExpiration: daysRemaining };
    }
  }

  return { memberships, pendingRenewal, currentMembership, summary, notice };
};

/**
 * Traduz a situação anual em texto, tom visual e se o pagamento deve ser oferecido.
 * Usado tanto pela área do atleta quanto pelos dependentes.
 */
export const describeAnnualSummary = (
  summary: AnnualMembershipSummary | null,
  fallbackPaid: boolean,
  fallbackPeriod: number = new Date().getUTCFullYear()
): AnnualStatusDescriptor => {
  if (!summary) {
    return {
      period: fallbackPeriod,
      label: fallbackPaid ? 'Confirmado' : 'Pendente',
      tone: fallbackPaid ? 'ok' : 'danger',
      showPay: !fallbackPaid,
      validUntilLabel: null
    };
  }

  const validUntilLabel = parseDateOnly(summary.validUntil)?.label ?? null;
  const base = { period: summary.membershipPeriod, validUntilLabel };

  if (summary.isExempt) {
    return { ...base, label: 'Isento', tone: 'info', showPay: false };
  }

  if (summary.needsPayment) {
    return { ...base, label: 'Renovação pendente', tone: 'danger', showPay: true };
  }

  if (summary.isExpired) {
    return { ...base, label: 'Vencida', tone: 'danger', showPay: true };
  }

  if (summary.isExpiringSoon) {
    const days = summary.daysUntilExpiration;
    const label = days === null
      ? 'Vencendo'
      : days <= 0
        ? 'Vence hoje'
        : days === 1
          ? 'Vence em 1 dia'
          : `Vence em ${days} dias`;
    return { ...base, label, tone: 'warn', showPay: true };
  }

  if (summary.isActivePaid) {
    return { ...base, label: 'Confirmado', tone: 'ok', showPay: false };
  }

  return { ...base, label: 'Pendente', tone: 'danger', showPay: true };
};
