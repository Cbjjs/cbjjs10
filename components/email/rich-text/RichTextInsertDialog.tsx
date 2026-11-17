import React, { useEffect, useRef, useState } from 'react';
import { useToast } from '../../../context/ToastContext';
import { Field, Input, Modal } from '../../ui';
import { escapeHtml, validWebUrl } from './richTextUtils';
import { useEmailImageUpload } from './useEmailImageUpload';

type InsertDialog = 'image' | 'button' | null;

interface RichTextInsertDialogProps {
  dialog: InsertDialog;
  onClose: () => void;
  onInsert: (html: string) => void;
  resetKey: number;
}

export function RichTextInsertDialog({ dialog, onClose, onInsert, resetKey }: RichTextInsertDialogProps) {
  const { addToast } = useToast();
  const [altText, setAltText] = useState('');
  const [url, setUrl] = useState('');
  const [buttonText, setButtonText] = useState('Saiba mais');
  const fileInput = useRef<HTMLInputElement>(null);
  const { uploadImage, uploading } = useEmailImageUpload(message => addToast('error', message));

  useEffect(() => {
    if (dialog === 'image') {
      setUrl('');
      setAltText('');
    } else if (dialog === 'button') {
      setUrl('');
      setButtonText('Saiba mais');
    }
  }, [dialog, resetKey]);

  if (!dialog) return null;

  const insertImage = async () => {
    let imageUrl = url.trim();
    const file = fileInput.current?.files?.[0];
    if (file) {
      const uploadedUrl = await uploadImage(file);
      if (!uploadedUrl) return;
      imageUrl = uploadedUrl;
    }
    if (!validWebUrl(imageUrl)) {
      addToast('error', 'Informe uma URL válida começando com http:// ou https://.');
      return;
    }
    onInsert(`<img src="${escapeHtml(imageUrl)}" alt="${escapeHtml(altText)}" style="display:block;max-width:100%;height:auto;border-radius:8px;margin:16px auto;">`);
    onClose();
    setUrl('');
    setAltText('');
  };

  const insertButton = () => {
    if (!validWebUrl(url.trim())) {
      addToast('error', 'Informe uma URL válida começando com http:// ou https://.');
      return;
    }
    const safeText = buttonText.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] || character);
    onInsert(`<a href="${escapeHtml(url.trim())}" style="display:inline-block;background:#233e90;color:#ffffff;padding:12px 25px;border-radius:8px;text-decoration:none;font-weight:600;">${safeText}</a>`);
    onClose();
    setUrl('');
  };

  return <Modal titleId="insert-dialog-title" title={dialog === 'image' ? 'Inserir imagem' : 'Inserir botão'} description="Adicione um elemento ao conteúdo do e-mail." maxWidth="lg" zIndex={1300} onClose={onClose} closeDisabled={uploading}>
    {dialog === 'image' ? <>
      <div className="mb-4"><Field label="Texto alternativo"><Input value={altText} onChange={event => setAltText(event.target.value)} className="mt-2 mb-0" /></Field></div>
      <div className="mb-4"><Field label="URL da imagem"><Input value={url} onChange={event => setUrl(event.target.value)} placeholder="https://" className="mt-2 mb-0" /></Field></div>
      <div><Field label="Ou escolha um arquivo"><Input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="mt-2 text-xs" /></Field><p className="mt-2 text-xs text-gray-400 dark:text-gray-500">PNG, JPEG, WebP ou GIF.</p></div>
    </> : <>
      <div className="mb-4"><Field label="Texto do botão"><Input value={buttonText} onChange={event => setButtonText(event.target.value)} className="mt-2 mb-0" /></Field></div>
      <Field label="URL de destino"><Input value={url} onChange={event => setUrl(event.target.value)} placeholder="https://" className="mt-2 mb-0" /></Field>
    </>}
    <div className="mt-6 flex justify-end gap-3"><button type="button" onClick={onClose} disabled={uploading} className="rounded-xl border border-gray-200 px-4 py-2.5 text-sm font-bold text-gray-600 dark:border-slate-700 dark:text-gray-300">Cancelar</button><button type="button" onClick={dialog === 'image' ? insertImage : insertButton} disabled={uploading} className="rounded-xl bg-cbjjs-blue px-5 py-2.5 text-sm font-bold text-white disabled:opacity-60">{uploading ? 'Enviando...' : 'Inserir'}</button></div>
  </Modal>;
}
