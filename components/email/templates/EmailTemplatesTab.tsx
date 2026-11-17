import React, { useMemo, useState } from 'react';
import { Copy, Mail, Pencil, Search, Send, Trash2 } from 'lucide-react';
import { EmailTemplate } from '../types';
import { ConfirmationModal } from '../../ConfirmationModal';
import { Badge, Button, EmptyState, IconButton, SearchField, SkeletonList } from '../../ui';

interface EmailTemplatesTabProps {
  templates: EmailTemplate[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onEdit: (template: EmailTemplate) => void;
  onSend: (template: EmailTemplate) => void;
  onDuplicate: (template: EmailTemplate) => void;
  onDelete: (template: EmailTemplate) => void;
  isSaving: boolean;
}

const dateLabel = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('pt-BR');
};

export const EmailTemplatesTab: React.FC<EmailTemplatesTabProps> = ({
  templates, isLoading, isError, onRetry, onEdit, onSend, onDuplicate, onDelete, isSaving,
}) => {
  const [search, setSearch] = useState('');
  const [pendingDelete, setPendingDelete] = useState<EmailTemplate | null>(null);
  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-BR');
    return term ? templates.filter(template => `${template.name} ${template.subject}`.toLocaleLowerCase('pt-BR').includes(term)) : templates;
  }, [templates, search]);

  return (
    <>
      <section className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
        <div className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center sm:p-7">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-lg font-black text-slate-800 dark:text-white">Seus templates</h2>
              <span className="rounded-lg border border-gray-200 bg-gray-50 px-2.5 py-1 text-xs font-bold text-gray-500 dark:border-slate-700 dark:bg-slate-900 dark:text-gray-300">{templates.length}</span>
            </div>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Modelos prontos para a sua próxima comunicação.</p>
          </div>
          <div className="w-full sm:max-w-sm"><SearchField {...{ value: search, onChange: (event: React.ChangeEvent<HTMLInputElement>) => setSearch(event.target.value), placeholder: 'Buscar por nome ou assunto...' }} label="Buscar templates" /></div>
        </div>

        {isLoading ? (
          <SkeletonList label="Carregando templates" className="p-6" />
        ) : isError ? (
          <EmptyState role="alert" title="Não foi possível carregar os templates." titleClassName="font-bold text-red-600 dark:text-red-400"><Button {...{ onClick: onRetry }} size="sm" className="mt-4">Tentar novamente</Button></EmptyState>
        ) : templates.length === 0 ? (
          <EmptyState variant="bubble" icon={Mail} title="Nenhum template criado" description="Crie seu primeiro template para preparar mensagens para a comunidade." />
        ) : filtered.length === 0 ? (
          <EmptyState icon={Search} title="Nenhum resultado encontrado" description="Tente outro termo de busca." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <thead className="bg-gray-50 text-[10px] font-black uppercase tracking-wider text-gray-400 dark:bg-slate-900/60 dark:text-gray-500">
                <tr><th className="px-5 py-4 sm:px-7">Template</th><th className="px-5 py-4">Última edição</th><th className="px-5 py-4">Disponibilidade</th><th className="px-5 py-4 text-right sm:px-7">Ações</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-slate-700">
                {filtered.map(template => (
                  <tr key={template.id} className="transition-colors hover:bg-gray-50/70 dark:hover:bg-slate-700/30">
                    <td className="px-5 py-5 sm:px-7">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-cbjjs-blue dark:border-slate-600 dark:bg-slate-700 dark:text-blue-300"><Mail size={18} /></div>
                        <div className="min-w-0"><p className="truncate text-sm font-bold text-slate-800 dark:text-white">{template.name}</p><p className="mt-1 max-w-[400px] truncate text-xs text-gray-500 dark:text-gray-400">{template.subject}</p></div>
                      </div>
                    </td>
                    <td className="px-5 py-5 text-xs text-slate-600 dark:text-gray-300"><span className="font-semibold">{dateLabel(template.updatedAt)}</span><span className="mt-1 block text-gray-400 dark:text-gray-500">por Administrador</span></td>
                    <td className="px-5 py-5"><Badge tone="success"><span className="h-1.5 w-1.5 rounded-full bg-green-500" />Pronto para usar</Badge></td>
                    <td className="px-5 py-5 sm:px-7">
                      <div className="flex justify-end gap-1.5">
                        <Button {...{ type: 'button', onClick: () => onSend(template), title: 'Disparar' }} variant="ghost" size="sm" icon={Send} aria-label={`Disparar ${template.name}`} className="gap-1.5 px-2.5 py-2 text-xs">Disparar</Button>
                        <IconButton icon={Pencil} tone="primary" size="sm" {...{ onClick: () => onEdit(template), title: 'Editar' }} label={`Editar ${template.name}`} />
                        <IconButton icon={Copy} tone="primary" size="sm" {...{ onClick: () => onDuplicate(template), title: 'Duplicar' }} disabled={isSaving} label={`Duplicar ${template.name}`} />
                        <IconButton icon={Trash2} tone="danger" size="sm" {...{ onClick: () => setPendingDelete(template), title: 'Excluir' }} disabled={isSaving} label={`Excluir ${template.name}`} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between border-t border-gray-100 px-5 py-4 text-xs text-gray-500 dark:border-slate-700 dark:text-gray-400 sm:px-7">
          <span>{filtered.length} {filtered.length === 1 ? 'template' : 'templates'} encontrados</span>
          <span>{search ? `de ${templates.length} no total` : 'Todos os templates'}</span>
        </div>
      </section>
      <ConfirmationModal isOpen={!!pendingDelete} onClose={() => setPendingDelete(null)} onConfirm={() => {
        if (pendingDelete) onDelete(pendingDelete);
        setPendingDelete(null);
      }} title="Excluir template?" message={pendingDelete ? `O template “${pendingDelete.name}” será excluído permanentemente.` : ''} confirmText="Excluir template" variant="danger" isLoading={isSaving} />
    </>
  );
};
