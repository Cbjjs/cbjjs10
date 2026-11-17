import type React from 'react';
import { labelClass, labelClassCompact, labelClassTiny } from './fieldStyles';

export interface FieldProps {
  label: React.ReactNode;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
  children: React.ReactNode;
}

export function Field({
  label,
  htmlFor,
  required = false,
  hint,
  size = 'md',
  className = '',
  children,
}: FieldProps) {
  const labelStyles = size === 'xs' ? labelClassTiny : size === 'sm' ? labelClassCompact : labelClass;
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className={size === 'sm' ? 'block space-y-2' : 'block'}>
        <span className={labelStyles}>
          {label} {required && <span className="text-red-500">*</span>}
        </span>
        {children}
      </label>
      {hint && <span className="mt-1 block text-[11px] text-gray-500 dark:text-gray-400">{hint}</span>}
    </div>
  );
}
