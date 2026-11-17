import React, { useMemo, useState } from 'react';
import { Info, Plus, Search, Trash2 } from 'lucide-react';
import { EmailCampaign } from '../types';
import { useEmailSuppressions } from '../../../hooks/useEmailSuppressions';
import { useToast } from '../../../context/ToastContext';
import { ConfirmationModal } from '../../ConfirmationModal';
import { AddSuppressionModal } from './AddSuppressionModal';
import { Badge, Button, EmptyState, IconButton, Notice, SearchField, SkeletonList } from '../../ui';

interface EmailSuppressionsTabProps {
  data: ReturnType<typeof useEmailSuppressions>;
  campaigns: EmailCampaign[];
}

const reasonLabels = {
  UNSUBSCRIBE: 'Descadastro',
  BOUNCE: 'E-mail inválido',
  COMPLAINT: 'Marcado como spam',
  MANUAL: 'Adicionado manualmente',
};

const dateLabel = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'America/Sao_Paulo' }).format(date);
};

export const EmailSuppressionsTab: React.FC<EmailSuppressionsTabProps> = ({ data, campaigns }) => {
  const { addToast } = useToast();
  const [search, setSearch] = useState('');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [pendingSuppression, setPendingSuppression] = useState<{ id: string; email: string } | null>(null);
  const filteredSuppressions = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-BR');
    return data.suppressions.filter(suppression => !term || suppression.email.toLocaleLowerCase('pt-BR').includes(term));
  }, [data.suppressions, search]);

  const handleAdd = async (input: { email: string; reason: import('../types').EmailSuppressionReason; notes: string }) => {
    const error = await data.addSuppression(input);
    if (error) {
      addToast('error', error);
      return error;
    }
    addToast('success', 'E-mail adicionado à lista de descadastro.');
    setAddModalOpen(false);
    return null;
  };

  const handleRemove = async () => {
    if (!pendingSuppression) return;
    const error = await data.removeSuppression(pendingSuppression.id);
    if (error) {
      addToast('error', error);
      return;
    }
    addToast('success', 'E-mail removido da lista de descadastro.');
    setPendingSuppression(null);
  };

  return (
    <>
      <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-start sm:p-7">
          <div><h2 className="text-lg font-black text-slate-800 dark:text-white">Lista de descadastro</h2><p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Consulte e gerencie os endereços que não devem receber campanhas.</p></div>
          <Button {...{ onClick: () => setAddModalOpen(true) }} size="lg" icon={Plus} className="shrink-0 self-start">Adicionar e-mail</Button>
        </div>

        <Notice tone="info" role="status" icon={Info} className="mx-5 mb-5 sm:mx-7 sm:mb-6"><p>Quem está nesta lista não recebe nenhuma campanha. Os descadastros feitos pelos próprios destinatários são adicionados aqui automaticamente.</p></Notice>

        <div className="flex flex-col gap-3 border-t border-gray-100 px-5 py-4 dark:border-slate-700 sm:flex-row sm:items-center sm:px-7">
          <SearchField className="flex-1" {...{ value: search, onChange: (event: React.ChangeEvent<HTMLInputElement>) => setSearch(event.target.value), placeholder: 'Buscar e-mail...' }} label="Buscar e-mails na lista de descadastro" />
          {search.trim() && <Button {...{ type: 'button', onClick: () => setSearch('') }} variant="ghost" size="lg" className="px-3">Limpar filtros</Button>}
        </div>

        {data.isLoading ? <SkeletonList label="Carregando lista de descadastro" className="px-5 pb-6 sm:px-7" />
          : data.isError ? <EmptyState role="alert" title="Não foi possível carregar a lista de descadastro." titleClassName="font-semibold text-red-600 dark:text-red-400"><Button {...{ onClick: () => { void data.refetch(); } }} size="sm" className="mt-4">Tentar novamente</Button></EmptyState>
            : data.suppressions.length === 0 ? <EmptyState variant="dashed" icon={Info} title="Nenhum e-mail na lista de descadastro" description="Os endereços descadastrados ou adicionados manualmente aparecerão aqui." />
              : filteredSuppressions.length === 0 ? <EmptyState icon={Search} title="Nenhum e-mail encontrado com a busca aplicada." />
                : <div className="overflow-x-auto"><table className="w-full min-w-[760px] border-collapse text-left"><thead className="bg-gray-50 text-[10px] font-black uppercase tracking-wider text-gray-400 dark:bg-slate-900/60 dark:text-gray-500"><tr><th className="px-5 py-4 sm:px-7">E-mail</th><th className="px-5 py-4">Motivo</th><th className="px-5 py-4">Origem</th><th className="px-5 py-4">Data</th><th className="px-5 py-4 text-right sm:px-7">Ações</th></tr></thead><tbody className="divide-y divide-gray-100 dark:divide-slate-700">{filteredSuppressions.map(suppression => {
                  const campaign = suppression.sourceCampaignId ? campaigns.find(item => item.id === suppression.sourceCampaignId) : null;
                  return <tr key={suppression.id} className="transition-colors hover:bg-gray-50/70 dark:hover:bg-slate-700/30"><td className="max-w-[340px] px-5 py-4 sm:px-7"><p className="break-all text-sm font-bold text-slate-800 dark:text-white">{suppression.email}</p>{suppression.notes && <p className="mt-1 whitespace-pre-wrap break-words text-xs text-gray-500 dark:text-gray-400">{suppression.notes}</p>}</td><td className="px-5 py-4"><Badge tone="neutral" size="sm">{reasonLabels[suppression.reason]}</Badge></td><td className="max-w-[220px] truncate px-5 py-4 text-sm text-gray-600 dark:text-gray-300" title={campaign?.templateName || '—'}>{campaign?.templateName || '—'}</td><td className="whitespace-nowrap px-5 py-4 text-xs font-semibold text-slate-600 dark:text-gray-300">{dateLabel(suppression.createdAt)}</td><td className="px-5 py-4 sm:px-7"><div className="flex justify-end"><IconButton icon={Trash2} tone="danger" label={`Remover ${suppression.email} da lista de descadastro`} {...{ onClick: () => setPendingSuppression({ id: suppression.id, email: suppression.email }), title: `Remover ${suppression.email} da lista` }} /></div></td></tr>;
                })}</tbody></table></div>}
        <div aria-live="polite" role="status" className="flex flex-col gap-1 border-t border-gray-100 px-5 py-4 text-xs text-gray-500 dark:border-slate-700 dark:text-gray-400 sm:px-7"><span>{data.isLoading || data.isError ? '—' : `${data.totalCount} ${data.totalCount === 1 ? 'e-mail' : 'e-mails'} na lista`}</span>{data.totalCount > data.suppressions.length && <span>Exibindo apenas os 1.000 descadastros mais recentes.</span>}</div>
      </section>
      {addModalOpen && <AddSuppressionModal onClose={() => setAddModalOpen(false)} onSubmit={handleAdd} />}
      <ConfirmationModal isOpen={!!pendingSuppression} onClose={() => setPendingSuppression(null)} onConfirm={() => { void handleRemove(); }} title="Remover e-mail da lista?" message={`Ao remover ${pendingSuppression?.email || 'este endereço'}, essa pessoa voltará a receber as próximas campanhas.`} confirmText="Remover" variant="danger" isLoading={data.isSaving} />
    </>
  );
};
