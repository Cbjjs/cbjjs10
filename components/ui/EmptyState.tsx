import type React from 'react';

export interface EmptyStateProps {
  icon?: React.ElementType;
  title: string;
  description?: string;
  variant?: 'plain' | 'bubble' | 'dashed';
  className?: string;
  role?: string;
  titleClassName?: string;
  children?: React.ReactNode;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  variant = 'plain',
  className = '',
  role,
  titleClassName = 'font-bold text-slate-800 dark:text-white',
  children,
}: EmptyStateProps) {
  if (variant === 'dashed') {
    return (
      <div role={role} className={`mx-5 mb-5 flex flex-col items-center justify-center rounded-xl border border-dashed border-gray-200 px-5 py-14 text-center dark:border-slate-700 sm:mx-7 sm:mb-7 ${className}`}>
        {Icon && (
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-cbjjs-blue dark:bg-slate-700 dark:text-blue-300">
            <Icon size={22} />
          </div>
        )}
        <h3 className={titleClassName}>{title}</h3>
        {description && <p className="mt-2 max-w-sm text-sm text-gray-500 dark:text-gray-400">{description}</p>}
        {children}
      </div>
    );
  }

  if (variant === 'bubble') {
    return (
      <div role={role} className={`flex flex-col items-center px-6 py-16 text-center ${className}`}>
        {Icon && (
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-cbjjs-blue dark:bg-slate-700 dark:text-blue-300">
            <Icon size={25} />
          </div>
        )}
        <h3 className={titleClassName}>{title}</h3>
        {description && <p className="mt-2 max-w-md text-sm text-gray-500 dark:text-gray-400">{description}</p>}
        {children}
      </div>
    );
  }

  return (
    <div role={role} className={`px-6 py-14 text-center ${className}`}>
      {Icon && <Icon size={28} className="mx-auto mb-3 text-gray-300 dark:text-slate-600" />}
      <h3 className={titleClassName}>{title}</h3>
      {description && <p className="mt-2 max-w-sm text-sm text-gray-500 dark:text-gray-400">{description}</p>}
      {children}
    </div>
  );
}
