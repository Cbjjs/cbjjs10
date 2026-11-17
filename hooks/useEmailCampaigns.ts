import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { EmailCampaign, EmailCampaignStatus } from '../components/email/types';
import { supabase } from '../lib/supabase';
import { CampaignAction, isCampaignActive } from '../utils/emailAudience';
import { useSupabaseQuery } from './useSupabaseQuery';

export interface CreateCampaignInput {
  requestId: string;
  templateId: string;
  filter: import('../components/email/types').EmailAudienceFilter;
  audienceSummary: string;
  scheduledAt: string | null;
  testMode?: boolean;
  testEmail?: string | null;
}

export interface CampaignFailure {
  id: number;
  email: string;
  recipientName: string | null;
  lastError: string | null;
  attempts: number;
}

export function useEmailCampaigns() {
  const queryClient = useQueryClient();
  const [isCreating, setIsCreating] = useState(false);
  const [controllingId, setControllingId] = useState<string | null>(null);
  const query = useSupabaseQuery<EmailCampaign[]>(['email-campaigns'], async signal => {
    const response = await supabase.from('email_campaigns')
      .select('id, template_id, template_name, subject, audience_summary, total_recipients, sent_count, failed_count, suppressed_count, status, scheduled_at, created_at, batch_size, daily_limit, last_error, started_at, finished_at')
      .order('created_at', { ascending: false }).abortSignal(signal);
    if (response.error) return { data: null, error: response.error, count: response.count };
    return {
      data: (response.data || []).map(row => ({
        id: row.id, templateId: row.template_id, templateName: row.template_name, subject: row.subject,
        audienceSummary: row.audience_summary, totalRecipients: row.total_recipients, sentCount: row.sent_count,
        failedCount: row.failed_count, suppressedCount: row.suppressed_count, status: row.status as EmailCampaignStatus,
        scheduledAt: row.scheduled_at, createdAt: row.created_at, batchSize: row.batch_size, dailyLimit: row.daily_limit,
        lastError: row.last_error, startedAt: row.started_at, finishedAt: row.finished_at,
      })),
      error: null,
      count: response.count,
    };
  }, {
    refetchInterval: query => query.state.data?.data.some(campaign => isCampaignActive(campaign.status)) ? 5000 : false,
  });

  const createCampaign = useCallback(async (input: CreateCampaignInput): Promise<{
    error: string | null;
    data?: { campaignId: string; totalRecipients: number; suppressedCount: number; scheduledAt: string };
  }> => {
    setIsCreating(true);
    try {
      const { data, error } = await supabase.functions.invoke('email-campaign-create', { body: input });
      if (error) {
        const context = (error as { context?: Response }).context;
        const payload = context ? await context.clone().json().catch(() => null) as { error?: string } | null : null;
        return { error: payload?.error || error.message || 'Não foi possível criar o disparo.' };
      }
      if (data?.error) return { error: data.error };
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['email-campaigns'] }),
        queryClient.invalidateQueries({ queryKey: ['email-campaign-count'] }),
      ]);
      return { error: null, data };
    } catch (cause) {
      return { error: cause instanceof Error ? cause.message : 'Não foi possível criar o disparo.' };
    } finally {
      setIsCreating(false);
    }
  }, [queryClient]);

  const controlCampaign = useCallback(async (campaignId: string, action: CampaignAction): Promise<{ error: string | null }> => {
    setControllingId(campaignId);
    try {
      const { data, error } = await supabase.functions.invoke('email-campaign-control', { body: { campaignId, action } });
      if (error) {
        const context = (error as { context?: Response }).context;
        const payload = context ? await context.clone().json().catch(() => null) as { error?: string } | null : null;
        return { error: payload?.error || error.message || 'Não foi possível atualizar o disparo.' };
      }
      if (data?.error) return { error: data.error };
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['email-campaigns'] }),
        queryClient.invalidateQueries({ queryKey: ['email-campaign-count'] }),
        queryClient.invalidateQueries({ queryKey: ['email-campaign-failures'] }),
      ]);
      return { error: null };
    } catch (cause) {
      return { error: cause instanceof Error ? cause.message : 'Não foi possível atualizar o disparo.' };
    } finally {
      setControllingId(null);
    }
  }, [queryClient]);

  return {
    campaigns: query.data?.data || [],
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    createCampaign,
    isCreating,
    controlCampaign,
    controllingId,
  };
}

export function useCampaignFailures(campaignId: string | null, isActive: boolean) {
  const query = useSupabaseQuery<CampaignFailure[]>(['email-campaign-failures', campaignId], async signal => {
    const response = await supabase.from('email_campaign_recipients')
      .select('id, email, recipient_name, last_error, attempts', { count: 'exact' })
      .eq('campaign_id', campaignId as string).eq('status', 'FAILED')
      .order('id', { ascending: true }).limit(100).abortSignal(signal);
    if (response.error) return { data: null, error: response.error, count: response.count };
    return {
      data: (response.data || []).map(row => ({
        id: Number(row.id), email: row.email, recipientName: row.recipient_name,
        lastError: row.last_error, attempts: row.attempts,
      })),
      error: null,
      count: response.count,
    };
  }, {
    enabled: !!campaignId,
    refetchInterval: isActive ? 5000 : false,
  });

  const failures = query.data?.data || [];
  return {
    failures,
    failureCount: query.data?.count ?? failures.length,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}

export type { CampaignAction };
