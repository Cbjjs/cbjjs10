import React, { useEffect, useState } from 'react';
import { EmailSuppressionReason } from '../types';
import { Button, Field, Input, Modal, Notice, Select, Textarea } from '../../ui';

interface AddSuppressionModalProps {
  onClose: () => void;
  onSubmit: (input: { email: string; reason: EmailSuppressionReason; notes: string }) => Promise<string | null>;
}

const emailShape = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const AddSuppressionModal: React.FC<AddSuppressionModalProps> = ({ onClose, onSubmit }) => {
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState<EmailSuppressionReason>('MANUAL');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSubmitting, onClose]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedEmail = email.trim().toLowerCase();
    if (!emailShape.test(normalizedEmail)) {
      setError('Informe um endereço de e-mail válido.');
      return;
    }
    setError(null);
    setIsSubmitting(true);
    try {
      const message = await onSubmit({ email: normalizedEmail, reason, notes });
      if (message) setError(message);
      else onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal titleId="add-suppression-title" title="Adicionar e-mail à lista" description="Endereços nesta lista deixam de receber todos os e-mails de campanha." maxWidth="lg" zIndex={1100} onClose={onClose} closeDisabled={isSubmitting} onSubmit={event => void handleSubmit(event)} bodyClassName="space-y-5 p-5 sm:p-6">
      <Field size="sm" label="E-mail"><Input autoFocus required type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="nome@dominio.tld" aria-label="E-mail" /></Field>
      <Field size="sm" label="Motivo"><Select value={reason} onChange={event => setReason(event.target.value as EmailSuppressionReason)}><option value="MANUAL">Adicionado manualmente</option><option value="UNSUBSCRIBE">Descadastro</option><option value="BOUNCE">E-mail inválido</option><option value="COMPLAINT">Marcado como spam</option></Select></Field>
      <Field size="sm" label={< >Observação <span className="font-normal text-gray-400 dark:text-gray-500">(opcional)</span></>}><Textarea rows={3} value={notes} onChange={event => setNotes(event.target.value)} /></Field>
      {error && <Notice tone="error" role="alert">{error}</Notice>}
      <div className="flex justify-end gap-3 border-t border-gray-100 pt-4 dark:border-slate-700">
        <Button {...{ type: 'button', onClick: onClose }} variant="secondary" disabled={isSubmitting}>Cancelar</Button>
        <Button {...{ type: 'submit' }} isLoading={isSubmitting}>Adicionar</Button>
      </div>
    </Modal>
  );
};
