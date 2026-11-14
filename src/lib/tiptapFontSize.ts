import { Extension } from '@tiptap/core'

/**
 * Adds a paragraph-level `fontSize` attribute. It is stored as inline CSS on the
 * paragraph, so a single paragraph can be made larger or smaller without touching
 * the global resume font size.
 */
export const ParagraphFontSize = Extension.create({
  name: 'paragraphFontSize',
  addGlobalAttributes() {
    return [
      {
        types: ['paragraph'],
        attributes: {
          fontSize: {
            default: null,
            parseHTML: (element) => (element as HTMLElement).style.fontSize || null,
            renderHTML: (attributes) => {
              if (!attributes.fontSize) return {}
              return { style: `font-size: ${attributes.fontSize}` }
            },
          },
        },
      },
    ]
  },
})
