import { EmailAudienceFilter, EmailCampaign, EmailCampaignStatus } from '../components/email/types';

export const EMPTY_AUDIENCE_FILTER: EmailAudienceFilter = {
  roles: [], belts: [], academyIds: [], academyStatuses: [], paymentStatuses: [],
  federationApproved: 'ANY', onboardingComplete: 'ANY', ageMin: null, ageMax: null,
  registeredFrom: null, registeredTo: null,
};

export const BELT_GROUPS = [
  { label: 'Branca', values: ['Branca'] },
  { label: 'Cinza', values: ['Cinza'] },
  { label: 'Amarela', values: ['Amarela'] },
  { label: 'Laranja', values: ['Laranja'] },
  { label: 'Verde', values: ['Verde'] },
  { label: 'Azul', values: ['Azul'] },
  { label: 'Roxa', values: ['Roxa'] },
  { label: 'Marrom', values: ['Marrom'] },
  { label: 'Preta', values: ['Preta', 'Preta 1º Grau', 'Preta 2º Grau', 'Preta 3º Grau', 'Preta 4º Grau', 'Preta 5º Grau', 'Preta 6º Grau'] },
  { label: 'Vermelha e Preta', values: ['Vermelha e Preta', 'Preta e Vermelha'] },
  { label: 'Vermelha e Branca', values: ['Vermelha e Branca'] },
  { label: 'Vermelha', values: ['Vermelha'] },
] as const;

export const BELT_VALUES_BY_GROUP = Object.fromEntries(BELT_GROUPS.map(group => [group.label, group.values])) as Record<string, readonly string[]>;
export const ROLE_OPTIONS = [
  { value: 'STUDENT' as const, label: 'Alunos' },
  { value: 'PROFESSOR' as const, label: 'Professores' },
];

export function isBeltGroupActive(groupLabel: string, belts: string[]): boolean {
  const values = BELT_VALUES_BY_GROUP[groupLabel];
  return !!values?.every(value => belts.includes(value));
}

export function toggleBeltGroup(groupLabel: string, belts: string[]): string[] {
  const values = BELT_VALUES_BY_GROUP[groupLabel] || [];
  return isBeltGroupActive(groupLabel, belts)
    ? belts.filter(value => !values.includes(value))
    : [...new Set([...belts, ...values])];
}

export function buildAudienceSummary(filter: EmailAudienceFilter, academies: { id: string; name: string }[]): string {
  const roles = filter.roles.length === 0 || filter.roles.length === 2
    ? 'Todos (Alunos e Professores)'
    : filter.roles[0] === 'STUDENT' ? 'Alunos' : 'Professores';
  const selectedGroups = BELT_GROUPS.filter(group => isBeltGroupActive(group.label, filter.belts)).map(group => group.label);
  const beltLabel = filter.belts.length === 0 ? 'Todas as faixas' : selectedGroups.length ? selectedGroups.join(', ') : filter.belts.join(', ');
  const parts = [roles, beltLabel];
  if (filter.academyIds.length) {
    const names = filter.academyIds.filter(id => id !== 'NONE').map(id => academies.find(academy => academy.id === id)?.name).filter((name): name is string => !!name);
    if (names.length) parts.push(names.join(', '));
    else if (filter.academyIds.some(id => id !== 'NONE')) parts.push('Com academia');
    if (filter.academyIds.includes('NONE')) parts.push('Sem academia');
  }
  const academyStatusLabels = { PENDING: 'pendente', APPROVED: 'aprovado', REJECTED: 'rejeitado' } as const;
  if (filter.academyStatuses.length === 1) parts.push(`Vínculo ${academyStatusLabels[filter.academyStatuses[0]]}`);
  else if (filter.academyStatuses.length > 1) parts.push('Vínculos selecionados');
  const paymentStatusLabels = { PENDING: 'Anuidade pendente', PAID: 'Anuidade paga', OVERDUE: 'Anuidade vencida' } as const;
  if (filter.paymentStatuses.length === 1) parts.push(paymentStatusLabels[filter.paymentStatuses[0]]);
  else if (filter.paymentStatuses.length > 1) parts.push('Anuidades selecionadas');
  if (filter.federationApproved === 'YES') parts.push('Federados');
  if (filter.federationApproved === 'NO') parts.push('Não federados');
  if (filter.onboardingComplete === 'YES') parts.push('Cadastro completo');
  if (filter.onboardingComplete === 'NO') parts.push('Cadastro incompleto');
  if (filter.ageMin !== null && filter.ageMax !== null) parts.push(`${filter.ageMin} a ${filter.ageMax} anos`);
  else if (filter.ageMin !== null) parts.push(`A partir de ${filter.ageMin} anos`);
  else if (filter.ageMax !== null) parts.push(`Até ${filter.ageMax} anos`);
  const formatDate = (value: string | null) => value ? new Date(`${value}T00:00:00`).toLocaleDateString('pt-BR') : '…';
  if (filter.registeredFrom || filter.registeredTo) parts.push(`Cadastro ${formatDate(filter.registeredFrom)} a ${formatDate(filter.registeredTo)}`);
  return parts.join(' · ');
}

