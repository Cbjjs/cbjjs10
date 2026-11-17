import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import Image from '@tiptap/extension-image';
import TextAlign from '@tiptap/extension-text-align';
import { sanitizeTemplateHtml } from '../../../utils/emailTemplate';
import { EmailLink, EmailTextStyles } from './richTextExtensions';
import { RichTextInsertDialog } from './RichTextInsertDialog';
import { RichTextToolbar } from './RichTextToolbar';

export interface RichTextEditorHandle {
  insertContent: (content: string) => void;
}

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
}

type InsertDialog = 'image' | 'button' | null;

export const RichTextEditor = forwardRef<RichTextEditorHandle, RichTextEditorProps>(({ value, onChange }, ref) => {
  const [htmlMode, setHtmlMode] = useState(false);
  const [htmlSource, setHtmlSource] = useState('');
  const [dialog, setDialog] = useState<InsertDialog>(null);
  const [dialogReset, setDialogReset] = useState(0);
  const htmlTextarea = useRef<HTMLTextAreaElement>(null);
  const lastEmitted = useRef<string | null>(null);

  const editor = useEditor({
    extensions: [StarterKit, EmailTextStyles, Underline, EmailLink, Image.configure({ allowBase64: false }), TextAlign.configure({ types: ['heading', 'paragraph'] })],
    content: sanitizeTemplateHtml(value),
    editorProps: {
      attributes: {
        class: 'tiptap min-h-[440px] w-full max-w-[600px] mx-auto bg-white px-6 py-8 text-sm leading-7 text-slate-700 outline-none sm:px-9',
        'aria-label': 'Conteúdo visual do e-mail',
      },
    },
    onUpdate: ({ editor: current }) => {
      const html = current.getHTML();
      lastEmitted.current = html;
      onChange(html);
    },
  });

  useEffect(() => {
    if (!editor || htmlMode || value === lastEmitted.current) return;
    const clean = sanitizeTemplateHtml(value);
    if (editor.getHTML() !== clean) editor.commands.setContent(clean, false);
  }, [editor, htmlMode, value]);

  useImperativeHandle(ref, () => ({
    insertContent: content => {
      if (htmlMode) {
        const textarea = htmlTextarea.current;
        if (!textarea) return;
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const next = `${htmlSource.slice(0, start)}${content}${htmlSource.slice(end)}`;
        setHtmlSource(next);
        onChange(next);
        requestAnimationFrame(() => {
          textarea.focus();
          textarea.setSelectionRange(start + content.length, start + content.length);
        });
      } else {
        editor?.chain().focus().insertContent(content).run();
      }
    },
  }), [editor, htmlMode, htmlSource, onChange]);

  const switchMode = (toHtml: boolean) => {
    if (toHtml === htmlMode) return;
    if (toHtml) setHtmlSource(editor?.getHTML() || '');
    else editor?.commands.setContent(sanitizeTemplateHtml(htmlSource), true);
    setHtmlMode(toHtml);
  };

  const openDialog = (nextDialog: Exclude<InsertDialog, null>) => {
    setDialog(nextDialog);
    setDialogReset(value => value + 1);
  };

  const insertContent = (content: string) => {
    if (htmlMode && htmlTextarea.current) {
      const textarea = htmlTextarea.current;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const next = `${htmlSource.slice(0, start)}${content}${htmlSource.slice(end)}`;
      setHtmlSource(next);
      onChange(next);
    } else editor?.chain().focus().insertContent(content).run();
  };

  return <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white dark:border-slate-700 dark:bg-slate-800">
    <RichTextToolbar editor={editor} htmlMode={htmlMode} switchMode={switchMode} onOpenDialog={openDialog} />
    <textarea ref={htmlTextarea} value={htmlSource} onChange={event => { setHtmlSource(event.target.value); onChange(event.target.value); }} aria-label="Código HTML do template" className={`min-h-[520px] w-full resize-y border-0 bg-white p-5 font-mono text-xs leading-6 text-slate-800 outline-none focus:ring-0 dark:bg-slate-900 dark:text-gray-100 sm:p-7 ${htmlMode ? '' : 'hidden'}`} />
    <div className={`max-h-[720px] min-h-[500px] overflow-auto bg-gray-100 p-3 dark:bg-slate-900 sm:p-7 ${htmlMode ? 'hidden' : ''}`}>
      <div className="mx-auto min-h-[470px] max-w-[600px] border border-gray-200 bg-white shadow-sm [&_.tiptap_h1]:mb-4 [&_.tiptap_h1]:text-2xl [&_.tiptap_h1]:font-bold [&_.tiptap_h2]:mb-3 [&_.tiptap_h2]:text-xl [&_.tiptap_h2]:font-bold [&_.tiptap_p]:my-3 [&_.tiptap_ul]:list-disc [&_.tiptap_ul]:pl-6 [&_.tiptap_ol]:list-decimal [&_.tiptap_ol]:pl-6 [&_.tiptap_img]:mx-auto [&_.tiptap_img]:max-w-full">
        <EditorContent editor={editor} />
      </div>
    </div>
    <div className="flex flex-wrap justify-between gap-2 border-t border-gray-100 px-4 py-3 text-[10px] text-gray-400 dark:border-slate-700"><span>{htmlMode ? 'Alterne para o editor visual para aplicar a sanitização.' : 'Selecione um texto para formatar'}</span><span>Layout de e-mail · largura máxima de 600 px</span></div>
    <RichTextInsertDialog dialog={dialog} onClose={() => setDialog(null)} onInsert={insertContent} resetKey={dialogReset} />
  </div>;
});

RichTextEditor.displayName = 'RichTextEditor';
