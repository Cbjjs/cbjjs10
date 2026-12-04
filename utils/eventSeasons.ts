import type { Event } from '../types';

/** A temporada de um evento é o ano da data dele — nada precisa ser classificado na mão. */
export const yearOfEvent = (value?: string): number | null => {
  const match = /^(\d{4})/.exec(value || '');
  return match ? Number(match[1]) : null;
};

export const startOfToday = () => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
};

/** Eventos sem data são tratados como "em cartaz". */
export const isUpcomingEvent = (event: Event, today: Date) => {
  if (!event.startDate) return true;
  const eventDate = new Date(event.startDate);
  eventDate.setHours(0, 0, 0, 0);
  return eventDate >= today;
};

const seasonYearsOf = (events: Event[]) =>
  events.map(event => yearOfEvent(event.startDate)).filter((year): year is number => year !== null);

/** Temporada atual: a do próximo evento em cartaz; sem eventos futuros, a do mais recente. */
export const currentSeasonYear = (events: Event[], today: Date) => {
  const upcomingYears = seasonYearsOf(events.filter(event => isUpcomingEvent(event, today)));

  if (upcomingYears.length > 0) return Math.min(...upcomingYears);

  const allYears = seasonYearsOf(events);
  return allYears.length > 0 ? Math.max(...allYears) : new Date().getFullYear();
};

/** Temporadas existentes (incluindo a atual), da mais recente para a mais antiga. */
export const availableSeasonYears = (events: Event[], today: Date) =>
  Array.from(new Set([...seasonYearsOf(events), currentSeasonYear(events, today)])).sort((a, b) => b - a);

/** Temporada escolhida no menu, caindo para a atual se ela não existir mais na lista. */
export const resolveSeasonYear = (selected: number | null, seasons: number[], current: number) =>
  selected !== null && seasons.includes(selected) ? selected : current;

/** Eventos de uma temporada; os que estão sem data ficam na temporada atual. */
export const eventsOfSeason = (events: Event[], season: number, currentSeason: number) =>
  events.filter(event => {
    const year = yearOfEvent(event.startDate);
    return year === null ? season === currentSeason : year === season;
  });
