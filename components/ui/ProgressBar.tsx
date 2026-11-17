export interface ProgressBarProps {
  percent: number;
  tone?: 'azul' | 'verde' | 'laranja' | 'roxo' | 'cinza' | 'vermelho';
  size?: 'sm' | 'md';
  label?: string;
  trackClassName?: string;
}

const toneClasses = {
  azul: 'bg-cbjjs-blue dark:bg-blue-400',
  verde: 'bg-green-500 dark:bg-green-400',
  laranja: 'bg-orange-500 dark:bg-orange-400',
  roxo: 'bg-purple-500 dark:bg-purple-400',
  cinza: 'bg-gray-400 dark:bg-gray-500',
  vermelho: 'bg-red-500 dark:bg-red-400',
};

export function ProgressBar({ percent, tone = 'azul', size = 'sm', label, trackClassName = '' }: ProgressBarProps) {
  return (
    <div>
      <div className={`overflow-hidden rounded-full bg-gray-100 dark:bg-slate-700 ${size === 'sm' ? 'h-2' : 'h-2.5'} ${trackClassName}`}>
        <div className={`h-full rounded-full transition-all ${toneClasses[tone]}`} style={{ width: `${percent}%` }} />
      </div>
      {label && <p className="mt-2 text-[11px] font-semibold text-gray-500 dark:text-gray-400">{label}</p>}
    </div>
  );
}
