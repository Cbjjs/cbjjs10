import { useEffect, useRef, useState } from 'react';
import { useSupabaseQuery } from './useSupabaseQuery';
import { supabase } from '../lib/supabase';
import { EmailAudienceFilter } from '../components/email/types';

export function useEmailAudiencePreview(filter: EmailAudienceFilter, enabled: boolean) {
  const [count, setCount] = useState<number | null>(null);
  const [isCounting, setIsCounting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const serialized = JSON.stringify(filter);

  useEffect(() => {
    controllerRef.current?.abort();
    if (!enabled) {
      setIsCounting(false);
      setError(null);
      setCount(null);
      return;
    }
    const controller = new AbortController();
    controllerRef.current = controller;
    setIsCounting(true);
    setCount(null);
    setError(null);
    const timer = window.setTimeout(async () => {
      try {
        const { data, error: invokeError } = await supabase.functions.invoke('email-audience-preview', {
          body: { filter: JSON.parse(serialized) as EmailAudienceFilter },
        });
        if (controller.signal.aborted) return;
        if (invokeError) {
          const context = (invokeError as { context?: Response }).context;
          const payload = context ? await context.clone().json().catch(() => null) as { error?: string } | null : null;
          throw new Error(payload?.error || invokeError.message || 'Não foi possível calcular o público.');
        }
        if (typeof data?.count !== 'number') throw new Error(data?.error || 'Resposta inválida ao calcular o público.');
        setCount(data.count);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'Não foi possível calcular o público.');
      } finally {
        if (!controller.signal.aborted) setIsCounting(false);
      }
    }, 500);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [enabled, serialized]);

  return { count, isCounting, error };
}

export interface AcademyOption { id: string; name: string }
export function useAcademyOptions() {
  const query = useSupabaseQuery<AcademyOption[]>(['email-academy-options'], async signal => {
    const response = await supabase.from('academies').select('id, name, deleted').order('name').abortSignal(signal);
    if (response.error) return { data: null, error: response.error, count: response.count };
    return { data: (response.data || []).filter(academy => academy.deleted !== 'yes').map(({ id, name }) => ({ id, name })), error: null, count: response.count };
  });
  return { academies: query.data?.data || [], isLoading: query.isLoading, isError: query.isError };
}
