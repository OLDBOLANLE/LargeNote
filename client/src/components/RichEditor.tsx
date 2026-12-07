import { useEffect } from 'react';
import { useEditor, EditorContent } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
export default function RichEditor({
  value,
  onChange,
  editable = true,
}: {
  value: string;
  onChange: (value: string) => void;
  editable?: boolean;
}) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: value,
    editable,
    shouldRerenderOnTransaction: true,
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });
  useEffect(() => {
    if (editor && editor.getHTML() !== value)
      editor.commands.setContent(value, { emitUpdate: false });
  }, [value, editor]);
  useEffect(() => {
    editor?.setEditable(editable);
  }, [editable, editor]);
  if (!editor) return <p>Loading editor…</p>;
  const controls = [
    {
      label: 'Bold',
      active: editor.isActive('bold'),
      run: () => editor.chain().focus().toggleBold().run(),
    },
    {
      label: 'Italic',
      active: editor.isActive('italic'),
      run: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      label: 'Heading',
      active: editor.isActive('heading', { level: 2 }),
      run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      label: 'Bullets',
      active: editor.isActive('bulletList'),
      run: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      label: 'Numbered list',
      active: editor.isActive('orderedList'),
      run: () => editor.chain().focus().toggleOrderedList().run(),
    },
    {
      label: 'Quote',
      active: editor.isActive('blockquote'),
      run: () => editor.chain().focus().toggleBlockquote().run(),
    },
    {
      label: 'Code',
      active: editor.isActive('codeBlock'),
      run: () => editor.chain().focus().toggleCodeBlock().run(),
    },
    { label: 'Undo', active: false, run: () => editor.chain().focus().undo().run() },
    { label: 'Redo', active: false, run: () => editor.chain().focus().redo().run() },
  ];
  return (
    <div className="rich-editor">
      {editable && (
        <div className="editor-toolbar" role="toolbar" aria-label="Text formatting">
          {controls.map((c) => (
            <button
              type="button"
              className={c.active ? 'active' : 'ghost'}
              aria-pressed={c.active}
              key={c.label}
              onClick={c.run}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}
      <EditorContent editor={editor} />
    </div>
  );
}
