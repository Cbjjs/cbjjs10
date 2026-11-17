import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext';
import { EmailSuppressionReason } from '../components/email/types';
import { supabase } from '../lib/supabase';
import { safeDbCall } from '../utils/dbResilience';
import { useSupabaseQuery } from './useSupabaseQuery';

export interface EmailSuppression {
  id: string;
  email: string;
  reason: EmailSuppressionReason;
  sourceCampaignId: string | null;
  notes: string | null;
  createdAt: string;
}

export function useEmailSuppressions() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const query = useSupabaseQuery<EmailSuppression[]>(['email-suppressions'], async signal => {
    const response = await supabase.from('email_suppressions')
      .select('id, email, reason, source_campaign_id, notes, created_at', { count: 'exact' })
      .order('created_at', { ascending: false }).limit(1000).abortSignal(signal);
    if (response.error) return { data: null, error: response.error, count: response.count };
    return {
      data: (response.data || []).map(row => ({
        id: row.id,
        email: row.email,
        reason: row.reason as EmailSuppressionReason,
        sourceCampaignId: row.source_campaign_id,
        notes: row.notes,
        createdAt: row.created_at,
      })),
      error: null,
      count: response.count,
    };
  });

  const addMutation = useMutation({
    mutationFn: async (input: { email: string; reason: EmailSuppressionReason; notes: string }) => {
      const email = input.email.trim().toLowerCase();
      const result = await safeDbCall(async () => await supabase.from('email_suppressions').insert({
        email,
        reason: input.reason,
        notes: input.notes.trim() || null,
        created_by: user?.id ?? null,
      }).select('id').single(), { retries: 1, label: 'EmailSuppression' });
      if (result.error) {
        if (result.error.code === '23505') return 'Este e-mail já está na lista de descadastro.';
        return result.error.message || 'Não foi possível adicionar o e-mail à lista de descadastro.';
      }
      await queryClient.invalidateQueries({ queryKey: ['email-suppressions'] });
      return null;
    },
  });

  const removeMutation = useMutation({
    mutationFn: async (id: string) => {
      const result = await safeDbCall(async () => await supabase.from('email_suppressions').delete().eq('id', id), {
        retries: 1,
        label: 'EmailSuppression',
      });
      if (result.error) return result.error.message || 'Não foi possível remover o e-mail da lista de descadastro.';
      await queryClient.invalidateQueries({ queryKey: ['email-suppressions'] });
      return null;
    },
  });

  return {
    suppressions: query.data?.data || [],
    totalCount: query.data?.count ?? query.data?.data.length ?? 0,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    addSuppression: addMutation.mutateAsync,
    removeSuppression: removeMutation.mutateAsync,
    isSaving: addMutation.isPending || removeMutation.isPending,
  };
}
