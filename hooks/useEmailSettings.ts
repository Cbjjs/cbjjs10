import { supabase } from '../lib/supabase';
import { useSupabaseQuery } from './useSupabaseQuery';

export interface EmailSettingsView {
  fromName: string;
  fromEmail: string;
  replyTo: string;
  batchSize: number;
  dailyLimit: number;
  ratePerSecond: number;
  unsubscribeFooter: string;
}

const SETTING_KEYS = [
  'email_from_name',
  'email_from_email',
  'email_reply_to',
  'email_batch_size',
  'email_daily_limit',
  'email_rate_per_second',
  'email_unsubscribe_footer',
];

export function useEmailSettings() {
  const query = useSupabaseQuery<EmailSettingsView>(['email-settings'], async signal => {
    const response = await supabase.from('system_settings')
      .select('key, value').in('key', SETTING_KEYS).abortSignal(signal);
    if (response.error) return { data: null, error: response.error, count: response.count };

    const values = new Map<string, string>((response.data || []).map(row => [row.key, String(row.value ?? '').trim()]));
    const integer = (key: string, fallback: number) => {
      const parsed = Number(values.get(key));
      return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
    };
    return {
      data: {
        fromName: values.get('email_from_name') || '',
        fromEmail: values.get('email_from_email') || '',
        replyTo: values.get('email_reply_to') || '',
        batchSize: integer('email_batch_size', 200),
        dailyLimit: integer('email_daily_limit', 90),
        ratePerSecond: integer('email_rate_per_second', 8),
        unsubscribeFooter: values.get('email_unsubscribe_footer') || '',
      },
      error: null,
      count: response.count,
    };
  });

  const settings = query.data?.data || {
    fromName: '',
    fromEmail: '',
    replyTo: '',
    batchSize: 200,
    dailyLimit: 90,
    ratePerSecond: 8,
    unsubscribeFooter: '',
  };
  return {
    ...settings,
    isSenderConfigured: !!settings.fromEmail,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
  };
}
