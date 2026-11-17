import type { ButtonHTMLAttributes, ElementType, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'muted' | 'info' | 'danger';
  size?: 'xs' | 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  icon?: ElementType;
  className?: string;
  children?: ReactNode;
  disabled?: boolean;
}

const variantClasses = {
  primary: 'bg-cbjjs-blue text-white shadow-sm hover:bg-blue-800 focus-visible:ring-blue-400',
  secondary: 'border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 dark:border-slate-700 dark:bg-slate-800 dark:text-gray-200 dark:hover:bg-slate-700',
  ghost: 'text-cbjjs-blue hover:bg-blue-50 dark:text-blue-300 dark:hover:bg-slate-700',
  muted: 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-slate-700',
  info: 'border border-blue-200 text-cbjjs-blue hover:bg-blue-50 dark:border-slate-600 dark:text-blue-300 dark:hover:bg-slate-700',
  danger: 'border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/30',
};

const sizeClasses = {
  xs: 'px-2 py-2 text-xs',
  sm: 'px-4 py-2 text-sm',
  md: 'px-4 py-2.5 text-sm',
  lg: 'px-5 py-3 text-sm',
};

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  icon: Icon,
  className = '',
  children,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-bold transition focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? <Loader2 size={16} className="animate-spin" /> : Icon ? <Icon size={16} /> : null}
      {children}
    </button>
  );
}
