import { useEffect, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import {
  Bold,
  Italic,
  Link2,
  List,
  ListOrdered,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-react'
import { cn, withProtocol } from '@/lib/utils'
import { ParagraphFontSize } from '@/lib/tiptapFontSize'
import { useT } from '@/i18n'
import type { MessageKey } from '@/i18n'

const FONT_SIZES: ReadonlyArray<{ value: string; key: MessageKey }> = [
  { value: '', key: 'rich.sizeDefault' },
  { value: '0.85em', key: 'rich.sizeSmall' },
  { value: '0.95em', key: 'rich.sizeCompact' },
  { value: '1.1em', key: 'rich.sizeLarge' },
  { value: '1.25em', key: 'rich.sizeXL' },
  { value: '1.5em', key: 'rich.sizeXXL' },
]

export function RichTextEditor({
  value,
  onChange,
  ariaLabel,
  placeholder,
  demo = false,
}: {
  value: string
  onChange: (html: string) => void
  ariaLabel: string
  placeholder?: string
  /** The content is still the demo's own words: pale, and selected on focus. */
  demo?: boolean
}) {
  const t = useT()
  const resolvedPlaceholder = placeholder ?? t('rich.placeholder')
  const [fontSize, setFontSize] = useState('')
  const demoRef = useRef(demo)
  demoRef.current = demo
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: false,
        blockquote: false,
        codeBlock: false,
        horizontalRule: false,
        link: {
          openOnClick: false,
          autolink: true,
          HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' },
        },
      }),
      ParagraphFontSize,
    ],
    content: value,
    editorProps: {
      attributes: {
        class: 'tiptap',
        'aria-label': ariaLabel,
        'data-placeholder': resolvedPlaceholder,
      },
    },
    onFocus: ({ editor: instance }) => {
      if (!demoRef.current) return
      // A click places the caret after focus fires; selecting on the next tick
      // is what makes the first keystroke replace the demo text whole.
      window.setTimeout(() => {
        if (!instance.isDestroyed) instance.commands.selectAll()
      }, 0)
    },
    onUpdate: ({ editor: instance }) => {
      if (instance.isDestroyed) return
      onChange(instance.getHTML())
    },
  })

  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    if (value !== editor.getHTML()) {
      editor.commands.setContent(value || '', { emitUpdate: false })
    }
  }, [editor, value])

  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    const syncFontSize = () => {
      if (editor.isDestroyed) return
      const current = editor.getAttributes('paragraph').fontSize
      setFontSize(typeof current === 'string' ? current : '')
    }
    syncFontSize()
    editor.on('selectionUpdate', syncFontSize)
    editor.on('transaction', syncFontSize)
    return () => {
      editor.off('selectionUpdate', syncFontSize)
      editor.off('transaction', syncFontSize)
    }
  }, [editor])

  if (!editor || editor.isDestroyed) {
    return <div className="rich-shell rich-content" />
  }

  const setLink = () => {
    const previous = editor.getAttributes('link').href as string | undefined
    const url = window.prompt(t('rich.linkPrompt'), previous ?? 'https://')
    if (url === null) return
    if (!url.trim()) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run()
      return
    }
    editor.chain().focus().extendMarkRange('link').setLink({ href: withProtocol(url.trim()) }).run()
  }

  const applyFontSize = (size: string) => {
    if (size) {
      editor.chain().focus().updateAttributes('paragraph', { fontSize: size }).run()
    } else {
      editor.chain().focus().updateAttributes('paragraph', { fontSize: null }).run()
    }
  }

  return (
    <div
      className={cn('rich-shell', demo && 'is-demo-text')}
      data-demo-field={demo ? 'true' : undefined}
    >
      <div
        className="rich-toolbar"
        role="toolbar"
        aria-label={t('rich.formatting', { label: ariaLabel })}
      >
        <select
          className="rich-size-select"
          aria-label={t('rich.paragraphSize')}
          value={fontSize}
          onChange={(event) => applyFontSize(event.target.value)}
        >
          {FONT_SIZES.map((size) => (
            <option key={size.value || 'default'} value={size.value}>
              {t(size.key)}
            </option>
          ))}
        </select>
        <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
        <button
          type="button"
          className="icon-btn"
          data-active={editor.isActive('bold')}
          aria-label={t('rich.bold')}
          aria-pressed={editor.isActive('bold')}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold size={13} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn"
          data-active={editor.isActive('italic')}
          aria-label={t('rich.italic')}
          aria-pressed={editor.isActive('italic')}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic size={13} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn"
          data-active={editor.isActive('underline')}
          aria-label={t('rich.underline')}
          aria-pressed={editor.isActive('underline')}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
        >
          <UnderlineIcon size={13} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn"
          data-active={editor.isActive('strike')}
          aria-label={t('rich.strike')}
          aria-pressed={editor.isActive('strike')}
          onClick={() => editor.chain().focus().toggleStrike().run()}
        >
          <Strikethrough size={13} aria-hidden="true" />
        </button>
        <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
        <button
          type="button"
          className="icon-btn"
          data-active={editor.isActive('bulletList')}
          aria-label={t('rich.bulletList')}
          aria-pressed={editor.isActive('bulletList')}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <List size={13} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn"
          data-active={editor.isActive('orderedList')}
          aria-label={t('rich.numberedList')}
          aria-pressed={editor.isActive('orderedList')}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered size={13} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn"
          data-active={editor.isActive('link')}
          aria-label={t('rich.addLink')}
          aria-pressed={editor.isActive('link')}
          onClick={setLink}
        >
          <Link2 size={13} aria-hidden="true" />
        </button>
        <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
        <button
          type="button"
          className="icon-btn"
          aria-label={t('rich.clear')}
          onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
        >
          <RemoveFormatting size={13} aria-hidden="true" />
        </button>
        <div className="ml-auto flex items-center gap-0.5">
          <button
            type="button"
            className="icon-btn"
            aria-label={t('rich.undo')}
            disabled={!editor.can().undo()}
            onClick={() => editor.chain().focus().undo().run()}
          >
            <Undo2 size={13} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label={t('rich.redo')}
            disabled={!editor.can().redo()}
            onClick={() => editor.chain().focus().redo().run()}
          >
            <Redo2 size={13} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="rich-content">
        <EditorContent editor={editor} />
      </div>
    </div>
  )
}
