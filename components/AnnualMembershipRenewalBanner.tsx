import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, Clock, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSupabaseQuery } from '../hooks/useSupabaseQuery';
import { supabase } from '../lib/supabase';
import { AnnualMembership, AnnualMembershipPaymentStatus, NavigationIntent } from '../types';
import {
  ANNUAL_MEMBERSHIP_SELECT,
  getTodayUtc,
  groupMembershipsByOwner,
  mapAnnualMembership,
  OwnerRenewalNotice,
  parseDateOnly,
  resolveOwnerState
} from '../utils/annualMembership';

interface AnnualMembershipRenewalBannerProps {
  onNavigate?: (page: string, intent?: NavigationIntent) => void;
}

type BannerNotice = OwnerRenewalNotice & {
  membership: AnnualMembership;
  personName: string;
  navigateTo: string;
};

type BannerData = {
  memberships: AnnualMembership[];
  nameByOwner: Map<string, string>;
};

export const AnnualMembershipRenewalBanner: React.FC<AnnualMembershipRenewalBannerProps> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [isDismissed, setIsDismissed] = useState(false);

  const { data: queryData } = useSupabaseQuery<BannerData>(
    ['annual-membership-renewal-banner', user?.id],
    async signal => {
      const { data: dependentData, error: dependentError } = await supabase
        .from('dependents')
        .select('id, full_name')
        .eq('parent_id', user!.id)
        .abortSignal(signal);

      if (dependentError) return { data: null, error: dependentError };

      const profileResult = await supabase
        .from('annual_memberships')
        .select(ANNUAL_MEMBERSHIP_SELECT)
        .eq('profile_id', user!.id)
        .abortSignal(signal);

      if (profileResult.error) return { data: null, error: profileResult.error };

      const dependents = (dependentData || []) as Array<{ id: string; full_name: string }>;
      let dependentMemberships: any[] = [];

      if (dependents.length > 0) {
        const dependentResult = await supabase
          .from('annual_memberships')
          .select(ANNUAL_MEMBERSHIP_SELECT)
          .in('dependent_id', dependents.map(dependent => dependent.id))
          .abortSignal(signal);

        if (dependentResult.error) return { data: null, error: dependentResult.error };
        dependentMemberships = dependentResult.data || [];
      }

      const nameByOwner = new Map<string, string>();
      nameByOwner.set(`profile:${user!.id}`, 'Sua filiação anual');
      dependents.forEach(dependent => nameByOwner.set(`dependent:${dependent.id}`, dependent.full_name));

      const memberships = [...(profileResult.data || []), ...dependentMemberships].map(mapAnnualMembership);

      return { data: { memberships, nameByOwner }, error: null };
    },
    { enabled: Boolean(user?.id && user.isBoardingComplete) }
  );

  const notices = useMemo<BannerNotice[]>(() => {
    if (!queryData?.data) return [];

    const { memberships, nameByOwner } = queryData.data;
    const todayUtc = getTodayUtc();

    return Array.from(groupMembershipsByOwner(memberships).entries())
      .map(([ownerKey, ownerMemberships]) => {
        const state = resolveOwnerState(ownerMemberships, todayUtc);
        if (!state.notice) return null;
        return {
          ...state.notice,
          personName: nameByOwner.get(ownerKey) || 'Filiação anual',
          navigateTo: ownerMemberships[0].dependentId ? 'my-dependents' : 'profile'
        } as BannerNotice;
      })
      .filter((notice): notice is BannerNotice => notice !== null);
  }, [queryData]);

  if (!user || !user.isBoardingComplete || isDismissed || notices.length === 0) return null;

  const handleRenew = (notice: BannerNotice) => {
    onNavigate?.(notice.navigateTo, {
      action: 'renew-membership',
      dependentId: notice.membership.dependentId || undefined
    });
  };

  return (
    <section
      aria-label="Aviso sobre filiação anual"
      className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950 shadow-sm dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-100 md:p-5"
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" size={22} aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-bold">Atenção à filiação anual</h2>
            <button
              type="button"
              onClick={() => setIsDismissed(true)}
              aria-label="Fechar aviso de filiação anual"
              className="-mr-1 -mt-1 rounded-lg p-1.5 text-amber-700 transition-colors hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/50"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="mt-3 space-y-3">
            {notices.map((notice, index) => {
              const dateOnly = parseDateOnly(notice.membership.validUntil);
              const isExempt = notice.membership.paymentStatus === AnnualMembershipPaymentStatus.EXEMPT;
              const daysUntilExpiration = notice.daysUntilExpiration;

              return (
                <div key={notice.membership.id} className={index > 0 ? 'border-t border-amber-200 pt-3 dark:border-amber-900/70' : ''}>
                  <div className="flex items-start gap-2">
                    {notice.kind === 'EXPIRING' ? <Clock size={17} className="mt-0.5 shrink-0 text-amber-700 dark:text-amber-300" aria-hidden="true" /> : null}
                    <div className="min-w-0 flex-1 text-sm leading-relaxed">
                      {isExempt ? (
                        <p>
                          A filiação anual de <strong>{notice.personName}</strong>{' '}
                          {notice.kind === 'EXPIRING' && daysUntilExpiration !== null
                            ? `vence em ${daysUntilExpiration === 0 ? 'hoje' : `${daysUntilExpiration} dias`}.`
                            : 'está vencida ou precisa de renovação.'}{' '}
                          A situação precisa ser renovada ou reavaliada administrativamente.
                        </p>
                      ) : notice.kind === 'PENDING_PAYMENT' ? (
                        <p>
                          A renovação anual de <strong>{notice.personName}</strong> está aguardando pagamento. Toque em <strong>pagar renovação</strong> para gerar a cobrança do novo período.
                        </p>
                      ) : notice.kind === 'EXPIRING' ? (
                        <p>
                          A filiação anual de <strong>{notice.personName}</strong> vence em{' '}
                          <strong>{daysUntilExpiration === 0 ? 'hoje' : `${daysUntilExpiration} dias`}</strong>{' '}
                          ({dateOnly?.label}). Toque em <strong>renovar agora</strong> para adiantar a renovação.
                        </p>
                      ) : (
                        <p>
                          A filiação anual de <strong>{notice.personName}</strong> está vencida{dateOnly ? ` desde ${dateOnly.label}` : ''} e a renovação está pendente. Toque em <strong>renovar filiação</strong> para regularizar.
                        </p>
                      )}
                    </div>
                  </div>

                  {!isExempt && onNavigate ? (
                    <button
                      type="button"
                      onClick={() => handleRenew(notice)}
                      className="mt-3 inline-flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-amber-700 focus:outline-none focus:ring-2 focus:ring-amber-600 focus:ring-offset-2 dark:focus:ring-offset-amber-950"
                    >
                      {notice.kind === 'PENDING_PAYMENT' ? 'Pagar renovação' : notice.kind === 'EXPIRING' ? 'Renovar agora' : 'Renovar filiação'}
                      <ArrowRight size={15} aria-hidden="true" />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
