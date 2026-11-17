import React, { useState } from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import { EmailTemplate } from '../types';
import { renderSample, sanitizeTemplateHtml } from '../../../utils/emailTemplate';
import { Modal } from '../../ui';

interface TemplatePreviewModalProps {
  template: Pick<EmailTemplate, 'subject' | 'bodyHtml'>;
  onClose: () => void;
}

export const TemplatePreviewModal: React.FC<TemplatePreviewModalProps> = ({ template, onClose }) => {
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');
  const body = sanitizeTemplateHtml(renderSample(template.bodyHtml));
  const subject = renderSample(template.subject);
  const toolbar = <div className="flex items-center justify-center gap-2 border-b border-gray-100 p-3 dark:border-slate-700">
    <button type="button" onClick={() => setDevice('desktop')} aria-pressed={device === 'desktop'} className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold ${device === 'desktop' ? 'bg-blue-50 text-cbjjs-blue dark:bg-slate-700 dark:text-blue-300' : 'text-gray-500 hover:bg-gray-50 dark:text-gray-400 dark:hover:bg-slate-700'}`}><Monitor size={15} />Desktop</button>
    <button type="button" onClick={() => setDevice('mobile')} aria-pressed={device === 'mobile'} className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold ${device === 'mobile' ? 'bg-blue-50 text-cbjjs-blue dark:bg-slate-700 dark:text-blue-300' : 'text-gray-500 hover:bg-gray-50 dark:text-gray-400 dark:hover:bg-slate-700'}`}><Smartphone size={15} />Celular</button>
  </div>;

  return (
    <Modal titleId="template-preview-title" title="Prévia do e-mail" description="Exemplo com dados fictícios de um destinatário." maxWidth="4xl" zIndex={1250} onClose={onClose} toolbar={toolbar} bodyClassName="p-4 sm:p-7">
      <p className="mb-4 break-words text-sm text-slate-700 dark:text-gray-200"><strong>Assunto:</strong> {subject || 'Assunto do e-mail'}</p>
      <div className="overflow-auto bg-gray-100 p-3 dark:bg-slate-900 sm:p-6">
        <div className={`mx-auto min-h-72 bg-white p-5 text-slate-700 shadow-sm transition-[width] sm:p-9 ${device === 'mobile' ? 'w-[320px] max-w-[320px]' : 'w-full max-w-[600px]'}`}>
          <div dangerouslySetInnerHTML={{ __html: body }} />
        </div>
      </div>
    </Modal>
  );
};
