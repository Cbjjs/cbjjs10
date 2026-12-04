import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { AnnualMembershipSummary } from '../types';
import { useSupabaseQuery } from './useSupabaseQuery';
import { ANNUAL_MEMBERSHIP_SELECT, mapAnnualMembership, resolveOwnerState } from '../utils/annualMembership';

/**
 * Situação da filiação anual do usuário autenticado (titular), usada para
 * decidir quando oferecer pagamento, renovação ou apenas exibir o status.
 */
export function useAnnualMembershipOverview(): AnnualMembershipSummary | null {
  const { user } = useAuth();

  const { data } = useSupabaseQuery<AnnualMembershipSummary | null>(
    ['annual-membership-overview', user?.id],
    async signal => {
      const { data: rows, error } = await supabase
        .from('annual_memberships')
        .select(ANNUAL_MEMBERSHIP_SELECT)
        .eq('profile_id', user!.id)
        .abortSignal(signal);

      if (error) return { data: null, error };

      const memberships = (rows || []).map(mapAnnualMembership);
      return { data: resolveOwnerState(memberships).summary, error: null };
    },
    { enabled: Boolean(user?.id && user.isBoardingComplete) }
  );

  return data?.data ?? null;
}
