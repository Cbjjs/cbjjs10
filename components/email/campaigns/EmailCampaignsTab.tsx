import React, { useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, Eye, Mail, Pause, Play, RotateCcw, Search, Send, XCircle } from 'lucide-react';
import { EmailCampaign, EmailCampaignStatus } from '../types';
import { CampaignAction, CAMPAIGN_STATUS_FILTERS, availableCampaignActions, campaignProgress, describeCampaignStatus } from '../../../utils/emailAudience';
import { ConfirmationModal } from '../../ConfirmationModal';
import { CampaignDetailsModal } from './CampaignDetailsModal';
import { CampaignStatusBadge } from './CampaignStatusBadge';
import { Button, EmptyState, IconButton, Notice, ProgressBar, SearchField, Select, SkeletonList, StatTile } from '../../ui';

interface EmailCampaignsTabProps {
  campaigns: EmailCampaign[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onControl: (campaignId: string, action: CampaignAction) => void;
  controllingId: string | null;
  senderConfigured: boolean | null;
}

type StatusFilter = EmailCampaignStatus | 'ALL';
type PendingAction = { campaign: EmailCampaign; action: CampaignAction } | null;

const dateLabel = (value: string | null | undefined) => {
  if (!value) return { date: '—', time: '—' };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { date: '—', time: '—' };
  return {
    date: new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo' }).format(date),
    time: new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' }).format(date),
  };
};

const actionDetails: Record<CampaignAction, { label: string; Icon: typeof Pause; variant: 'muted' | 'info' | 'danger' }> = {
  pause: { label: 'Pausar', Icon: Pause, variant: 'muted' },
  resume: { label: 'Retomar', Icon: Play, variant: 'info' },
  cancel: { label: 'Cancelar', Icon: XCircle, variant: 'danger' },
  'retry-failed': { label: 'Reenviar falhas', Icon: RotateCcw, variant: 'info' },
};

const summaryCards: { status: EmailCampaignStatus; label: string; Icon: typeof Send }[] = [
  { status: 'SCHEDULED', label: 'Agendado', Icon: CalendarClock },
  { status: 'RUNNING', label: 'Em andamento', Icon: Send },
  { status: 'PAUSED', label: 'Pausado', Icon: Pause },
  { status: 'COMPLETED', label: 'Concluído', Icon: CheckCircle2 },
];

export const EmailCampaignsTab: React.FC<EmailCampaignsTabProps> = ({ campaigns, isLoading, isError, onRetry, onControl, controllingId, senderConfigured }) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const detailsCampaign = detailsId ? campaigns.find(campaign => campaign.id === detailsId) || null : null;
  const filteredCampaigns = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-BR');
    return campaigns.filter(campaign => (statusFilter === 'ALL' || campaign.status === statusFilter)
      && (!term || `${campaign.templateName} ${campaign.audienceSummary} ${campaign.subject}`.toLocaleLowerCase('pt-BR').includes(term)));
  }, [campaigns, search, statusFilter]);

  const requestAction = (campaign: EmailCampaign, action: CampaignAction) => {
    if (action === 'pause' || action === 'resume') onControl(campaign.id, action);
    else setPendingAction({ campaign, action });
  };

  const confirmAction = () => {
    if (!pendingAction) return;
    onControl(pendingAction.campaign.id, pendingAction.action);
    setPendingAction(null);
  };

  const pendingActionLabel = pendingAction ? actionDetails[pendingAction.action].label : '';
  const confirmation = pendingAction?.action === 'cancel'
    ? { title: 'Cancelar disparo?', message: `O disparo “${pendingAction.campaign.templateName}” será interrompido. A fila será encerrada e esta ação não pode ser desfeita.`, variant: 'danger' as const }
    : { title: 'Reenviar falhas?', message: `Os destinatários com falha do disparo “${pendingAction?.campaign.templateName || ''}” voltarão para a fila e serão enviados pelo motor de envio.`, variant: 'primary' as const };

  return (
    <>
      {senderConfigured === false && <Notice tone="warning" role="status">Nenhuma campanha será enviada enquanto o endereço do remetente estiver ausente. Configure-o em Administração › Gestão de Informações.</Notice>}
      <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <div className="p-5 sm:p-7"><h2 className="text-lg font-black text-slate-800 dark:text-white">Histórico de disparos</h2><p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Acompanhe o progresso e gerencie os disparos de e-mail.</p></div>

        <div aria-live="polite" className="grid grid-cols-2 gap-3 px-5 pb-5 sm:grid-cols-4 sm:px-7">
          {summaryCards.map(({ status, label, Icon }) => {
            const count = campaigns.filter(campaign => campaign.status === status).length;
            const active = statusFilter === status;
            return <div key={status}><StatTile label={label} value={count} icon={Icon} active={active} onClick={() => setStatusFilter(active ? 'ALL' : status)} /></div>;
          })}
        </div>

        <div className="flex flex-col gap-3 border-t border-gray-100 px-5 py-4 dark:border-slate-700 sm:flex-row sm:items-center sm:px-7">
          <SearchField className="flex-1" label="Buscar disparos" {...{ value: search, onChange: (event: React.ChangeEvent<HTMLInputElement>) => setSearch(event.target.value), placeholder: 'Buscar por template, público ou assunto...' }} />
          <Select aria-label="Filtrar por status" value={statusFilter} onChange={event => setStatusFilter(event.target.value as StatusFilter)}>{CAMPAIGN_STATUS_FILTERS.map(filter => <option key={filter.value} value={filter.value}>{filter.label}</option>)}</Select>
          {(statusFilter !== 'ALL' || search.trim()) && <Button {...{ type: 'button', onClick: () => { setStatusFilter('ALL'); setSearch(''); } }} variant="ghost" size="lg">Limpar filtros</Button>}
        </div>

        {isLoading ? <SkeletonList label="Carregando disparos" className="px-5 pb-6 sm:px-7" />
          : isError ? <EmptyState role="alert" variant="plain" title="Não foi possível carregar os disparos." titleClassName="font-semibold text-red-600 dark:text-red-400"><Button {...{ onClick: onRetry }} size="sm" className="mt-4">Tentar novamente</Button></EmptyState>
            : campaigns.length === 0 ? <EmptyState variant="dashed" icon={Send} title="Nenhum disparo registrado" description="Os disparos realizados aparecerão aqui." />
              : filteredCampaigns.length === 0 ? <EmptyState variant="plain" icon={Search} title="Nenhum disparo encontrado com os filtros aplicados." />
                : <div className="overflow-x-auto">
                  <table className="w-full min-w-[900px] border-collapse text-left">
                    <thead className="bg-gray-50 text-[10px] font-black uppercase tracking-wider text-gray-400 dark:bg-slate-900/60 dark:text-gray-500"><tr><th className="px-5 py-4 sm:px-7">Template / Público</th><th className="px-5 py-4">Data do envio</th><th className="px-5 py-4">Progresso</th><th className="px-5 py-4">Status</th><th className="px-5 py-4 text-right sm:px-7">Ações</th></tr></thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
                      {filteredCampaigns.map(campaign => {
                        const date = dateLabel(campaign.scheduledAt);
                        const progress = campaignProgress(campaign);
                        const actions = availableCampaignActions(campaign.status, campaign.failedCount).filter(action => action !== 'retry-failed');
                        return <tr key={campaign.id} className="transition-colors hover:bg-gray-50/70 dark:hover:bg-slate-700/30">
                          <td className="max-w-[360px] px-5 py-5 sm:px-7"><div className="flex items-start gap-3"><span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-cbjjs-blue dark:bg-slate-700 dark:text-blue-300"><Mail size={17} /></span><div className="min-w-0"><p className="truncate text-sm font-bold text-slate-800 dark:text-white">{campaign.templateName}</p><p className="mt-1 line-clamp-2 text-xs text-gray-500 dark:text-gray-400">{campaign.audienceSummary}</p></div></div></td>
                          <td className="whitespace-nowrap px-5 py-5 text-xs text-slate-600 dark:text-gray-300"><span className="font-semibold">{date.date} · {date.time}</span><span className="mt-1 block text-gray-400 dark:text-gray-500">Brasília</span></td>
                          <td className="min-w-[180px] px-5 py-5"><ProgressBar percent={progress.percent} tone={describeCampaignStatus(campaign.status).variant} label={progress.label} /></td>
                          <td className="px-5 py-5"><CampaignStatusBadge status={campaign.status} /></td>
                          <td className="px-5 py-5 sm:px-7">
                            <div className="flex justify-end gap-1">
                              <IconButton icon={Eye} tone="primary" label={`Ver detalhes de ${campaign.templateName}`} {...{ onClick: () => setDetailsId(campaign.id) }} />
                              {actions.map(action => {
                                const { label, Icon, variant } = actionDetails[action];
                                const busy = controllingId === campaign.id;
                                const title = `${label} ${campaign.templateName}`;
                                return <span key={action} className="contents"><Button {...{ type: 'button', onClick: () => requestAction(campaign, action), title }} variant={variant} size="xs" icon={Icon} isLoading={busy} disabled={busy} aria-label={title}>{label}</Button></span>;
                              })}
                            </div>
                          </td>
                        </tr>;
                      })}
                    </tbody>
                  </table>
                </div>}
        <div aria-live="polite" role="status" className="flex items-center justify-between border-t border-gray-100 px-5 py-4 text-xs text-gray-500 dark:border-slate-700 dark:text-gray-400 sm:px-7"><span>{isLoading || isError ? '—' : `${filteredCampaigns.length} ${filteredCampaigns.length === 1 ? 'disparo' : 'disparos'} encontrados`}</span><span>{statusFilter !== 'ALL' || search.trim() ? `de ${campaigns.length} no total` : 'Todos os disparos'}</span></div>
      </section>
      {detailsCampaign && <CampaignDetailsModal campaign={detailsCampaign} onClose={() => setDetailsId(null)} onRequestAction={requestAction} controllingId={controllingId} />}
      <ConfirmationModal isOpen={!!pendingAction} onClose={() => setPendingAction(null)} onConfirm={confirmAction} title={confirmation.title} message={confirmation.message} confirmText={pendingActionLabel} variant={confirmation.variant} isLoading={!!pendingAction && controllingId === pendingAction.campaign.id} />
    </>
  );
};
