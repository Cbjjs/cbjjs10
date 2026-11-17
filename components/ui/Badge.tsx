import type React from 'react';

export interface BadgeProps {
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'purple';
  size?: 'sm' | 'md';
  children: React.ReactNode;
  className?: string;
}

const sizeClasses = {
  sm: 'px-2.5 py-1',
  md: 'px-3 py-1.5',
};

const toneClasses = {
  neutral: 'bg-gray-100 text-gray-700 dark:bg-slate-700 dark:text-gray-200',
  success: 'bg-green-50 text-green-700 dark:bg-green-900/25 dark:text-green-300',
  warning: 'bg-amber-50 text-amber-700 dark:bg-amber-900/25 dark:text-amber-300',
  danger: 'bg-red-50 text-red-700 dark:bg-red-900/25 dark:text-red-300',
  info: 'bg-blue-50 text-cbjjs-blue dark:bg-slate-700 dark:text-blue-300',
  purple: 'bg-purple-50 text-purple-700 dark:bg-purple-900/25 dark:text-purple-300',
};

export function Badge({ tone = 'neutral', size = 'md', children, className = '' }: BadgeProps) {
  return <span className={`inline-flex items-center gap-2 rounded-full text-[11px] font-bold ${sizeClasses[size]} ${toneClasses[tone]} ${className}`}>{children}</span>;
}
