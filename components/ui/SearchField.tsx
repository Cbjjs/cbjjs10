import type React from 'react';
import { Search } from 'lucide-react';

export interface SearchFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  className?: string;
}

export function SearchField({ label, className = '', ...props }: SearchFieldProps) {
  return (
    <label className="relative block">
      <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
      <input
        {...props}
        aria-label={label}
        className={`w-full rounded-xl border border-gray-200 bg-gray-50 py-3 pl-10 pr-4 text-sm text-slate-800 outline-none transition focus:border-cbjjs-blue focus:ring-2 focus:ring-cbjjs-blue/10 dark:border-slate-700 dark:bg-slate-900 dark:text-white ${className}`}
      />
    </label>
  );
}
