import type React from 'react';
import { X } from 'lucide-react';
import { IconButton } from './IconButton';

export interface ModalProps {
  titleId: string;
  title: string;
  description?: string;
  onClose: () => void;
  closeDisabled?: boolean;
  maxWidth?: 'lg' | 'xl' | '3xl' | '4xl';
  zIndex?: number;
  onBackdropClose?: boolean;
  onSubmit?: (event: React.FormEvent<HTMLFormElement>) => void;
  toolbar?: React.ReactNode;
  footer?: React.ReactNode;
  bodyClassName?: string;
  children: React.ReactNode;
}

const widthClasses = {
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '3xl': 'max-w-3xl',
  '4xl': 'max-w-4xl',
};

export function Modal({
  titleId,
  title,
  description,
  onClose,
  closeDisabled = false,
  maxWidth = '3xl',
  zIndex = 1100,
  onBackdropClose = true,
  onSubmit,
  toolbar,
  footer,
  bodyClassName = 'p-5 sm:p-6',
  children,
}: ModalProps) {
  const bodyContent = (
    <>
      {children}
      {onSubmit && footer && (
        <footer className="sticky bottom-0 flex flex-col-reverse gap-3 border-t border-gray-100 bg-white p-4 dark:border-slate-700 dark:bg-slate-800 sm:flex-row sm:justify-end sm:px-6">
          {footer}
        </footer>
      )}
    </>
  );

  return (
    <div
      className="fixed inset-0 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-sm sm:p-5"
      style={{ zIndex }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && onBackdropClose && !closeDisabled) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`flex max-h-[95vh] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl dark:bg-slate-800 ${widthClasses[maxWidth]}`}
      >
        <header className="flex items-start justify-between gap-4 border-b border-gray-100 p-5 dark:border-slate-700 sm:p-6">
          <div>
            <h2 id={titleId} className="text-lg font-black text-slate-800 dark:text-white">{title}</h2>
            {description && <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">{description}</p>}
          </div>
          <IconButton icon={X} tone="neutral" label="Fechar" disabled={closeDisabled} onClick={onClose} />
        </header>
        {toolbar}
        {onSubmit ? (
          <form onSubmit={onSubmit} className={`min-h-0 flex-1 overflow-y-auto ${bodyClassName}`}>
            {bodyContent}
          </form>
        ) : (
          <>
            <div className={`min-h-0 flex-1 overflow-y-auto ${bodyClassName}`}>{children}</div>
            {footer && (
              <footer className="sticky bottom-0 flex flex-col-reverse gap-3 border-t border-gray-100 bg-white p-4 dark:border-slate-700 dark:bg-slate-800 sm:flex-row sm:justify-end sm:px-6">
                {footer}
              </footer>
            )}
          </>
        )}
      </section>
    </div>
  );
}
