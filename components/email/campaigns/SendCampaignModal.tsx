import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, CalendarClock, Send } from 'lucide-react';
import { EmailAudienceFilter, EmailTemplate } from '../types';
import { useAuth } from '../../../context/AuthContext';
import { useToast } from '../../../context/ToastContext';
import { useAcademyOptions, useEmailAudiencePreview } from '../../../hooks/useEmailAudience';
import { useEmailCampaigns } from '../../../hooks/useEmailCampaigns';
import { EMPTY_AUDIENCE_FILTER, buildAudienceSummary } from '../../../utils/emailAudience';
import { AudienceFiltersPanel } from './AudienceFiltersPanel';
import { Button, Field, Input, Modal, Notice, Select } from '../../ui';

interface SendCampaignModalProps {
  templates: EmailTemplate[];
  initialTemplateId?: string | null;
  onClose: () => void;
  onCreated: () => void;
}

const brasíliaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

const TEST_EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;

export const SendCampaignModal: React.FC<SendCampaignModalProps> = ({ templates, initialTemplateId, onClose, onCreated }) => {
  const requestIdRef = useRef<string | null>(null);
  if (!requestIdRef.current) requestIdRef.current = crypto.randomUUID();
  const submitInProgressRef = useRef(false);
  const { addToast } = useToast();
  const { user } = useAuth();
  const { academies, isLoading: academiesLoading } = useAcademyOptions();
  const [testMode, setTestMode] = useState(false);
  const [testEmail, setTestEmail] = useState(user?.email || '');
  const [templateId, setTemplateId] = useState(initialTemplateId || '');
  const [filter, setFilter] = useState<EmailAudienceFilter>(() => ({ ...EMPTY_AUDIENCE_FILTER }));
  const [when, setWhen] = useState<'now' | 'scheduled'>('now');
  const [date, setDate] = useState(brasíliaToday);
  const [time, setTime] = useState('09:00');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const { count, isCounting, error: countError } = useEmailAudiencePreview(filter, !!templateId && !testMode);
  const { createCampaign, isCreating } = useEmailCampaigns();
  const selectedTemplate = templates.find(template => template.id === templateId);
  const testEmailValid = TEST_EMAIL_PATTERN.test(testEmail.trim());
  const scheduledInstant = useMemo(() => when === 'scheduled' && date && time ? new Date(`${date}T${time}:00-03:00`) : null, [date, time, when]);
  const scheduleInvalid = when === 'scheduled' && (!scheduledInstant || Number.isNaN(scheduledInstant.getTime()) || scheduledInstant.getTime() <= Date.now());

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isCreating || submitInProgressRef.current) return;
    if (!selectedTemplate || scheduleInvalid || (testMode && !testEmailValid) || (!testMode && (count === null || count < 1 || isCounting))) return;
    submitInProgressRef.current = true;
    setSubmitError(null);
    const result = await createCampaign({
      requestId: requestIdRef.current!,
      templateId: selectedTemplate.id,
      filter,
      audienceSummary: buildAudienceSummary(filter, academies),
      scheduledAt: when === 'scheduled' ? scheduledInstant!.toISOString() : null,
      testMode,
      testEmail: testMode ? testEmail.trim() : null,
    });
    submitInProgressRef.current = false;
    if (result.error) {
      setSubmitError(result.error);
      addToast('error', result.error);
      return;
    }
    const total = result.data?.totalRecipients ?? (testMode ? 1 : count ?? 0);
    addToast('success', `${total.toLocaleString('pt-BR')} destinatários entraram na fila.`);
    onCreated();
  };

  const footer = <>
    <Button {...{ type: 'button', onClick: onClose }} variant="secondary" size="lg" disabled={isCreating}>Cancelar</Button>
    <Button {...{ type: 'submit' }} size="lg" isLoading={isCreating} disabled={scheduleInvalid || !templateId || (testMode && !testEmailValid) || (!testMode && (isCounting || !!countError || count === null || count === 0))}>{isCreating ? 'Criando disparo...' : when === 'now' ? 'Enviar agora' : 'Agendar envio'}</Button>
  </>;

  return (
    <Modal titleId="campaign-modal-title" title="Novo disparo em massa" description="Escolha um template e defina quem deve receber." maxWidth="3xl" zIndex={1240} onClose={onClose} closeDisabled={isCreating} onSubmit={event => void submit(event)} footer={footer} bodyClassName="space-y-6 p-5 sm:p-6">
      <label htmlFor="campaign-test-mode" className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-4 dark:border-slate-700">
        <input id="campaign-test-mode" type="checkbox" checked={testMode} onChange={event => setTestMode(event.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-cbjjs-blue" />
        <span><span className="block text-sm font-bold text-slate-800 dark:text-white">Disparo de teste</span><span className="mt-1 block text-xs text-gray-500 dark:text-gray-400">O envio irá apenas para o e-mail informado abaixo e ignorará os filtros de audiência.</span></span>
      </label>
      <Field label="Template" required><Select required value={templateId} onChange={event => setTemplateId(event.target.value)}><option value="">Selecione um template</option>{templates.map(template => <option key={template.id} value={template.id}>{template.name} · {template.subject}</option>)}</Select></Field>
      {testMode ? (
        <div className="space-y-3">
          <Field label="E-mail para o teste" required><Input type="email" required value={testEmail} onChange={event => setTestEmail(event.target.value)} placeholder="nome@exemplo.com" /></Field>
          {!testEmailValid && <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">Informe um e-mail de teste válido.</p>}
          <Notice tone="info"><p className="text-xs text-gray-500 dark:text-gray-400">O teste envia somente para o endereço informado e ignora os filtros de audiência. Os dados de personalização (nome, faixa, academia) continuam sendo os do administrador logado.</p></Notice>
        </div>
      ) : (
        <>
          <AudienceFiltersPanel filter={filter} onChange={setFilter} academies={academies} academiesLoading={academiesLoading} />
          <section className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 dark:border-slate-700 dark:bg-slate-900 sm:p-5">
            <p className="text-xs font-bold text-cbjjs-blue dark:text-blue-300">Público estimado</p>
            <div aria-live="polite" className="mt-1 text-3xl font-black tracking-tight text-slate-800 dark:text-white">{isCounting ? <span className="text-lg text-gray-500 dark:text-gray-400">Contando...</span> : count === null ? '—' : count.toLocaleString('pt-BR')}</div>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Destinatários únicos nos filtros selecionados</p>
            {countError && <p role="alert" className="mt-2 text-xs font-semibold text-red-600 dark:text-red-400">{countError}</p>}
          </section>
        </>
      )}
      <fieldset>
        <legend className="mb-3 text-sm font-black text-slate-800 dark:text-white">Quando enviar?</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          <button type="button" aria-pressed={when === 'now'} onClick={() => setWhen('now')} className={`flex items-center gap-3 rounded-xl border p-4 text-left ${when === 'now' ? 'border-cbjjs-blue bg-blue-50 dark:border-blue-400 dark:bg-slate-700' : 'border-gray-200 dark:border-slate-700'}`}><Send size={18} className="text-cbjjs-blue dark:text-blue-300" /><span className="text-sm font-bold text-slate-800 dark:text-white">Enviar agora</span></button>
          <button type="button" aria-pressed={when === 'scheduled'} onClick={() => setWhen('scheduled')} className={`flex items-center gap-3 rounded-xl border p-4 text-left ${when === 'scheduled' ? 'border-cbjjs-blue bg-blue-50 dark:border-blue-400 dark:bg-slate-700' : 'border-gray-200 dark:border-slate-700'}`}><CalendarClock size={18} className="text-cbjjs-blue dark:text-blue-300" /><span className="text-sm font-bold text-slate-800 dark:text-white">Agendar envio</span></button>
        </div>
        {when === 'scheduled' && <div className="mt-4 grid gap-3 sm:grid-cols-2"><Field label="Data"><Input type="date" min={brasíliaToday()} required value={date} onChange={event => setDate(event.target.value)} /></Field><Field label="Horário · Brasília"><Input type="time" required value={time} onChange={event => setTime(event.target.value)} /></Field>{scheduleInvalid && <p className="sm:col-span-2 text-xs font-semibold text-red-600 dark:text-red-400">Escolha uma data e horário futuros, considerando o fuso de Brasília.</p>}</div>}
      </fieldset>
      {submitError && <Notice tone="error" role="alert" icon={AlertCircle}>{submitError}</Notice>}
      <p className="text-xs text-gray-500 dark:text-gray-400">O disparo ficará <strong className="text-slate-700 dark:text-gray-200">Agendado</strong> até o motor de envio entrar em operação.</p>
    </Modal>
  );
};
