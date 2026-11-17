import React from 'react';
import { controlClass, controlSizeClass } from './fieldStyles';

export interface TextareaProps extends Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, 'size'> {
  size?: 'sm' | 'md';
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ size = 'md', className = '', ...props }, ref) => (
    <textarea ref={ref} className={`${controlClass} ${controlSizeClass(size as 'sm' | 'md')} resize-y ${className}`} {...props} />
  ),
);

Textarea.displayName = 'Textarea';
