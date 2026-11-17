import React, { useMemo, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { EmailAudienceFilter } from '../types';
import { BELT_GROUPS, countActiveAdvancedFilters, isBeltGroupActive, ROLE_OPTIONS, toggleBeltGroup } from '../../../utils/emailAudience';
import { AcademyOption } from '../../../hooks/useEmailAudience';
import { Field, Input, SearchField, Select } from '../../ui';

interface AudienceFiltersPanelProps {
  filter: EmailAudienceFilter;
  onChange: (filter: EmailAudienceFilter) => void;
  academies: AcademyOption[];
  academiesLoading: boolean;
}

const chipClass = (active: boolean) => `rounded-full border px-3 py-2 text-xs font-bold transition ${active ? 'border-cbjjs-blue bg-blue-50 text-cbjjs-blue dark:border-blue-400 dark:bg-slate-700 dark:text-blue-300' : 'border-gray-200 bg-white text-gray-600 hover:border-blue-300 dark:border-slate-600 dark:bg-slate-900 dark:text-gray-300 dark:hover:border-slate-400'}`;

export const AudienceFiltersPanel: React.FC<AudienceFiltersPanelProps> = ({ filter, onChange, academies, academiesLoading }) => {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [academySearch, setAcademySearch] = useState('');
  const activeCount = countActiveAdvancedFilters(filter);
  const academyMatches = useMemo(() => {
    const term = academySearch.trim().toLocaleLowerCase('pt-BR');
    return term ? academies.filter(academy => academy.name.toLocaleLowerCase('pt-BR').includes(term)) : academies;
  }, [academies, academySearch]);
  const update = (patch: Partial<EmailAudienceFilter>) => onChange({ ...filter, ...patch });
  const toggleString = (field: 'academyStatuses' | 'paymentStatuses', value: string) => {
    const current = filter[field] as string[];
    update({ [field]: current.includes(value) ? current.filter(item => item !== value) : [...current, value] });
  };
  const toggleAcademy = (value: string) => update({ academyIds: filter.academyIds.includes(value) ? filter.academyIds.filter(id => id !== value) : [...filter.academyIds, value] });
  const selectedAllRoles = filter.roles.length === 0 || filter.roles.length === 2;

  return (
    <section className="space-y-5">
      <div>
        <h3 className="mb-3 text-sm font-black text-slate-800 dark:text-white">Perfil dos destinatários</h3>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={chipClass(selectedAllRoles)} aria-pressed={selectedAllRoles} onClick={() => update({ roles: [] })}>Todos</button>
          {ROLE_OPTIONS.map(option => {
            const active = filter.roles.length === 1 && filter.roles[0] === option.value;
            return <button key={option.value} type="button" className={chipClass(active)} aria-pressed={active} onClick={() => update({ roles: [option.value] })}>{option.label}</button>;
          })}
        </div>
      </div>
      <div>
        <h3 className="mb-3 text-sm font-black text-slate-800 dark:text-white">Faixas</h3>
        <div className="flex flex-wrap gap-2">
          {BELT_GROUPS.map(group => {
            const active = isBeltGroupActive(group.label, filter.belts);
            return <button key={group.label} type="button" className={chipClass(active)} aria-pressed={active} onClick={() => update({ belts: toggleBeltGroup(group.label, filter.belts) })}>{group.label}</button>;
          })}
        </div>
        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">Nenhuma faixa selecionada equivale a todas as faixas.</p>
      </div>
      <div className="overflow-hidden rounded-xl border border-gray-200 dark:border-slate-700">
        <button type="button" aria-expanded={advancedOpen} onClick={() => setAdvancedOpen(open => !open)} className="flex w-full items-center justify-between gap-3 bg-gray-50 px-4 py-3 text-left dark:bg-slate-900">
          <span className="text-sm font-black text-slate-800 dark:text-white">Filtros avançados{activeCount > 0 && <span className="ml-2 rounded-full bg-blue-100 px-2 py-0.5 text-[10px] text-cbjjs-blue dark:bg-slate-700 dark:text-blue-300">{activeCount} ativos</span>}</span>
          <ChevronDown size={17} className={`shrink-0 text-gray-500 transition-transform dark:text-gray-300 ${advancedOpen ? 'rotate-180' : ''}`} />
        </button>
        {advancedOpen && <div className="space-y-5 border-t border-gray-200 p-4 dark:border-slate-700 sm:p-5">
          <div>
            <h4 className="mb-2 text-xs font-bold text-gray-600 dark:text-gray-300">Academias</h4>
            <SearchField className="mb-2" {...{ value: academySearch, onChange: (event: React.ChangeEvent<HTMLInputElement>) => setAcademySearch(event.target.value), placeholder: 'Buscar academia...' }} label="Buscar academias" />
            <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-gray-200 p-2 dark:border-slate-700">
              <label className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-700 hover:bg-gray-50 dark:text-gray-200 dark:hover:bg-slate-800"><input type="checkbox" checked={filter.academyIds.includes('NONE')} onChange={() => toggleAcademy('NONE')} />Sem academia</label>
              {academiesLoading ? <p className="px-2 py-2 text-xs text-gray-500 dark:text-gray-400">Carregando academias...</p> : academyMatches.map(academy => <label key={academy.id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-700 hover:bg-gray-50 dark:text-gray-200 dark:hover:bg-slate-800"><input type="checkbox" checked={filter.academyIds.includes(academy.id)} onChange={() => toggleAcademy(academy.id)} />{academy.name}</label>)}
              {!academiesLoading && !academyMatches.length && <p className="px-2 py-2 text-xs text-gray-500 dark:text-gray-400">Nenhuma academia encontrada.</p>}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <fieldset><legend className="mb-2 text-xs font-bold text-gray-600 dark:text-gray-300">Situação do vínculo</legend><div className="flex flex-wrap gap-2">{[['PENDING', 'Pendente'], ['APPROVED', 'Aprovado'], ['REJECTED', 'Rejeitado']].map(([value, label]) => <button key={value} type="button" aria-pressed={filter.academyStatuses.includes(value)} className={chipClass(filter.academyStatuses.includes(value))} onClick={() => toggleString('academyStatuses', value)}>{label}</button>)}</div></fieldset>
            <fieldset><legend className="mb-2 text-xs font-bold text-gray-600 dark:text-gray-300">Situação da anuidade</legend><div className="flex flex-wrap gap-2">{[['PENDING', 'Pendente'], ['PAID', 'Paga'], ['OVERDUE', 'Vencida']].map(([value, label]) => <button key={value} type="button" aria-pressed={filter.paymentStatuses.includes(value)} className={chipClass(filter.paymentStatuses.includes(value))} onClick={() => toggleString('paymentStatuses', value)}>{label}</button>)}</div></fieldset>
            <Field label="Federado" size="md"><Select size="sm" value={filter.federationApproved} onChange={event => update({ federationApproved: event.target.value as EmailAudienceFilter['federationApproved'] })}><option value="ANY">Qualquer situação</option><option value="YES">Sim</option><option value="NO">Não</option></Select></Field>
            <Field label="Cadastro completo" size="md"><Select size="sm" value={filter.onboardingComplete} onChange={event => update({ onboardingComplete: event.target.value as EmailAudienceFilter['onboardingComplete'] })}><option value="ANY">Qualquer situação</option><option value="YES">Sim</option><option value="NO">Não</option></Select></Field>
          </div>
          <div>
            <h4 className="mb-2 text-xs font-bold text-gray-600 dark:text-gray-300">Faixa de idade</h4>
            <div className="grid grid-cols-2 gap-3"><Field label="Idade mínima" size="xs"><Input size="sm" type="number" min="0" max="120" value={filter.ageMin ?? ''} onChange={event => update({ ageMin: event.target.value === '' ? null : Number(event.target.value) })} /></Field><Field label="Idade máxima" size="xs"><Input size="sm" type="number" min="0" max="120" value={filter.ageMax ?? ''} onChange={event => update({ ageMax: event.target.value === '' ? null : Number(event.target.value) })} /></Field></div>
          </div>
          <div>
            <h4 className="mb-2 text-xs font-bold text-gray-600 dark:text-gray-300">Data de cadastro</h4>
            <div className="grid grid-cols-2 gap-3"><Field label="De" size="xs"><Input size="sm" type="date" value={filter.registeredFrom || ''} onChange={event => update({ registeredFrom: event.target.value || null })} /></Field><Field label="Até" size="xs"><Input size="sm" type="date" value={filter.registeredTo || ''} onChange={event => update({ registeredTo: event.target.value || null })} /></Field></div>
          </div>
        </div>}
      </div>
      {activeCount > 0 && <button type="button" onClick={() => update({ academyIds: [], academyStatuses: [], paymentStatuses: [], federationApproved: 'ANY', onboardingComplete: 'ANY', ageMin: null, ageMax: null, registeredFrom: null, registeredTo: null })} className="text-xs font-bold text-cbjjs-blue hover:underline dark:text-blue-300">Limpar filtros avançados</button>}
    </section>
  );
};
