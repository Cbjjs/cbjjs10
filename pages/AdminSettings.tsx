import React, { useState, useEffect } from 'react';
import { Save, RefreshCw, Loader2, Settings, CreditCard, Layout, Eye, EyeOff, Award, RotateCcw, Mail } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useToast } from '../context/ToastContext';
import { AdminListSkeleton, AdminErrorState } from '../components/AdminShared';
import { useSupabaseQuery } from '../hooks/useSupabaseQuery';
import { DEFAULT_BELT_MAPPINGS } from '../utils/beltFormatter';

interface Setting {
    key: string;
    value: string;
    label?: string;
}

export const AdminSettings: React.FC = () => {
  const { addToast } = useToast();
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [beltMappings, setBeltMappings] = useState<Record<string, string>>(DEFAULT_BELT_MAPPINGS);
  const [isSavingBelts, setIsSavingBelts] = useState(false);
  const [emailSettings, setEmailSettings] = useState({
    fromName: '', fromEmail: '', replyTo: '', batchSize: '200', dailyLimit: '90', ratePerSecond: '8', unsubscribeFooter: '',
  });
  const [isSavingEmailSettings, setIsSavingEmailSettings] = useState(false);

  const { data: settingsData, isLoading: loadingSettings, isError: errorState, refetch } = useSupabaseQuery<Setting[]>(
    ['admin-settings'],
    async (signal) => {
        const { data, error } = await supabase
          .from('system_settings')
          .select('*')
          .order('key')
          .abortSignal(signal);
        
        if (error) return { data: null, error };
        return { data: data as Setting[], error: null };
    }
  );

  const settings = settingsData?.data || [];

  useEffect(() => {
    const rawMapping = settings.find(s => s.key === 'belt_display_mappings')?.value;
    if (rawMapping) {
      try {
        const parsed = typeof rawMapping === 'string' ? JSON.parse(rawMapping) : rawMapping;
        setBeltMappings({ ...DEFAULT_BELT_MAPPINGS, ...parsed });
      } catch (err) {
        console.warn('Erro ao carregar mapeamento de faixas:', err);
      }
    }
  }, [settings]);

  // Compara apenas os valores de e-mail vindos do servidor: assim um refetch em segundo plano
  // não apaga o que o administrador está digitando.
  const emailSettingsSignature = settings
    .filter(setting => setting.key.startsWith('email_'))
    .map(setting => `${setting.key}=${setting.value}`)
    .sort()
    .join('|');

  useEffect(() => {
    const value = (key: string, fallback = '') => settings.find(setting => setting.key === key)?.value ?? fallback;
    setEmailSettings({
      fromName: value('email_from_name'),
      fromEmail: value('email_from_email'),
      replyTo: value('email_reply_to'),
      batchSize: value('email_batch_size', '200'),
      dailyLimit: value('email_daily_limit', '90'),
      ratePerSecond: value('email_rate_per_second', '8'),
      unsubscribeFooter: value('email_unsubscribe_footer'),
    });
  }, [emailSettingsSignature]);

  const handleUpdateSetting = async (key: string, newValue: string) => {
      setSavingKey(key);
      try {
          const { error } = await supabase
            .from('system_settings')
            .upsert({ key, value: newValue, updated_at: new Date().toISOString() });

          if (error) throw error;

          addToast('success', "Configuração atualizada!");
          refetch();
      } catch (err: any) { 
          addToast('error', "Falha ao salvar dado."); 
      } finally {
          setSavingKey(null);
      }
  };

  const handleSaveBeltMappings = async () => {
    setIsSavingBelts(true);
    try {
      const jsonValue = JSON.stringify(beltMappings);
      const { error } = await supabase
        .from('system_settings')
        .upsert({
          key: 'belt_display_mappings',
          value: jsonValue,
          label: 'Mapeamento de Faixas na Carteirinha',
          updated_at: new Date().toISOString()
        });

      if (error) throw error;

      addToast('success', "Mapeamento das faixas salvo com sucesso!");
      refetch();
    } catch (err: any) {
      addToast('error', err.message || "Erro ao salvar mapeamento de faixas.");
    } finally {
      setIsSavingBelts(false);
    }
  };

  const handleSaveEmailSettings = async () => {
    setIsSavingEmailSettings(true);
    const positiveInteger = (value: string, fallback: number) => {
      const parsed = Number(value);
      return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
    };
    const values = [
      ['email_from_name', emailSettings.fromName],
      ['email_from_email', emailSettings.fromEmail.trim()],
      ['email_reply_to', emailSettings.replyTo.trim()],
      ['email_batch_size', String(positiveInteger(emailSettings.batchSize, 200))],
      ['email_daily_limit', String(positiveInteger(emailSettings.dailyLimit, 90))],
      ['email_rate_per_second', String(positiveInteger(emailSettings.ratePerSecond, 8))],
      ['email_unsubscribe_footer', emailSettings.unsubscribeFooter],
    ];
    try {
      const { error } = await supabase.from('system_settings').upsert(values.map(([key, value]) => ({ key, value, updated_at: new Date().toISOString() })));
      if (error) throw error;
      addToast('success', 'Configurações de disparo salvas com sucesso!');
      void refetch();
    } catch (err) {
      addToast('error', err instanceof Error ? err.message : 'Erro ao salvar configurações de disparo.');
    } finally {
      setIsSavingEmailSettings(false);
    }
  };

  const handleResetBeltMappings = () => {
    setBeltMappings(DEFAULT_BELT_MAPPINGS);
    addToast('info', "Valores padrão restaurados. Clique em Salvar para persistir.");
  };

  const getSetting = (key: string, defaultValue: string = '') => {
      return settings.find(s => s.key === key)?.value || defaultValue;
  };

  const PlanCard = ({ id, label, priceKey, activeKey }: { id: string, label: string, priceKey: string, activeKey: string }) => {
      const price = getSetting(priceKey, '30.00');
      const isActive = getSetting(activeKey, 'true') === 'true';

      return (
        <div className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-gray-100 dark:border-gray-700 shadow-sm group hover:border-cbjjs-blue transition-all">
            <div className="flex justify-between items-start mb-6">
                <div>
                    <span className="text-[10px] font-black text-cbjjs-blue uppercase tracking-[0.2em] block mb-1">Configuração do Plano</span>
                    <h3 className="text-xl font-black dark:text-white uppercase">{label}</h3>
                </div>
                <button 
                    onClick={() => handleUpdateSetting(activeKey, isActive ? 'false' : 'true')}
                    disabled={savingKey === activeKey}
                    className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all ${isActive ? 'bg-green-50 text-green-600 border border-green-100' : 'bg-red-50 text-red-600 border border-red-100'}`}
                >
                    {savingKey === activeKey ? <Loader2 className="animate-spin" size={14}/> : isActive ? <Eye size={14}/> : <EyeOff size={14}/>}
                    {isActive ? 'Ativo' : 'Oculto'}
                </button>
            </div>

            <div className="flex flex-col md:flex-row gap-4">
                <div className="flex-1 relative">
                    <span className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-400 font-bold">R$</span>
                    <input 
                        id={`price-${id}`}
                        defaultValue={price}
                        className="w-full pl-12 pr-5 py-4 bg-gray-50 dark:bg-slate-900 border-2 border-transparent focus:border-cbjjs-blue rounded-2xl outline-none text-sm font-bold transition-all dark:text-white"
                        placeholder="0.00"
                    />
                </div>
                <button 
                    onClick={() => {
                        const el = document.getElementById(`price-${id}`) as HTMLInputElement;
                        handleUpdateSetting(priceKey, el.value.replace(',', '.'));
                    }}
                    disabled={savingKey === priceKey}
                    className="px-8 py-4 bg-cbjjs-blue text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-blue-500/20 active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                    {savingKey === priceKey ? <Loader2 className="animate-spin" size={18}/> : <Save size={18}/>}
                    Salvar Preço
                </button>
            </div>
        </div>
      );
  };

  return (
      <div className="space-y-12 animate-fadeIn pb-20">
           <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-3xl font-black dark:text-white tracking-tight">Gestão de Informações</h2>
                    <p className="text-sm text-gray-500 font-medium">Controle de valores, planos, faixas e textos institucionais.</p>
                </div>
                <button onClick={() => refetch()} className="p-3 bg-white dark:bg-slate-800 border dark:border-slate-700 rounded-xl hover:bg-gray-50 transition-all text-cbjjs-blue">
                    <RefreshCw size={20} className={loadingSettings ? 'animate-spin' : ''} />
                </button>
           </div>

           {loadingSettings ? <AdminListSkeleton /> : errorState ? <AdminErrorState onRetry={() => refetch()} /> : (
               <div className="space-y-12">
                   {/* SEÇÃO MAPEAMENTO DE FAIXAS */}
                   <section className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-gray-100 dark:border-gray-700 shadow-sm">
                       <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8 border-b border-gray-100 dark:border-gray-700 pb-6">
                           <div>
                               <div className="flex items-center gap-3 mb-1">
                                   <Award className="text-cbjjs-gold" size={24} />
                                   <h3 className="text-xl font-black uppercase tracking-tight dark:text-white">Exibição de Faixas na Carteirinha</h3>
                               </div>
                               <p className="text-xs text-gray-500 font-medium">
                                   Configure como cada graduação ou grau selecionado no cadastro do atleta será impresso e exibido na carteirinha.
                               </p>
                           </div>
                           <div className="flex items-center gap-3">
                               <button
                                   onClick={handleResetBeltMappings}
                                   type="button"
                                   className="px-5 py-3 rounded-2xl border border-gray-200 dark:border-slate-700 text-xs font-bold text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-slate-700 transition-all flex items-center gap-2"
                               >
                                   <RotateCcw size={14} /> Restaurar Padrão
                               </button>
                               <button
                                   onClick={handleSaveBeltMappings}
                                   disabled={isSavingBelts}
                                   type="button"
                                   className="px-6 py-3 bg-cbjjs-blue text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-blue-500/20 active:scale-95 transition-all flex items-center gap-2"
                               >
                                   {isSavingBelts ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
                                   Salvar Mapeamentos
                               </button>
                           </div>
                       </div>

                       <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                           {Object.keys(DEFAULT_BELT_MAPPINGS).map((beltKey) => (
                               <div key={beltKey} className="p-4 bg-gray-50 dark:bg-slate-900 rounded-2xl border border-gray-100 dark:border-slate-800 space-y-2">
                                   <div className="flex items-center justify-between">
                                       <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Faixa no Cadastro</span>
                                       <span className="text-[11px] font-black text-cbjjs-blue dark:text-blue-400">{beltKey}</span>
                                   </div>
                                   <div>
                                       <label className="text-[9px] font-bold text-gray-400 uppercase block mb-1">Texto na Carteirinha</label>
                                       <input
                                           type="text"
                                           value={beltMappings[beltKey] ?? ''}
                                           onChange={(e) => setBeltMappings(prev => ({ ...prev, [beltKey]: e.target.value }))}
                                           className="w-full px-3.5 py-2.5 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-xl text-xs font-bold text-gray-800 dark:text-white outline-none focus:ring-2 focus:ring-cbjjs-blue transition-all"
                                           placeholder="Ex: Branca, Preta..."
                                       />
                                   </div>
                               </div>
                           ))}
                       </div>
                   </section>

                   <section>
                       <div className="flex items-center gap-3 mb-6">
                           <CreditCard className="text-cbjjs-blue" size={24} />
                           <h3 className="text-lg font-black uppercase tracking-widest dark:text-white">Planos de Afiliação</h3>
                       </div>
                       <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                           <PlanCard id="digital" label="Versão Digital" priceKey="plan_digital_price" activeKey="plan_digital_active" />
                           <PlanCard id="printed" label="Versão Impressa" priceKey="plan_printed_price" activeKey="plan_printed_active" />
                           <PlanCard id="certificate" label="Certificado Academia" priceKey="academy_certificate_price" activeKey="academy_certificate_active" />
                       </div>
                   </section>

                   <section className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-gray-100 dark:border-gray-700 shadow-sm">
                       <div className="flex flex-col gap-4 border-b border-gray-100 pb-6 dark:border-gray-700 sm:flex-row sm:items-center sm:justify-between">
                           <div>
                               <div className="mb-1 flex items-center gap-3"><Mail className="text-cbjjs-blue" size={24} /><h3 className="text-xl font-black uppercase tracking-tight dark:text-white">Disparo de E-mails</h3></div>
                               <p className="text-xs font-medium text-gray-500">Configure o remetente e os limites usados pelo motor de envio.</p>
                           </div>
                           <button type="button" onClick={() => void handleSaveEmailSettings()} disabled={isSavingEmailSettings} className="inline-flex items-center justify-center gap-2 rounded-2xl bg-cbjjs-blue px-6 py-3 text-xs font-black uppercase tracking-widest text-white shadow-lg shadow-blue-500/20 transition-all hover:bg-blue-800 disabled:opacity-50">
                               {isSavingEmailSettings ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />} Salvar
                           </button>
                       </div>
                       {!emailSettings.fromEmail.trim() && <p role="status" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">Nenhuma campanha será enviada até que o endereço do remetente seja preenchido.</p>}
                       <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                           <label className="space-y-2"><span className="block text-xs font-bold text-gray-700 dark:text-gray-300">Nome do remetente</span><input type="text" value={emailSettings.fromName} onChange={event => setEmailSettings(prev => ({ ...prev, fromName: event.target.value }))} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-slate-800 outline-none focus:border-cbjjs-blue focus:ring-2 focus:ring-cbjjs-blue/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white" /></label>
                           <label className="space-y-2"><span className="block text-xs font-bold text-gray-700 dark:text-gray-300">Endereço do remetente</span><input type="email" value={emailSettings.fromEmail} onChange={event => setEmailSettings(prev => ({ ...prev, fromEmail: event.target.value }))} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-slate-800 outline-none focus:border-cbjjs-blue focus:ring-2 focus:ring-cbjjs-blue/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white" /><span className="block text-[11px] text-gray-500 dark:text-gray-400">O domínio do endereço precisa estar verificado no Resend.</span></label>
                           <label className="space-y-2"><span className="block text-xs font-bold text-gray-700 dark:text-gray-300">Endereço para resposta</span><input type="email" value={emailSettings.replyTo} onChange={event => setEmailSettings(prev => ({ ...prev, replyTo: event.target.value }))} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-slate-800 outline-none focus:border-cbjjs-blue focus:ring-2 focus:ring-cbjjs-blue/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white" /></label>
                           <label className="space-y-2"><span className="block text-xs font-bold text-gray-700 dark:text-gray-300">Tamanho do lote</span><input type="number" min={1} value={emailSettings.batchSize} onChange={event => setEmailSettings(prev => ({ ...prev, batchSize: event.target.value }))} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-slate-800 outline-none focus:border-cbjjs-blue focus:ring-2 focus:ring-cbjjs-blue/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white" /><span className="block text-[11px] text-gray-500 dark:text-gray-400">Quantidade de e-mails enviados por execução do motor.</span></label>
                           <label className="space-y-2"><span className="block text-xs font-bold text-gray-700 dark:text-gray-300">Limite diário</span><input type="number" min={1} value={emailSettings.dailyLimit} onChange={event => setEmailSettings(prev => ({ ...prev, dailyLimit: event.target.value }))} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-slate-800 outline-none focus:border-cbjjs-blue focus:ring-2 focus:ring-cbjjs-blue/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white" /><span className="block text-[11px] text-gray-500 dark:text-gray-400">Total de e-mails enviados por dia.</span></label>
                           <label className="space-y-2"><span className="block text-xs font-bold text-gray-700 dark:text-gray-300">Taxa de envio</span><input type="number" min={1} value={emailSettings.ratePerSecond} onChange={event => setEmailSettings(prev => ({ ...prev, ratePerSecond: event.target.value }))} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-slate-800 outline-none focus:border-cbjjs-blue focus:ring-2 focus:ring-cbjjs-blue/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white" /><span className="block text-[11px] text-gray-500 dark:text-gray-400">Quantidade máxima de e-mails por segundo.</span></label>
                           <label className="space-y-2 md:col-span-2"><span className="block text-xs font-bold text-gray-700 dark:text-gray-300">Rodapé de descadastro</span><textarea rows={4} value={emailSettings.unsubscribeFooter} onChange={event => setEmailSettings(prev => ({ ...prev, unsubscribeFooter: event.target.value }))} className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-slate-800 outline-none focus:border-cbjjs-blue focus:ring-2 focus:ring-cbjjs-blue/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white" /></label>
                       </div>
                   </section>

                   <section>
                        <div className="flex items-center gap-3 mb-6">
                           <Layout className="text-cbjjs-blue" size={24} />
                           <h3 className="text-lg font-black uppercase tracking-widest dark:text-white">Conteúdo do Site</h3>
                        </div>
                        <div className="grid grid-cols-1 gap-6">
                            {settings.filter(s => !s.key.includes('plan_') && !s.key.startsWith('email_') && s.key !== 'belt_display_mappings' && s.key !== 'registration_fee' && s.key !== 'resend_api_key').map(s => (
                                <div key={s.key} className="bg-white dark:bg-slate-800 p-8 rounded-[2.5rem] border border-gray-100 dark:border-gray-700 shadow-sm group hover:border-cbjjs-blue transition-all">
                                    <label className="text-[10px] font-black text-cbjjs-blue uppercase tracking-widest block mb-4 flex items-center gap-2">
                                        <div className="w-1.5 h-1.5 bg-cbjjs-blue rounded-full"></div>
                                        {s.key.replace(/_/g, ' ')}
                                    </label>
                                    <div className="flex flex-col md:flex-row gap-4">
                                        <textarea 
                                            id={`setting-${s.key}`}
                                            defaultValue={s.value} 
                                            className="flex-1 p-5 bg-gray-50 dark:bg-slate-900 border-2 border-transparent focus:border-cbjjs-blue rounded-3xl outline-none text-sm font-bold transition-all dark:text-white shadow-inner" 
                                            rows={s.key.includes('text') || s.key.includes('banner') ? 4 : 1}
                                        />
                                        <div className="flex items-end">
                                            <button 
                                                onClick={() => {
                                                    const el = document.getElementById(`setting-${s.key}`) as HTMLTextAreaElement;
                                                    handleUpdateSetting(s.key, el.value);
                                                }}
                                                disabled={savingKey === s.key}
                                                className="px-8 py-4 bg-cbjjs-blue text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-blue-500/20 active:scale-95 transition-all flex items-center justify-center gap-2"
                                            >
                                                {savingKey === s.key ? <Loader2 className="animate-spin" size={18}/> : <Save size={18}/>}
                                                Salvar
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                   </section>
               </div>
           )}
      </div>
  );
};
