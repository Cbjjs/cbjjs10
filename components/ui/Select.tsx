import React from 'react';
import { controlClass, controlSizeClass } from './fieldStyles';

export interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'size'> {
  size?: 'sm' | 'md';
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ size = 'md', className = '', ...props }, ref) => (
    <select ref={ref} className={`${controlClass} ${controlSizeClass(size as 'sm' | 'md')} ${className}`} {...props} />
  ),
);

Select.displayName = 'Select';
