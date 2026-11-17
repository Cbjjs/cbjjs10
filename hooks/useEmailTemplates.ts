import { useCallback, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { EmailTemplate } from '../components/email/types';
import { supabase } from '../lib/supabase';
import { safeDbCall } from '../utils/dbResilience';
import { sanitizeTemplateHtml } from '../utils/emailTemplate';
import { useSupabaseQuery } from './useSupabaseQuery';

interface SaveTemplateInput {
  id?: string;
  name: string;
  subject: string;
  bodyHtml: string;
}

interface MutationResult {
  error: string | null;
}

export function useEmailTemplates() {
  const queryClient = useQueryClient();
  const [isSaving, setIsSaving] = useState(false);
  const query = useSupabaseQuery<EmailTemplate[]>(['email-templates'], async signal => {
    const response = await supabase.from('email_templates')
      .select('id, name, subject, body_html, created_by, updated_by, created_at, updated_at')
      .order('updated_at', { ascending: false })
      .abortSignal(signal);
    if (response.error) return { data: null, error: response.error, count: response.count };
    return {
      data: (response.data || []).map(row => ({
        id: row.id,
        name: row.name,
        subject: row.subject,
        bodyHtml: row.body_html,
        createdBy: row.created_by,
        updatedBy: row.updated_by,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })),
      error: null,
      count: response.count,
    };
  });

  const runMutation = useCallback(async (operation: () => Promise<{ data: unknown; error: unknown }>, label: string): Promise<MutationResult> => {
    setIsSaving(true);
    try {
      const result = await safeDbCall(async () => operation(), { label, retries: 1 });
      if (result.error) return { error: result.error instanceof Error ? result.error.message : String((result.error as { message?: string }).message || 'Não foi possível concluir a operação.') };
      await queryClient.invalidateQueries({ queryKey: ['email-templates'] });
      return { error: null };
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'Não foi possível concluir a operação.' };
    } finally {
      setIsSaving(false);
    }
  }, [queryClient]);

  const saveTemplate = useCallback(async ({ id, name, subject, bodyHtml }: SaveTemplateInput): Promise<MutationResult> => {
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return { error: authError?.message || 'Sessão administrativa inválida.' };
    const values = {
      name: name.trim(),
      subject: subject.trim(),
      body_html: sanitizeTemplateHtml(bodyHtml),
      updated_by: user.id,
    };
    return runMutation(
      () => id
        ? supabase.from('email_templates').update(values).eq('id', id)
        : supabase.from('email_templates').insert({ ...values, created_by: user.id }),
      id ? 'EmailTemplate_Update' : 'EmailTemplate_Create'
    );
  }, [runMutation]);

  const deleteTemplate = useCallback((id: string) => runMutation(
    () => supabase.from('email_templates').delete().eq('id', id),
    'EmailTemplate_Delete'
  ), [runMutation]);

  const duplicateTemplate = useCallback((template: EmailTemplate) => saveTemplate({
    name: `${template.name} (cópia)`,
    subject: template.subject,
    bodyHtml: template.bodyHtml,
  }), [saveTemplate]);

  return {
    templates: query.data?.data || [],
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: query.refetch,
    saveTemplate,
    deleteTemplate,
    duplicateTemplate,
    isSaving,
  };
}
