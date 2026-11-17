import type React from 'react';

export interface NoticeProps {
  tone?: 'info' | 'success' | 'error' | 'warning';
  icon?: React.ElementType | null;
  role?: string;
  className?: string;
  children: React.ReactNode;
}

const toneClasses = {
  info: 'flex items-start gap-3 rounded-xl border border-blue-100 bg-blue-50/70 p-4 text-sm text-blue-900 dark:border-slate-700 dark:bg-slate-900 dark:text-blue-200',
  success: 'flex items-start gap-3 rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800 dark:border-green-900 dark:bg-green-950/30 dark:text-green-300',
  error: 'flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300',
  warning: 'rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm font-semibold text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200',
};

export function Notice({ tone = 'info', icon: Icon, role, className = '', children }: NoticeProps) {
  return (
    <div role={role} className={`${toneClasses[tone]} ${className}`}>
      {Icon && <Icon size={18} className="mt-0.5 shrink-0" />}
      {children}
    </div>
  );
}
