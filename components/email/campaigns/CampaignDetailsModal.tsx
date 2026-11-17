import React, { useEffect } from 'react';
import { AlertCircle, Pause, Play, RotateCcw, XCircle } from 'lucide-react';
import { EmailCampaign } from '../types';
import { CampaignAction, availableCampaignActions, campaignProgress, isCampaignActive } from '../../../utils/emailAudience';
import { useCampaignFailures } from '../../../hooks/useEmailCampaigns';
import { CampaignStatusBadge } from './CampaignStatusBadge';
import { Button, EmptyState, Modal, Notice, ProgressBar, SkeletonList, StatTile } from '../../ui';

interface CampaignDetailsModalProps {
  campaign: EmailCampaign;
  onClose: () => void;
  onRequestAction: (campaign: EmailCampaign, action: CampaignAction) => void;
  controllingId: string | null;
}

const dateLabel = (value: string | null | undefined) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo',
  }).format(date);
};

const actionDetails: Record<CampaignAction, { label: string; Icon: typeof Pause; variant: 'secondary' | 'info' | 'danger' }> = {
  pause: { label: 'Pausar', Icon: Pause, variant: 'secondary' },
  resume: { label: 'Retomar', Icon: Play, variant: 'info' },
  cancel: { label: 'Cancelar', Icon: XCircle, variant: 'danger' },
  'retry-failed': { label: 'Reenviar falhas', Icon: RotateCcw, variant: 'info' },
};

export const CampaignDetailsModal: React.FC<CampaignDetailsModalProps> = ({ campaign, onClose, onRequestAction, controllingId }) => {
  const { failures, failureCount, isLoading: failuresLoading, isError: failuresError } = useCampaignFailures(campaign.id, isCampaignActive(campaign.status));
  const progress = campaignProgress(campaign);
  const actions = availableCampaignActions(campaign.status, campaign.failedCount);
  const isControlling = controllingId === campaign.id;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const footer = actions.length > 0 ? actions.map(action => {
    const { label, Icon, variant } = actionDetails[action];
    return <span key={action} className="contents"><Button {...{ type: 'button', onClick: () => onRequestAction(campaign, action) }} variant={variant} size="md" icon={Icon} isLoading={isControlling} disabled={isControlling}>{label}</Button></span>;
  }) : undefined;

  return (
    <Modal titleId="campaign-details-title" title={campaign.templateName} description={campaign.subject} maxWidth="3xl" zIndex={1100} onClose={onClose} footer={footer} bodyClassName="min-h-0 flex-1 space-y-6 overflow-y-auto p-5 sm:p-6">
      <div className="-mb-2"><CampaignStatusBadge status={campaign.status} /></div>
      <dl className="grid gap-4 sm:grid-cols-2">
        {[['Público', campaign.audienceSummary], ['Agendado para', dateLabel(campaign.scheduledAt)], ['Iniciado em', dateLabel(campaign.startedAt)], ['Finalizado em', dateLabel(campaign.finishedAt)]].map(([label, value]) => (
          <div key={label} className="rounded-xl border border-gray-100 bg-gray-50 p-4 dark:border-slate-700 dark:bg-slate-900"><dt className="text-[10px] font-black uppercase tracking-wider text-gray-400 dark:text-gray-500">{label}</dt><dd className="mt-1 break-words text-sm font-semibold text-slate-700 dark:text-gray-200">{value}</dd></div>
        ))}
      </dl>

      <section aria-live="polite" className="rounded-xl border border-blue-100 bg-blue-50/70 p-4 dark:border-slate-700 dark:bg-slate-900 sm:p-5">
        <div className="mb-2 flex items-center justify-between gap-4"><h3 className="text-sm font-black text-slate-800 dark:text-white">Progresso</h3><span className="text-lg font-black text-cbjjs-blue dark:text-blue-300">{progress.percent}%</span></div>
        <ProgressBar size="md" percent={progress.percent} label={progress.label} />
      </section>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Enviados" value={campaign.sentCount.toLocaleString('pt-BR')} />
        <StatTile label="Falhas" value={campaign.failedCount.toLocaleString('pt-BR')} />
        <StatTile label="Não enviados" value={Math.max(0, campaign.totalRecipients - campaign.sentCount - campaign.failedCount).toLocaleString('pt-BR')} />
        <StatTile label="Excluídos por descadastro" value={campaign.suppressedCount.toLocaleString('pt-BR')} hint="Deixados de fora antes de entrar na fila." />
      </section>

      {campaign.lastError && <Notice tone="error" role="alert" icon={AlertCircle}><div><p className="mb-1 font-black">Última falha</p><p>{campaign.lastError}</p></div></Notice>}

      <section>
        <div className="mb-3 flex items-center justify-between"><h3 className="text-sm font-black text-slate-800 dark:text-white">Falhas ({failureCount})</h3></div>
        {failuresLoading ? <SkeletonList label="Carregando falhas" />
          : failuresError ? <Notice tone="error" role="alert">Não foi possível carregar a lista de falhas.</Notice>
            : failures.length === 0 ? <EmptyState title="Nenhuma falha registrada neste disparo." />
              : <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">{failures.slice(0, 100).map(failure => <li key={failure.id} className="rounded-xl border border-gray-100 bg-gray-50 p-3 dark:border-slate-700 dark:bg-slate-900"><div className="flex flex-col justify-between gap-1 sm:flex-row sm:items-start"><div className="min-w-0"><p className="truncate text-sm font-bold text-slate-800 dark:text-white">{failure.recipientName || failure.email}</p><p className="truncate text-xs text-gray-500 dark:text-gray-400">{failure.email}</p></div><span className="shrink-0 text-[10px] font-semibold text-gray-500 dark:text-gray-400">{failure.attempts} {failure.attempts === 1 ? 'tentativa' : 'tentativas'}</span></div><p className="mt-2 line-clamp-2 break-words text-xs text-red-700 dark:text-red-300" title={failure.lastError || 'Sem detalhes da falha'}>{failure.lastError || 'Sem detalhes da falha'}</p></li>)}</ul>}
      </section>
    </Modal>
  );
};
