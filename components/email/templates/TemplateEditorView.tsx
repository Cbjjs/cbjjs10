import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Eye, Send, Sparkles } from 'lucide-react';
import { EmailTemplate } from '../types';
import { EMAIL_TEMPLATE_VARIABLES, DEFAULT_TEMPLATE_BODY, sanitizeTemplateHtml } from '../../../utils/emailTemplate';
import { RichTextEditor, RichTextEditorHandle } from '../rich-text/RichTextEditor';
import { TemplatePreviewModal } from './TemplatePreviewModal';
import { TestSendModal } from './TestSendModal';
import { ConfirmationModal } from '../../ConfirmationModal';
import { useToast } from '../../../context/ToastContext';
import { Button, Field, Input } from '../../ui';

interface TemplateEditorViewProps {
  template: EmailTemplate | null;
  isSaving: boolean;
  onSave: (input: { id?: string; name: string; subject: string; bodyHtml: string }) => Promise<{ error: string | null }>;
  onBack: () => void;
}

export const TemplateEditorView: React.FC<TemplateEditorViewProps> = ({ template, isSaving, onSave, onBack }) => {
  const initialName = template?.name || '';
  const initialSubject = template?.subject || '';
  const initialBody = sanitizeTemplateHtml(template?.bodyHtml || DEFAULT_TEMPLATE_BODY);
  const initial = useRef({ name: initialName, subject: initialSubject, bodyHtml: initialBody });
  const [name, setName] = useState(initialName);
  const [subject, setSubject] = useState(initialSubject);
  const [bodyHtml, setBodyHtml] = useState(initialBody);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [testOpen, setTestOpen] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const editorRef = useRef<RichTextEditorHandle>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const subjectRef = useRef<HTMLInputElement>(null);
  const { addToast } = useToast();
  const dirty = name !== initial.current.name || subject !== initial.current.subject || bodyHtml !== initial.current.bodyHtml;
  const previewTemplate = useMemo(() => ({ subject, bodyHtml }), [subject, bodyHtml]);

  const save = async () => {
    if (!name.trim()) {
      addToast('error', 'O nome do template é obrigatório.');
      nameRef.current?.focus();
      return;
    }
    if (!subject.trim()) {
      addToast('error', 'O assunto do e-mail é obrigatório.');
      subjectRef.current?.focus();
      return;
    }
    const result = await onSave({ id: template?.id, name, subject, bodyHtml });
    if (result.error) {
      addToast('error', result.error);
      return;
    }
    addToast('success', 'Template salvo com sucesso.');
    onBack();
  };

  const leave = () => {
    if (dirty) setConfirmDiscard(true);
    else onBack();
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <button type="button" onClick={leave} className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-gray-500 transition hover:text-cbjjs-blue dark:text-gray-400 dark:hover:text-blue-300"><ArrowLeft size={17} />Voltar para templates</button>
          <h1 className="text-2xl font-black tracking-tight text-slate-800 dark:text-white">{template ? 'Editar template' : 'Novo template'}</h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">Uma boa mensagem começa com um bom layout.</p>
        </div>
        <div className="flex flex-wrap gap-2 sm:justify-end">
          <Button {...{ onClick: () => setTestOpen(true) }} variant="secondary" icon={Send}>Enviar teste</Button>
          <Button {...{ onClick: () => setPreviewOpen(true) }} variant="secondary" icon={Eye}>Prévia</Button>
          <Button {...{ onClick: () => void save() }} icon={Check} isLoading={isSaving}>{isSaving ? 'Salvando...' : 'Salvar template'}</Button>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_285px]">
        <div className="min-w-0 space-y-5">
          <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800 sm:p-7">
            <h2 className="text-base font-black text-slate-800 dark:text-white">Informações do template</h2>
            <div className="mt-5 grid grid-cols-1 gap-4">
              <Field label="Nome do template" required><Input ref={nameRef} required value={name} onChange={event => setName(event.target.value)} placeholder="Ex.: Boas-vindas aos atletas" /></Field>
              <Field label="Assunto do e-mail" required><Input ref={subjectRef} required value={subject} onChange={event => setSubject(event.target.value)} placeholder="O que o destinatário verá na caixa de entrada" /></Field>
            </div>
          </section>
          <RichTextEditor ref={editorRef} value={bodyHtml} onChange={setBodyHtml} />
        </div>

        <aside className="space-y-5">
          <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800 sm:p-6">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-cbjjs-blue dark:bg-slate-700 dark:text-blue-300"><Sparkles size={20} /></div>
            <h2 className="text-base font-black text-slate-800 dark:text-white">Variáveis dinâmicas</h2>
            <p className="mt-2 text-xs leading-relaxed text-gray-500 dark:text-gray-400">Clique para inserir uma variável na posição atual do cursor no editor.</p>
            <div className="mt-4 space-y-2">
              {EMAIL_TEMPLATE_VARIABLES.map(variable => <button key={variable.token} type="button" onClick={() => editorRef.current?.insertContent(variable.token)} className="w-full rounded-xl border border-gray-100 bg-gray-50 p-3 text-left transition hover:border-blue-200 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-slate-600 dark:hover:bg-slate-700"><code className="rounded-md bg-blue-50 px-2 py-1 text-[11px] font-bold text-cbjjs-blue dark:bg-slate-700 dark:text-blue-300">{variable.token}</code><span className="mt-2 block text-xs font-semibold text-slate-700 dark:text-gray-200">{variable.label}</span></button>)}
            </div>
            <p className="mt-4 text-[11px] leading-relaxed text-gray-400 dark:text-gray-500">As variáveis serão substituídas pelos dados de cada destinatário.</p>
          </section>
          <section className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm dark:border-slate-700 dark:bg-slate-800 sm:p-6">
            <h2 className="text-sm font-black text-slate-800 dark:text-white">Dicas de edição</h2>
            <div className="mt-4 space-y-3 text-xs leading-relaxed text-gray-500 dark:text-gray-400"><p>Use títulos para organizar a mensagem e parágrafos curtos para facilitar a leitura.</p><p>Insira imagens e um botão para destacar a ação principal.</p><p>Confira a prévia em desktop e celular antes de salvar.</p></div>
          </section>
        </aside>
      </div>
      {previewOpen && <TemplatePreviewModal template={previewTemplate} onClose={() => setPreviewOpen(false)} />}
      {testOpen && <TestSendModal template={previewTemplate} onClose={() => setTestOpen(false)} />}
      <ConfirmationModal isOpen={confirmDiscard} onClose={() => setConfirmDiscard(false)} onConfirm={() => { setConfirmDiscard(false); onBack(); }} title="Descartar alterações?" message="Você possui alterações que ainda não foram salvas. Ao sair, essas alterações serão perdidas." confirmText="Sair sem salvar" variant="danger" />
    </div>
  );
};
