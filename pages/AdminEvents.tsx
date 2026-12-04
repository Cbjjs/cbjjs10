import React, { useState } from 'react';
import { Plus, MapPin, Edit, Trash2, X, RefreshCw, Calendar, Link, Image as ImageIcon, Save, Loader2, Upload, Award, Copy } from 'lucide-react';
import { Event } from '../types';
import { supabase } from '../lib/supabase';
import { useToast } from '../context/ToastContext';
import { AdminListSkeleton, modalInputClass, modalLabelClass, AdminErrorState } from '../components/AdminShared';
import { IconButton, Badge, SeasonSelect } from '../components/ui';
import { useSupabaseQuery } from '../hooks/useSupabaseQuery';
import { availableSeasonYears, currentSeasonYear, eventsOfSeason, resolveSeasonYear, startOfToday, yearOfEvent } from '../utils/eventSeasons';

interface ExtendedEvent extends Event {
    startDate?: string;
}

const EVENT_CATEGORIES = ['Gi', 'NoGi', 'MMA'] as const;
type EventCategory = typeof EVENT_CATEGORIES[number];

const EVENT_MONTHS = ['JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'];

// Ano citado no nome do evento (ex: "COPA SOCIAL 2026"). É atualizado junto com a data,
// para o nome da nova edição não continuar apontando para a temporada anterior.
const SEASON_YEAR_IN_NAME = /(?:19|20)\d{2}/;

type EventFormMode = 'create' | 'edit' | 'duplicate';

const getSelectedCategories = (category?: string): EventCategory[] => {
    if (!category) return [];

    return EVENT_CATEGORIES.filter(option => {
        if (option === 'Gi') return /(^|[^A-Za-z])Gi([^A-Za-z]|$)/i.test(category);
        return category.toLowerCase().includes(option.toLowerCase());
    });
};

const formatCategories = (categories: EventCategory[]): string => {
    const selectedCategories = EVENT_CATEGORIES.filter(category => categories.includes(category));

    if (selectedCategories.length === 1) return selectedCategories[0];
    if (selectedCategories.length === 2) return selectedCategories.join(' & ');
    if (selectedCategories.length === 3) return 'Gi, NoGi & MMA';
    return '';
};