export function countActiveAdvancedFilters(filter: EmailAudienceFilter): number {
  return Number(filter.academyIds.length > 0) + Number(filter.academyStatuses.length > 0) + Number(filter.paymentStatuses.length > 0)
    + Number(filter.federationApproved !== 'ANY') + Number(filter.onboardingComplete !== 'ANY')
    + Number(filter.ageMin !== null || filter.ageMax !== null) + Number(filter.registeredFrom !== null || filter.registeredTo !== null);
}

export type CampaignStatusVariant = 'azul' | 'verde' | 'laranja' | 'roxo' | 'cinza' | 'vermelho';

export function describeCampaignStatus(status: EmailCampaignStatus): { label: string; variant: CampaignStatusVariant } {
  const descriptions: Record<EmailCampaignStatus, { label: string; variant: CampaignStatusVariant }> = {
    SCHEDULED: { label: 'Agendado', variant: 'azul' }, RUNNING: { label: 'Em andamento', variant: 'laranja' },
    PAUSED: { label: 'Pausado', variant: 'roxo' }, COMPLETED: { label: 'Concluído', variant: 'verde' },
    FAILED: { label: 'Falhou', variant: 'vermelho' }, CANCELLED: { label: 'Cancelado', variant: 'cinza' },
  };
  return descriptions[status];
}

export const PENDING_CAMPAIGN_STATUSES: EmailCampaignStatus[] = ['SCHEDULED', 'RUNNING'];

export function isCampaignActive(status: EmailCampaignStatus): boolean {
  return PENDING_CAMPAIGN_STATUSES.includes(status);
}

export function campaignProgress(campaign: EmailCampaign): { percent: number; label: string; done: number } {
  const done = Math.max(0, Math.min(campaign.totalRecipients, campaign.sentCount + campaign.failedCount));
  const percent = campaign.totalRecipients <= 0 ? 0 : Math.min(100, Math.max(0, Math.round((done / campaign.totalRecipients) * 100)));
  return { percent, label: `${done} de ${campaign.totalRecipients} enviados`, done };
}

export const CAMPAIGN_STATUS_FILTERS: { value: EmailCampaignStatus | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'Todos' },
  { value: 'SCHEDULED', label: describeCampaignStatus('SCHEDULED').label },
  { value: 'RUNNING', label: describeCampaignStatus('RUNNING').label },
  { value: 'PAUSED', label: describeCampaignStatus('PAUSED').label },
  { value: 'COMPLETED', label: describeCampaignStatus('COMPLETED').label },
  { value: 'FAILED', label: describeCampaignStatus('FAILED').label },
  { value: 'CANCELLED', label: describeCampaignStatus('CANCELLED').label },
];

export type CampaignAction = 'pause' | 'resume' | 'cancel' | 'retry-failed';

export function availableCampaignActions(status: EmailCampaignStatus, failedCount: number): CampaignAction[] {
  if (status === 'SCHEDULED' || status === 'RUNNING') return ['pause', 'cancel'];
  if (status === 'PAUSED') return ['resume', 'cancel'];
  if ((status === 'COMPLETED' || status === 'FAILED') && failedCount > 0) return ['retry-failed'];
  return [];
}
