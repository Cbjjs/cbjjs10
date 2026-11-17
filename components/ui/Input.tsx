import React from 'react';
import { controlClass, controlSizeClass } from './fieldStyles';

export interface InputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  size?: 'sm' | 'md';
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ size = 'md', className = '', ...props }, ref) => (
    <input ref={ref} className={`${controlClass} ${controlSizeClass(size as 'sm' | 'md')} ${className}`} {...props} />
  ),
);

Input.displayName = 'Input';