export const AdminEvents: React.FC = () => {
  const { addToast } = useToast();
  const [editingEvent, setEditingEvent] = useState<Partial<ExtendedEvent> | null>(null);
  const [formMode, setFormMode] = useState<EventFormMode>('create');
  // null = temporada atual. O gestor escolhe no menu para ver só os eventos daquele ano.
  const [selectedSeason, setSelectedSeason] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const { data: eventsData, isLoading: loadingEvents, isError: errorState, refetch } = useSupabaseQuery<ExtendedEvent[]>(
    ['admin-events'],
    async (signal) => {
        const { data, error } = await supabase
          .from('events')
          .select('*')
          .order('start_date', { ascending: true }) // Ordenação cronológica
          .abortSignal(signal);
        
        if (error) return { data: null, error };
        
        const mappedEvents = data?.map((e: any) => ({
            id: e.id, 
            name: e.name, 
            date: e.date_display, 
            month: e.month_display,
            location: e.location, 
            imageUrl: e.image_url, 
            registrationLink: e.registration_link,
            startDate: e.start_date,
            category: e.category
        })) || [];

        return { data: mappedEvents, error: null };
    }
  );

  const eventsList = eventsData?.data || [];

  const today = startOfToday();
  const currentSeason = currentSeasonYear(eventsList, today);
  const seasons = availableSeasonYears(eventsList, today);
  const seasonYear = resolveSeasonYear(selectedSeason, seasons, currentSeason);
  const seasonEvents = eventsOfSeason(eventsList, seasonYear, currentSeason);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      setIsUploading(true);
      try {
          const fileExt = file.name.split('.').pop();
          const fileName = `banner_${Date.now()}.${fileExt}`;
          const filePath = `banners/${fileName}`;

          const { error: uploadError } = await supabase.storage
              .from('event-banners')
              .upload(filePath, file);

          if (uploadError) throw uploadError;

          const { data: { publicUrl } } = supabase.storage
              .from('event-banners')
              .getPublicUrl(filePath);

          setEditingEvent(prev => ({ ...prev!, imageUrl: publicUrl }));
          addToast('success', "Imagem enviada com sucesso!");
      } catch (err: any) {
          addToast('error', "Erro no upload: Certifique-se que o bucket 'event-banners' existe e é público.");
      } finally {
          setIsUploading(false);
      }
  };

  // Alterar a data do evento preenche o dia e o mês exibidos no card do atleta e atualiza
  // o ano citado no nome (ex: "COPA SOCIAL 2026" -> "COPA SOCIAL 2027"). Os campos de dia
  // e mês continuam editáveis para eventos com mais de um dia (ex: "24 e 25").
  const handleStartDateChange = (value: string) => {
      const [year, month, day] = value.split('-');
      setEditingEvent(prev => {
          if (!prev) return prev;
          return {
              ...prev,
              startDate: value,
              date: day || prev.date,
              month: month ? EVENT_MONTHS[Number(month) - 1] : prev.month,
              name: year && prev.name ? prev.name.replace(SEASON_YEAR_IN_NAME, year) : prev.name
          };
      });
  };

  const openCreateForm = () => {
      setFormMode('create');
      setEditingEvent({ name: '', date: '', month: 'JANEIRO', category: 'Gi & NoGi', location: '', registrationLink: '', startDate: new Date().toISOString().split('T')[0] });
  };

  const openEditForm = (event: ExtendedEvent) => {
      setFormMode('edit');
      setEditingEvent(event);
  };

  // Duplicar cria um evento novo a partir de um antigo: o original continua no histórico
  // e a nova edição só precisa da nova data. O link de inscrição não vem junto, para o
  // atleta não cair no formulário da temporada anterior.
  const openDuplicateForm = (event: ExtendedEvent) => {
      setFormMode('duplicate');
      setEditingEvent({
          ...event,
          id: undefined,
          registrationLink: '',
          startDate: ''
      });
  };

  const closeForm = () => {
      setEditingEvent(null);
      setFormMode('create');
  };

  const handleSaveEvent = async () => {
      const selectedCategories = getSelectedCategories(editingEvent?.category);
      if (selectedCategories.length === 0) {
          addToast('error', "Selecione pelo menos uma categoria.");
          return;
      }

      if (!editingEvent?.name || !editingEvent?.date || !editingEvent?.month || !editingEvent?.startDate) {
          addToast('error', "Nome, Dia, Mês e Data de Início são obrigatórios.");
          return;
      }

      setIsSubmitting(true);
      try {
          const eventData = {
              name: editingEvent.name,
              date_display: editingEvent.date,
              month_display: editingEvent.month,
              location: editingEvent.location,
              registration_link: editingEvent.registrationLink,
              image_url: editingEvent.imageUrl,
              start_date: editingEvent.startDate,
              category: formatCategories(selectedCategories)
          };

          if (editingEvent.id) {
              const { error } = await supabase.from('events').update(eventData).eq('id', editingEvent.id);
              if (error) throw error;
              addToast('success', "Evento atualizado!");
          } else {
              const { error } = await supabase.from('events').insert([eventData]);
              if (error) throw error;
              addToast('success', "Novo evento criado!");
          }

          // Leva a lista para a temporada do evento salvo, para ele não "sumir" da tela.
          const savedSeason = yearOfEvent(editingEvent.startDate);
          if (savedSeason !== null) setSelectedSeason(savedSeason);

          closeForm();
          refetch();
      } catch (err: any) {
          addToast('error', err.message);
      } finally {
          setIsSubmitting(false);
      }
  };

  const handleDeleteEvent = async (id: string) => {
      if (!confirm("Tem certeza que deseja remover este evento?")) return;
      try {
          const { error } = await supabase.from('events').delete().eq('id', id);
          if (error) throw error;
          addToast('success', "Evento removido.");
          refetch();
      } catch (err: any) {
          addToast('error', err.message);
      }
  };

  return (
      <div className="space-y-6 animate-fadeIn">
          <div className="flex flex-wrap justify-between items-center gap-3">
              <div>
                  <h2 className="text-2xl font-black dark:text-white tracking-tight">Gestão de Eventos</h2>
                  <p className="text-sm text-gray-500 font-medium">Calendário oficial da temporada selecionada, ordenado por data.</p>
              </div>
              <div className="flex items-center gap-3">
                  <SeasonSelect
                    seasons={seasons}
                    value={seasonYear}
                    onChange={setSelectedSeason}
                    testId="admin-season-select"
                  />
                  <button
                    onClick={openCreateForm}
                    className="bg-cbjjs-blue text-white px-6 py-3 rounded-2xl font-black uppercase text-xs flex items-center gap-2 shadow-lg shadow-blue-500/30 hover:bg-blue-800 transition-all active:scale-95"
                  >
                      <Plus size={18}/> Criar Evento
                  </button>
              </div>
          </div>
          
          {loadingEvents ? <AdminListSkeleton /> : errorState ? <AdminErrorState onRetry={() => refetch()} /> : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {eventsList.length === 0 ? (
                      <div className="col-span-2 text-center py-20 bg-white dark:bg-slate-800 rounded-3xl border border-gray-100 dark:border-gray-700">
                          <Calendar size={48} className="text-gray-200 mx-auto mb-4" />
                          <p className="text-gray-400 font-bold uppercase tracking-widest text-xs">Nenhum evento no calendário.</p>
                      </div>
                  ) : seasonEvents.length === 0 ? (
                      <div className="col-span-2 text-center py-20 bg-white dark:bg-slate-800 rounded-3xl border border-gray-100 dark:border-gray-700">
                          <Calendar size={48} className="text-gray-200 mx-auto mb-4" />
                          <p className="text-gray-400 font-bold uppercase tracking-widest text-xs">Nenhum evento nesta temporada.</p>
                      </div>
                  ) : (
                      seasonEvents.map(ev => (
                        <div key={ev.id} className="bg-white dark:bg-slate-800 p-6 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-sm flex items-center justify-between group hover:border-cbjjs-blue transition-all">
                            <div className="flex items-center gap-4">
                                <div className="w-14 h-14 bg-blue-50 dark:bg-slate-700 rounded-2xl flex flex-col items-center justify-center text-cbjjs-blue font-black shadow-inner">
                                    <span className="text-[10px] uppercase font-bold">{ev.month?.substring(0,3)}</span>
                                    <span className="text-lg leading-none font-black">{ev.date?.split(' ')[0]}</span>
                                </div>
                                <div>
                                    <h4 className="font-bold dark:text-white group-hover:text-cbjjs-blue transition-colors">{ev.name}</h4>
                                    <div className="flex flex-wrap items-center gap-3">
                                        <p className="text-xs text-gray-500 flex items-center gap-1"><MapPin size={12} className="text-cbjjs-blue"/> {ev.location}</p>
                                        <span className="text-[9px] font-black uppercase bg-gray-100 dark:bg-slate-700 px-1.5 py-0.5 rounded text-gray-400">{ev.category || 'Gi & NoGi'}</span>
                                        {ev.startDate && <Badge tone="info" size="sm">Temporada {ev.startDate.slice(0, 4)}</Badge>}
                                    </div>
                                </div>
                            </div>
                            <div className="flex gap-1">
                                <IconButton icon={Edit} label={`Editar ${ev.name}`} tone="primary" onClick={() => openEditForm(ev)} />
                                <IconButton icon={Copy} label={`Duplicar ${ev.name}`} tone="neutral" onClick={() => openDuplicateForm(ev)} />
                                <IconButton icon={Trash2} label={`Excluir ${ev.name}`} tone="danger" onClick={() => handleDeleteEvent(ev.id)} />
                            </div>
                        </div>
                      ))
                  )}
              </div>
          )}

          {editingEvent && (
              <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn">
                  <div className="bg-white dark:bg-slate-800 w-full max-w-xl rounded-[2.5rem] shadow-2xl relative border dark:border-slate-700 overflow-hidden">
                      <div className="p-8 border-b dark:border-slate-700 flex justify-between items-start gap-4 bg-gray-50 dark:bg-slate-800/50">
                          <div>
                              <h3 className="text-xl font-black dark:text-white tracking-tight">
                                  {formMode === 'duplicate' ? 'Duplicar Evento' : formMode === 'edit' ? 'Editar Evento' : 'Novo Evento'}
                              </h3>
                              {formMode === 'duplicate' && (
                                  <p className="text-[11px] text-gray-500 font-medium mt-1">
                                      Uma cópia nova será criada com os dados deste evento — basta escolher a nova data. O evento original continua no histórico da temporada dele.
                                  </p>
                              )}
                          </div>
                          <button onClick={closeForm} aria-label="Fechar" className="p-2 text-gray-400 hover:text-gray-900"><X size={24}/></button>
                      </div>
                      
                      <div className="p-8 space-y-5 max-h-[60vh] overflow-y-auto scrollbar-hide">
                          <div>
                              <label className={modalLabelClass}>Nome do Evento</label>
                              <input 
                                className={modalInputClass} 
                                value={editingEvent.name || ''} 
                                onChange={e => setEditingEvent({...editingEvent, name: e.target.value})}
                                placeholder="Ex: MUNDIAL SOCIAL 2026"
                              />
                          </div>

                          <div>
                              <label className={modalLabelClass}>Categoria de Luta</label>
                              <div className="flex items-center gap-2">
                                  <Award className="shrink-0 text-gray-400" size={18}/>
                                  <div className="grid grid-cols-3 gap-2 flex-1">
                                      {EVENT_CATEGORIES.map(category => {
                                          const isSelected = getSelectedCategories(editingEvent.category).includes(category);
                                          return (
                                              <button
                                                key={category}
                                                type="button"
                                                aria-pressed={isSelected}
                                                onClick={() => {
                                                    const selectedCategories = getSelectedCategories(editingEvent.category);
                                                    const nextCategories = selectedCategories.includes(category)
                                                        ? selectedCategories.filter(selected => selected !== category)
                                                        : [...selectedCategories, category];
                                                    setEditingEvent({ ...editingEvent, category: formatCategories(nextCategories) });
                                                }}
                                                className={`py-3 rounded-xl border font-black text-xs transition-all ${isSelected
                                                    ? 'bg-cbjjs-blue border-cbjjs-blue text-white shadow-md shadow-blue-500/20'
                                                    : 'bg-white dark:bg-slate-800 border-gray-200 dark:border-slate-600 text-gray-500 hover:border-cbjjs-blue hover:text-cbjjs-blue'
                                                }`}
                                              >
                                                  {category}
                                              </button>
                                          );
                                      })}
                                  </div>
                              </div>
                          </div>
                          
                          <div>
                              <label className={modalLabelClass}>Data do Evento *</label>
                              <input
                                type="date"
                                data-testid="event-date-input"
                                className={modalInputClass}
                                value={editingEvent.startDate || ''}
                                onChange={e => handleStartDateChange(e.target.value)}
                              />
                              <p className="text-[11px] text-gray-400 mt-1.5 font-medium">
                                  Define o dia e o mês exibidos no card e se o evento está em cartaz: datas a partir de hoje aparecem como disponíveis para os atletas; datas anteriores vão para "Eventos passados".
                              </p>
                          </div>

                          <div className="grid grid-cols-2 gap-4">
                              <div>
                                  <label className={modalLabelClass}>Dia(s) no card</label>
                                  <input
                                    className={modalInputClass}
                                    data-testid="event-day-input"
                                    value={editingEvent.date || ''}
                                    onChange={e => setEditingEvent({...editingEvent, date: e.target.value})}
                                    placeholder="Dia(s)"
                                  />
                              </div>
                              <div>
                                  <label className={modalLabelClass}>Mês no card</label>
                                  <select
                                    className={modalInputClass}
                                    data-testid="event-month-select"
                                    value={editingEvent.month || 'JANEIRO'}
                                    onChange={e => setEditingEvent({...editingEvent, month: e.target.value})}
                                  >
                                      {EVENT_MONTHS.map(m => (
                                          <option key={m} value={m}>{m}</option>
                                      ))}
                                  </select>
                              </div>
                          </div>

                          <div>
                              <label className={modalLabelClass}>Localização</label>
                              <div className="relative">
                                  <MapPin className="absolute left-3 top-2.5 text-gray-400" size={18}/>
                                  <input 
                                    className={`${modalInputClass} pl-10`} 
                                    value={editingEvent.location || ''} 
                                    onChange={e => setEditingEvent({...editingEvent, location: e.target.value})}
                                    placeholder="Ex: Arena Carioca 1, RJ"
                                  />
                              </div>
                          </div>

                          <div>
                              <label className={modalLabelClass}>Link de Inscrição</label>
                              <div className="relative">
                                  <Link className="absolute left-3 top-2.5 text-gray-400" size={18}/>
                                  <input 
                                    className={`${modalInputClass} pl-10`} 
                                    value={editingEvent.registrationLink || ''} 
                                    onChange={e => setEditingEvent({...editingEvent, registrationLink: e.target.value})}
                                    placeholder="https://..."
                                  />
                              </div>
                          </div>

                          <div>
                              <label className={modalLabelClass}>Banner do Evento</label>
                              <div className="flex flex-col gap-4">
                                  {editingEvent.imageUrl && (
                                      <div className="relative w-full aspect-video rounded-2xl overflow-hidden border dark:border-slate-700">
                                          <img src={editingEvent.imageUrl} className="w-full h-full object-cover" />
                                          <button onClick={() => setEditingEvent({...editingEvent, imageUrl: ''})} className="absolute top-2 right-2 bg-red-600 text-white p-1 rounded-full"><X size={14}/></button>
                                      </div>
                                  )}
                                  <label className="flex items-center justify-center gap-2 w-full py-4 border-2 border-dashed border-gray-200 dark:border-slate-700 rounded-2xl cursor-pointer hover:bg-gray-50 dark:hover:bg-slate-900 transition-colors">
                                      {isUploading ? <Loader2 className="animate-spin text-cbjjs-blue" size={20}/> : <Upload className="text-gray-400" size={20}/>}
                                      <span className="text-xs font-black uppercase text-gray-500">{isUploading ? 'Enviando...' : 'Selecionar Imagem'}</span>
                                      <input type="file" className="hidden" accept="image/*" onChange={handleFileUpload} disabled={isUploading}/>
                                  </label>
                              </div>
                          </div>
                      </div>

                      <div className="p-8 bg-gray-50 dark:bg-slate-900/50 border-t dark:border-slate-700 flex gap-3">
                          <button onClick={closeForm} className="flex-1 py-4 bg-white dark:bg-slate-800 border dark:border-slate-700 rounded-2xl font-black text-xs uppercase text-gray-500">Cancelar</button>
                          <button 
                            onClick={handleSaveEvent} 
                            disabled={isSubmitting || isUploading}
                            className="flex-1 py-4 bg-cbjjs-blue text-white rounded-2xl font-black text-xs uppercase shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2"
                          >
                              {isSubmitting ? <Loader2 className="animate-spin" size={18}/> : <Save size={18}/>}
                              Salvar Evento
                          </button>
                      </div>
                  </div>
              </div>
          )}
      </div>
  );
};