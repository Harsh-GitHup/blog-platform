// components/Editor.tsx
"use client"

import { useEditor, EditorContent, type Editor as TiptapEditor } from "@tiptap/react"
import { useMemo, useState } from "react"
import StarterKit from "@tiptap/starter-kit"
import Link from "@tiptap/extension-link"
import Image from "@tiptap/extension-image"
import {
    Bold,
    Italic,
    List,
    ListOrdered,
    Quote,
    Heading1,
    Heading2,
    Code,
    Undo,
    Redo,
} from "lucide-react"

interface EditorProps {
    onChange: (content: string) => void
    initialContent?: string
}

const MenuBar = ({ editor }: { editor: TiptapEditor | null }) => {
    if (!editor) return null

    const btnClass = (active: boolean) =>
        `h-8 w-8 inline-flex items-center justify-center rounded-md transition-colors ${
            active
                ? "bg-primary/15 text-primary"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
        }`

    return (
        <div className="sticky top-20 z-20 rounded-t-xl border-b border-border/60 p-2 flex flex-wrap items-center gap-1 bg-muted/50 backdrop-blur-md">
            <button
                type="button"
                aria-label="Bold"
                onClick={() => editor.chain().focus().toggleBold().run()}
                className={btnClass(editor.isActive("bold"))}
            >
                <Bold size={16} strokeWidth={1.75} />
            </button>
            <button
                type="button"
                aria-label="Italic"
                onClick={() => editor.chain().focus().toggleItalic().run()}
                className={btnClass(editor.isActive("italic"))}
            >
                <Italic size={16} strokeWidth={1.75} />
            </button>
            <button
                type="button"
                aria-label="Heading 1"
                onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
                className={btnClass(editor.isActive("heading", { level: 1 }))}
            >
                <Heading1 size={16} strokeWidth={1.75} />
            </button>
            <button
                type="button"
                aria-label="Heading 2"
                onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
                className={btnClass(editor.isActive("heading", { level: 2 }))}
            >
                <Heading2 size={16} strokeWidth={1.75} />
            </button>
            <button
                type="button"
                aria-label="Bullet list"
                onClick={() => editor.chain().focus().toggleBulletList().run()}
                className={btnClass(editor.isActive("bulletList"))}
            >
                <List size={16} strokeWidth={1.75} />
            </button>
            <button
                type="button"
                aria-label="Ordered list"
                onClick={() => editor.chain().focus().toggleOrderedList().run()}
                className={btnClass(editor.isActive("orderedList"))}
            >
                <ListOrdered size={16} strokeWidth={1.75} />
            </button>
            <button
                type="button"
                aria-label="Blockquote"
                onClick={() => editor.chain().focus().toggleBlockquote().run()}
                className={btnClass(editor.isActive("blockquote"))}
            >
                <Quote size={16} strokeWidth={1.75} />
            </button>
            <button
                type="button"
                aria-label="Code block"
                onClick={() => editor.chain().focus().toggleCodeBlock().run()}
                className={btnClass(editor.isActive("codeBlock"))}
            >
                <Code size={16} strokeWidth={1.75} />
            </button>
            <div className="w-px h-5 bg-border mx-1" aria-hidden="true" />
            <button
                type="button"
                aria-label="Undo"
                onClick={() => editor.chain().focus().undo().run()}
                className={btnClass(false)}
            >
                <Undo size={16} strokeWidth={1.75} />
            </button>
            <button
                type="button"
                aria-label="Redo"
                onClick={() => editor.chain().focus().redo().run()}
                className={btnClass(false)}
            >
                <Redo size={16} strokeWidth={1.75} />
            </button>
        </div>
    )
}

export default function Editor({ onChange, initialContent }: EditorProps) {
    const [wordCount, setWordCount] = useState(() => {
        const text = (initialContent || "").replace(/<[^>]*>/g, " ").trim()
        return text ? text.split(/\s+/).length : 0
    })
    const extensions = useMemo(
        () => [StarterKit.configure({ link: false }), Link.configure({ openOnClick: false }), Image],
        []
    )

    const editor = useEditor({
        extensions,
        content: initialContent || "",
        immediatelyRender: false,
        onUpdate: ({ editor }) => {
            onChange(editor.getHTML())
            const text = editor.getText().trim()
            setWordCount(text ? text.split(/\s+/).length : 0)
        },
        editorProps: {
            attributes: {
                class: "prose dark:prose-invert max-w-none p-5 min-h-[320px] focus:outline-none",
            },
        },
    })

    const estimatedMinutes = Math.max(1, Math.ceil(wordCount / 200))

    return (
        <div className="rounded-xl border border-input bg-background/50 overflow-x-clip focus-within:ring-2 focus-within:ring-ring transition-all">
            <MenuBar editor={editor} />
            <EditorContent editor={editor} />
            <div className="px-4 py-2 rounded-b-xl border-t border-border/50 bg-muted/30 text-xs text-muted-foreground flex items-center justify-between tabular-nums">
                <span>{wordCount} {wordCount === 1 ? "word" : "words"}</span>
                <span>~{estimatedMinutes} min read</span>
            </div>
        </div>
    )
}
