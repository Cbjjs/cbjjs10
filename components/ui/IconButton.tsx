import type { ButtonHTMLAttributes, ElementType, MouseEventHandler } from 'react';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: ElementType;
  label: string;
  tone?: 'neutral' | 'primary' | 'danger';
  size?: 'sm' | 'md';
  className?: string;
  disabled?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement>;
}

const toneClasses = {
  neutral: 'text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-slate-700',
  primary: 'text-gray-500 hover:bg-blue-50 hover:text-cbjjs-blue dark:text-gray-400 dark:hover:bg-slate-700 dark:hover:text-blue-300',
  danger: 'text-red-600 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/30',
};

const sizeClasses = {
  sm: 'p-1.5',
  md: 'p-2',
};

export function IconButton({
  icon: Icon,
  label,
  tone = 'neutral',
  size = 'md',
  className = '',
  ...props
}: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`rounded-lg transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cbjjs-blue disabled:opacity-50 ${toneClasses[tone]} ${sizeClasses[size]} ${className}`}
      {...props}
    >
      <Icon size={18} />
    </button>
  );
}
