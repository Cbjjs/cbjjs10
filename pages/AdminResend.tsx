import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import { Button, Tabs } from '../components/ui';
import { useSupabaseQuery } from '../hooks/useSupabaseQuery';
import { useEmailTemplates } from '../hooks/useEmailTemplates';
import { useEmailCampaigns } from '../hooks/useEmailCampaigns';
import { useToast } from '../context/ToastContext';
import { supabase } from '../lib/supabase';
import { EmailTemplate } from '../components/email/types';
import { CampaignAction } from '../utils/emailAudience';
import { useEmailSettings } from '../hooks/useEmailSettings';
import { EmailTemplatesTab } from '../components/email/templates/EmailTemplatesTab';
import { EmailCampaignsTab } from '../components/email/campaigns/EmailCampaignsTab';
import { EmailSuppressionsTab } from '../components/email/suppressions/EmailSuppressionsTab';
import { useEmailSuppressions } from '../hooks/useEmailSuppressions';
import { TemplateEditorView } from '../components/email/templates/TemplateEditorView';
import { SendCampaignModal } from '../components/email/campaigns/SendCampaignModal';

type ActiveTab = 'templates' | 'campaigns' | 'suppressions';

export const AdminResend: React.FC = () => {
  const { addToast } = useToast();
  const { templates, isLoading, isError, refetch, saveTemplate, deleteTemplate, duplicateTemplate, isSaving } = useEmailTemplates();
  const campaigns = useEmailCampaigns();
  const suppressions = useEmailSuppressions();
  const emailSettings = useEmailSettings();
  const [activeTab, setActiveTab] = useState<ActiveTab>('templates');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplate | null>(null);
  const [sendModalOpen, setSendModalOpen] = useState(false);
  const [initialSendTemplateId, setInitialSendTemplateId] = useState<string | null>(null);
  const campaignsQuery = useSupabaseQuery<number>(['email-campaign-count'], async signal => {
    const response = await supabase.from('email_campaigns').select('id', { count: 'exact', head: true }).abortSignal(signal);
    return { data: response.count || 0, error: response.error, count: response.count };
  });
  const campaignCount = campaignsQuery.isLoading ? '…' : campaignsQuery.isError ? '—' : campaignsQuery.data?.data ?? 0;

  const openEditor = (template: EmailTemplate | null) => {
    setEditingTemplate(template);
    setEditorOpen(true);
  };
  const closeEditor = () => {
    setEditorOpen(false);
    setEditingTemplate(null);
  };
  const openSendModal = (template?: EmailTemplate) => {
    setInitialSendTemplateId(template?.id || null);
    setSendModalOpen(true);
  };
  const handleCampaignCreated = () => {
    setSendModalOpen(false);
    setInitialSendTemplateId(null);
    setActiveTab('campaigns');
    void campaigns.refetch();
    void campaignsQuery.refetch();
  };

  const handleDuplicate = async (template: EmailTemplate) => {
    const result = await duplicateTemplate(template);
    if (result.error) addToast('error', result.error);
    else addToast('success', 'Template duplicado com sucesso.');
  };

  const handleDelete = async (template: EmailTemplate) => {
    const result = await deleteTemplate(template.id);
    if (result.error) addToast('error', result.error);
    else addToast('success', 'Template excluído com sucesso.');
  };

  const handleControl = async (campaignId: string, action: CampaignAction) => {
    const result = await campaigns.controlCampaign(campaignId, action);
    if (result.error) {
      addToast('error', result.error);
      return;
    }
    const successMessages: Record<CampaignAction, string> = {
      pause: 'Disparo pausado.',
      resume: 'Disparo retomado.',
      cancel: 'Disparo cancelado.',
      'retry-failed': 'Falhas reenviadas para a fila.',
    };
    addToast('success', successMessages[action]);
  };

  if (editorOpen) {
    return <TemplateEditorView key={editingTemplate?.id || 'new'} template={editingTemplate} isSaving={isSaving} onSave={saveTemplate} onBack={closeEditor} />;
  }

  return (
    <div className="space-y-6 pb-8">
      <div className="text-xs font-medium text-gray-400 dark:text-gray-500">Administração <span className="mx-2">›</span><span className="text-gray-600 dark:text-gray-300">Disparo de E-mails</span></div>
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="mb-1 text-[10px] font-black uppercase tracking-[0.18em] text-cbjjs-blue dark:text-blue-300">Comunicação</p>
          <h1 className="text-2xl font-black tracking-tight text-slate-800 dark:text-white sm:text-3xl">Disparo de E-mails</h1>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">Crie mensagens e mantenha sua comunidade conectada.</p>
        </div>
        {activeTab !== 'suppressions' && <Button {...{ onClick: () => activeTab === 'templates' ? openEditor(null) : openSendModal() }} size="lg" icon={Plus} className="shrink-0 self-start sm:self-auto">{activeTab === 'templates' ? 'Novo template' : 'Novo disparo'}</Button>}
      </header>

      <Tabs items={[{ id: 'templates', label: 'Templates', count: templates.length }, { id: 'campaigns', label: 'Disparos', count: campaignCount }, { id: 'suppressions', label: 'Descadastros', count: suppressions.totalCount }]} active={activeTab} onChange={id => setActiveTab(id as ActiveTab)} ariaLabel="Seções do módulo de e-mail" />

      {activeTab === 'templates' ? <EmailTemplatesTab
        templates={templates}
        isLoading={isLoading}
        isError={isError}
        onRetry={() => { void refetch(); }}
        onEdit={openEditor}
        onSend={openSendModal}
        onDuplicate={template => void handleDuplicate(template)}
        onDelete={template => void handleDelete(template)}
        isSaving={isSaving}
      /> : activeTab === 'campaigns' ? <EmailCampaignsTab
        campaigns={campaigns.campaigns}
        isLoading={campaigns.isLoading}
        isError={campaigns.isError}
        onRetry={() => { void campaigns.refetch(); }}
        onControl={(campaignId, action) => { void handleControl(campaignId, action); }}
        controllingId={campaigns.controllingId}
        senderConfigured={emailSettings.isLoading ? null : emailSettings.isSenderConfigured}
      /> : <EmailSuppressionsTab data={suppressions} campaigns={campaigns.campaigns} />}
      {sendModalOpen && <SendCampaignModal templates={templates} initialTemplateId={initialSendTemplateId} onClose={() => { setSendModalOpen(false); setInitialSendTemplateId(null); }} onCreated={handleCampaignCreated} />}
    </div>
  );
};
