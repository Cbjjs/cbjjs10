import React from 'react';
import { Editor } from '@tiptap/react';
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Code2, Heading1, Heading2, ImagePlus, Italic, Link2, List, Pilcrow, Underline as UnderlineIcon } from 'lucide-react';

type InsertDialog = 'image' | 'button';

interface RichTextToolbarProps {
  editor: Editor | null;
  htmlMode: boolean;
  switchMode: (toHtml: boolean) => void;
  onOpenDialog: (dialog: InsertDialog) => void;
}

export function RichTextToolbar({ editor, htmlMode, switchMode, onOpenDialog }: RichTextToolbarProps) {
  const toolbarButton = (label: string, active: boolean, action: () => void, Icon: React.ElementType) => (
    <button type="button" title={label} aria-label={label} aria-pressed={active} onClick={action} className={`rounded-lg p-2 transition ${active ? 'bg-blue-100 text-cbjjs-blue dark:bg-slate-600 dark:text-blue-300' : 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-slate-700'}`}><Icon size={16} /></button>
  );

  return <>
    <div className="flex flex-wrap items-center gap-1 border-b border-gray-100 p-3 dark:border-slate-700">
      <button type="button" onClick={() => switchMode(false)} className={`rounded-lg px-3 py-2 text-xs font-bold ${!htmlMode ? 'bg-blue-50 text-cbjjs-blue dark:bg-slate-700 dark:text-blue-300' : 'text-gray-500 hover:bg-gray-50 dark:text-gray-400 dark:hover:bg-slate-700'}`}>Editor visual</button>
      <button type="button" onClick={() => switchMode(true)} className={`rounded-lg px-3 py-2 text-xs font-bold ${htmlMode ? 'bg-blue-50 text-cbjjs-blue dark:bg-slate-700 dark:text-blue-300' : 'text-gray-500 hover:bg-gray-50 dark:text-gray-400 dark:hover:bg-slate-700'}`}><Code2 size={14} className="mr-1 inline" />Código HTML</button>
      <span className="ml-auto hidden text-[10px] text-gray-400 sm:block">Conteúdo · 600 px</span>
    </div>
    {!htmlMode && <div className="flex flex-wrap items-center gap-1 border-b border-gray-100 bg-gray-50 p-2 dark:border-slate-700 dark:bg-slate-900/50">
      {editor && toolbarButton('Negrito', editor.isActive('bold'), () => editor.chain().focus().toggleBold().run(), Bold)}
      {editor && toolbarButton('Itálico', editor.isActive('italic'), () => editor.chain().focus().toggleItalic().run(), Italic)}
      {editor && toolbarButton('Sublinhado', editor.isActive('underline'), () => editor.chain().focus().toggleUnderline().run(), UnderlineIcon)}
      <span className="mx-1 h-5 w-px bg-gray-200 dark:bg-slate-700" />
      {editor && toolbarButton('Título H1', editor.isActive('heading', { level: 1 }), () => editor.chain().focus().toggleHeading({ level: 1 }).run(), Heading1)}
      {editor && toolbarButton('Título H2', editor.isActive('heading', { level: 2 }), () => editor.chain().focus().toggleHeading({ level: 2 }).run(), Heading2)}
      {editor && toolbarButton('Parágrafo', editor.isActive('paragraph'), () => editor.chain().focus().setParagraph().run(), Pilcrow)}
      {editor && toolbarButton('Lista com marcadores', editor.isActive('bulletList'), () => editor.chain().focus().toggleBulletList().run(), List)}
      {editor && toolbarButton('Alinhar à esquerda', editor.isActive({ textAlign: 'left' }), () => editor.chain().focus().setTextAlign('left').run(), AlignLeft)}
      {editor && toolbarButton('Centralizar', editor.isActive({ textAlign: 'center' }), () => editor.chain().focus().setTextAlign('center').run(), AlignCenter)}
      {editor && toolbarButton('Alinhar à direita', editor.isActive({ textAlign: 'right' }), () => editor.chain().focus().setTextAlign('right').run(), AlignRight)}
      {editor && toolbarButton('Justificar', editor.isActive({ textAlign: 'justify' }), () => editor.chain().focus().setTextAlign('justify').run(), AlignJustify)}
      <span className="mx-1 h-5 w-px bg-gray-200 dark:bg-slate-700" />
      <button type="button" onClick={() => onOpenDialog('image')} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-slate-700"><ImagePlus size={15} />Imagem</button>
      <button type="button" onClick={() => onOpenDialog('button')} className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-slate-700"><Link2 size={15} />Botão</button>
    </div>}
  </>;
}
