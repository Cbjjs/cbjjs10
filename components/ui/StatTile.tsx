import type React from 'react';

export interface StatTileProps {
  label: string;
  value: React.ReactNode;
  hint?: string;
  icon?: React.ElementType;
  onClick?: () => void;
  active?: boolean;
  className?: string;
}

export function StatTile({ label, value, hint, icon: Icon, onClick, active = false, className = '' }: StatTileProps) {
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={`rounded-xl border border-gray-100 bg-gray-50 p-4 text-left transition hover:border-blue-200 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cbjjs-blue dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-700 ${active ? 'ring-2 ring-cbjjs-blue dark:ring-blue-400' : ''} ${className}`}
      >
        <span className={Icon ? 'flex items-center justify-between gap-2' : 'block'}>
          <span className="text-xs font-semibold text-gray-500 dark:text-gray-400">{label}</span>
          {Icon && <Icon size={17} className="text-cbjjs-blue dark:text-blue-300" />}
        </span>
        <span className="mt-2 block text-2xl font-black text-slate-800 dark:text-white">{value}</span>
        {hint && <span className="mt-1 block text-[10px] leading-relaxed text-gray-500 dark:text-gray-400">{hint}</span>}
      </button>
    );
  }

  return (
    <div className={`rounded-xl border border-gray-100 p-4 dark:border-slate-700 ${className}`}>
      <div className="text-xs font-semibold text-gray-500 dark:text-gray-400">{label}</div>
      <div className="mt-1 text-xl font-black text-slate-800 dark:text-white">{value}</div>
      {hint && <div className="mt-1 text-[10px] leading-relaxed text-gray-500 dark:text-gray-400">{hint}</div>}
    </div>
  );
}
