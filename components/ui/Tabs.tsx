import type React from 'react';

export interface TabsProps {
  items: { id: string; label: string; count?: React.ReactNode }[];
  active: string;
  onChange: (id: string) => void;
  ariaLabel?: string;
}

export function Tabs({ items, active, onChange, ariaLabel }: TabsProps) {
  return (
    <div className="flex gap-6 border-b border-gray-200 dark:border-slate-700" role="tablist" aria-label={ariaLabel}>
      {items.map((item) => {
        const isActive = active === item.id;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.id)}
            className={`-mb-px border-b-2 px-1 py-3 text-sm font-bold transition ${isActive ? 'border-cbjjs-blue text-cbjjs-blue dark:text-blue-300' : 'border-transparent text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300'}`}
          >
            {item.label}
            {item.count !== undefined && item.count !== null && (
              <span className={`ml-1 rounded-md px-1.5 py-0.5 text-[10px] ${isActive ? 'bg-blue-50 text-cbjjs-blue dark:bg-slate-700 dark:text-blue-300' : 'bg-gray-100 text-gray-500 dark:bg-slate-800 dark:text-gray-400'}`}>
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
