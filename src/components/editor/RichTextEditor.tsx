import { useEffect, useState } from 'react'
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
import { withProtocol } from '@/lib/utils'
import { ParagraphFontSize } from '@/lib/tiptapFontSize'

const FONT_SIZES = [
  { value: '', label: 'Default' },
  { value: '0.85em', label: 'Small' },
  { value: '0.95em', label: 'Compact' },
  { value: '1.1em', label: 'Large' },
  { value: '1.25em', label: 'XL' },
  { value: '1.5em', label: 'XXL' },
] as const

export function RichTextEditor({
  value,
  onChange,
  ariaLabel,
  placeholder = 'Write a short paragraph or bullet list…',
}: {
  value: string
  onChange: (html: string) => void
  ariaLabel: string
  placeholder?: string
}) {
  const [fontSize, setFontSize] = useState('')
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
        'data-placeholder': placeholder,
      },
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
    const url = window.prompt('Link URL', previous ?? 'https://')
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
    <div className="rich-shell">
      <div className="rich-toolbar" role="toolbar" aria-label={`${ariaLabel} formatting`}>
        <select
          className="rich-size-select"
          aria-label="Paragraph text size"
          value={fontSize}
          onChange={(event) => applyFontSize(event.target.value)}
        >
          {FONT_SIZES.map((size) => (
            <option key={size.value || 'default'} value={size.value}>
              {size.label}
            </option>
          ))}
        </select>
        <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
        <button
          type="button"
          className="icon-btn"
          data-active={editor.isActive('bold')}
          aria-label="Bold"
          aria-pressed={editor.isActive('bold')}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold size={13} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn"
          data-active={editor.isActive('italic')}
          aria-label="Italic"
          aria-pressed={editor.isActive('italic')}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic size={13} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn"
          data-active={editor.isActive('underline')}
          aria-label="Underline"
          aria-pressed={editor.isActive('underline')}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
        >
          <UnderlineIcon size={13} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn"
          data-active={editor.isActive('strike')}
          aria-label="Strikethrough"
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
          aria-label="Bullet list"
          aria-pressed={editor.isActive('bulletList')}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <List size={13} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn"
          data-active={editor.isActive('orderedList')}
          aria-label="Numbered list"
          aria-pressed={editor.isActive('orderedList')}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered size={13} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="icon-btn"
          data-active={editor.isActive('link')}
          aria-label="Add or edit link"
          aria-pressed={editor.isActive('link')}
          onClick={setLink}
        >
          <Link2 size={13} aria-hidden="true" />
        </button>
        <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
        <button
          type="button"
          className="icon-btn"
          aria-label="Clear formatting"
          onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
        >
          <RemoveFormatting size={13} aria-hidden="true" />
        </button>
        <div className="ml-auto flex items-center gap-0.5">
          <button
            type="button"
            className="icon-btn"
            aria-label="Undo"
            disabled={!editor.can().undo()}
            onClick={() => editor.chain().focus().undo().run()}
          >
            <Undo2 size={13} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Redo"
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
