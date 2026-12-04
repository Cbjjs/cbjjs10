import { ChevronDown } from 'lucide-react';
import { Select } from './Select';

export interface SeasonSelectProps {
  seasons: number[];
  value: number;
  onChange: (season: number) => void;
  testId?: string;
  className?: string;
}

/** Menu de temporada: mostra o ano selecionado e lista os demais, do mais recente ao mais antigo. */
export function SeasonSelect({ seasons, value, onChange, testId, className = 'w-44' }: SeasonSelectProps) {
  return (
    <div className={`relative ${className}`}>
      <Select
        data-testid={testId}
        aria-label="Temporada"
        size="sm"
        className="appearance-none pr-9 font-bold shadow-sm"
        value={String(value)}
        onChange={event => onChange(Number(event.target.value))}
      >
        {seasons.map(season => (
          <option key={season} value={season}>Temporada {season}</option>
        ))}
      </Select>
      <ChevronDown size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-gray-400" />
    </div>
  );
}
