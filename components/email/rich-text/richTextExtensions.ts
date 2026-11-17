import { Extension } from '@tiptap/react';
import Link from '@tiptap/extension-link';

export const EmailTextStyles = Extension.create({
  addGlobalAttributes() {
    return [{
      types: ['paragraph', 'heading', 'image'],
      attributes: {
        style: {
          default: null,
          parseHTML: (element: HTMLElement) => element.getAttribute('style'),
          renderHTML: (attributes: Record<string, unknown>) => attributes.style ? { style: attributes.style as string } : {},
        },
      },
    }];
  },
});

export const EmailLink = Link.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      style: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('style'),
        renderHTML: (attributes: Record<string, unknown>) => attributes.style ? { style: attributes.style as string } : {},
      },
    };
  },
}).configure({ openOnClick: false });
