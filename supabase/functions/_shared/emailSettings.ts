export interface EmailSettings {
  fromName: string | null;
  fromEmail: string | null;
  replyTo: string | null;
  batchSize: number;
  dailyLimit: number;
  ratePerSecond: number;
  unsubscribeFooter: string | null;
}

export async function loadEmailSettings(admin: any): Promise<EmailSettings> {
  const keys = ['email_from_name', 'email_from_email', 'email_reply_to', 'email_batch_size', 'email_daily_limit', 'email_rate_per_second', 'email_unsubscribe_footer'];
  const { data, error } = await admin.from('system_settings').select('key, value').in('key', keys);
  if (error) throw error;
  const values = new Map<string, string>((data || []).map((row: { key: string; value: string | null }) => [row.key, row.value || '']));
  const integer = (key: string, fallback: number) => {
    const parsed = Number(values.get(key));
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
  };
  return {
    fromName: values.get('email_from_name')?.trim() || null,
    fromEmail: values.get('email_from_email')?.trim() || null,
    replyTo: values.get('email_reply_to')?.trim() || null,
    batchSize: integer('email_batch_size', 200),
    dailyLimit: integer('email_daily_limit', 90),
    ratePerSecond: integer('email_rate_per_second', 8),
    unsubscribeFooter: values.get('email_unsubscribe_footer')?.trim() || null,
  };
}
