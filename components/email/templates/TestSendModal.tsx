import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { EmailTemplate } from '../types';
import { supabase } from '../../../lib/supabase';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { safeDbCall } from '../../../utils/dbResilience';
import { renderSample, sanitizeTemplateHtml } from '../../../utils/emailTemplate';
import { Button, Field, Input, Modal, Notice } from '../../ui';

interface TestSendModalProps {
  template: Pick<EmailTemplate, 'subject' | 'bodyHtml'>;
  onClose: () => void;
}

export const TestSendModal: React.FC<TestSendModalProps> = ({ template, onClose }) => {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [from, setFrom] = useState('onboarding@resend.dev');
  const [to, setTo] = useState(user?.email || '');
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  useEffect(() => {
    let active = true;
    const loadFromSetting = async () => {
      const response = await safeDbCall(async () => {
        const result = await supabase.from('system_settings').select('value').eq('key', 'email_from_email').maybeSingle();
        return { data: result.data, error: result.error };
      }, { label: 'TestEmail_FromSetting', retries: 1 });
      if (!active || response.error) return;
      const setting = response.data as { value?: string | null } | null;
      if (setting?.value?.trim()) setFrom(setting.value.trim());
    };
    void loadFromSetting();
    return () => { active = false; };
  }, []);

  const send = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!from.trim() || !to.trim()) {
      addToast('error', 'Preencha o remetente e o destinatário.');
      return;
    }
    setIsLoading(true);
    setResult(null);
    try {
      const { data, error } = await supabase.functions.invoke('send-test-email', {
        body: {
          from: from.trim(),
          to: to.trim(),
          subject: renderSample(template.subject),
          html: sanitizeTemplateHtml(renderSample(template.bodyHtml)),
        },
      });
      if (error) {
        const context = (error as { context?: Response }).context;
        const payload = context ? await context.clone().json().catch(() => null) as { error?: string; details?: unknown } | null : null;
        const details = payload?.details ? `: ${typeof payload.details === 'string' ? payload.details : JSON.stringify(payload.details)}` : '';
        throw new Error(payload?.error ? `${payload.error}${details}` : error.message || 'Falha ao chamar a função de envio.');
      }
      if (data?.error) throw new Error(data.error + (data.details ? `: ${typeof data.details === 'string' ? data.details : JSON.stringify(data.details)}` : ''));
      const message = `E-mail enviado com sucesso. ID do envio: ${data?.id || 'não informado'}.`;
      setResult({ success: true, message });
      addToast('success', message);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Não foi possível enviar o e-mail de teste.';
      setResult({ success: false, message });
      addToast('error', message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal titleId="test-send-title" title="Enviar teste" description="O conteúdo será enviado apenas ao destinatário informado." maxWidth="xl" zIndex={1250} onClose={onClose} closeDisabled={isLoading} onSubmit={event => void send(event)} bodyClassName="space-y-4 p-5 sm:p-6">
      <Field label="Remetente" required><Input required value={from} onChange={event => setFrom(event.target.value)} /></Field>
      <Field label="Destinatário" required><Input required type="email" value={to} onChange={event => setTo(event.target.value)} /></Field>
      <div className="rounded-xl bg-gray-50 p-4 dark:bg-slate-900"><p className="text-[10px] font-black uppercase tracking-wider text-gray-400">Assunto do teste</p><p className="mt-2 break-words text-sm font-semibold text-slate-700 dark:text-gray-200">{renderSample(template.subject)}</p></div>
      {result && <Notice tone={result.success ? 'success' : 'error'} icon={result.success ? CheckCircle2 : AlertCircle}><p className="break-words text-sm font-medium">{result.message}</p></Notice>}
      <div className="flex justify-end gap-3 pt-2"><Button {...{ type: 'button', onClick: onClose }} variant="secondary" disabled={isLoading}>Fechar</Button><Button {...{ type: 'submit' }} isLoading={isLoading}>{isLoading ? 'Enviando...' : 'Enviar teste'}</Button></div>
    </Modal>
  );
};
