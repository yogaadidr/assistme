import { TaskItem, TaskList } from '@tiptap/extension-list';
import { TableKit } from '@tiptap/extension-table';
import { Markdown as MarkdownText } from '@tiptap/markdown';
import { type Editor, EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Button } from '@idds/react';
import { webAddress } from '../shared/schemas';
import { Markdown } from './Markdown';
import type { ToolName, VisualTools } from './MarkdownEditor';
import { Dialog, TextInput } from './ui';

const extensions = [
  // An empty line kept at the end would change the text without anyone typing.
  StarterKit.configure({ link: { openOnClick: false }, trailingNode: false }),
  TaskList,
  TaskItem.configure({ nested: true }),
  TableKit.configure({ table: { resizable: false } }),
  // Line breaks show as typed, as they do when reading.
  MarkdownText.configure({ markedOptions: { gfm: true, breaks: true } }),
];

/** What each button does here, and how to tell that it applies to the selection. Links ask for an address first. */
const commands: Record<Exclude<ToolName, 'Link'>, { run: (editor: Editor) => void; active?: [string, object?] }> = {
  Heading: { run: (e) => e.chain().focus().toggleHeading({ level: 2 }).run(), active: ['heading'] },
  Bold: { run: (e) => e.chain().focus().toggleBold().run(), active: ['bold'] },
  Italic: { run: (e) => e.chain().focus().toggleItalic().run(), active: ['italic'] },
  Strikethrough: { run: (e) => e.chain().focus().toggleStrike().run(), active: ['strike'] },
  'Bulleted list': { run: (e) => e.chain().focus().toggleBulletList().run(), active: ['bulletList'] },
  'Numbered list': { run: (e) => e.chain().focus().toggleOrderedList().run(), active: ['orderedList'] },
  'Task list': { run: (e) => e.chain().focus().toggleTaskList().run(), active: ['taskList'] },
  Quote: { run: (e) => e.chain().focus().toggleBlockquote().run(), active: ['blockquote'] },
  Code: { run: (e) => e.chain().focus().toggleCode().run(), active: ['code'] },
  Table: { run: (e) => e.chain().focus().insertTable({ rows: 2, cols: 2, withHeaderRow: true }).run() },
  Divider: { run: (e) => e.chain().focus().setHorizontalRule().run() },
};

const activeTools = (editor: Editor): ToolName[] => [
  ...(Object.keys(commands) as Exclude<ToolName, 'Link'>[]).filter((name) => {
    const active = commands[name].active;
    return active && editor.isActive(...active);
  }),
  ...(editor.isActive('link') ? (['Link'] as const) : []),
];

/** Pictures, HTML and links defined elsewhere in the text would be lost by editing here. */
function wouldLose(editor: Editor, text: string): boolean {
  const { instance } = editor.markdown!;
  let found = false;
  instance.walkTokens(instance.lexer(text, { gfm: true }), ({ type }) => {
    found ||= type === 'image' || type === 'html' || type === 'def';
  });
  return found;
}

/** Edits Markdown the way a word processor does. The text only changes once someone edits it here. */
export default function VisualEditor({
  value,
  onChange,
  onFocus,
  onTools,
}: {
  value: string;
  onChange: (value: string) => void;
  onFocus: () => void;
  /** Receives what the buttons can do here, or nothing while the text cannot be edited here. */
  onTools: (tools: VisualTools | undefined) => void;
}) {
  const [locked, setLocked] = useState(false);
  const [linking, setLinking] = useState(false);
  /** The text that is shown, and by which editor: React may replace it with a new, empty one. */
  const shown = useRef<{ editor: Editor; text: string }>(undefined);

  const editor = useEditor({
    extensions,
    editorProps: {
      attributes: {
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': 'Visual editor',
        class: 'markdown visual min-h-full outline-none',
      },
    },
    onFocus,
    onUpdate: ({ editor }) => {
      // Tables come with empty lines around them.
      const text = editor.getMarkdown().replace(/^\n+|\s+$/g, '');
      shown.current = { editor, text };
      onChange(text);
    },
    onTransaction: ({ editor }) => report(editor),
  });

  const report = (editor: Editor) =>
    onTools({
      active: activeTools(editor),
      run: (name) => {
        if (name !== 'Link') return commands[name].run(editor);
        if (editor.isActive('link')) editor.chain().focus().extendMarkRange('link').unsetLink().run();
        else setLinking(true);
      },
    });

  useEffect(() => {
    if (editor.isDestroyed) return;
    const fresh = shown.current?.editor !== editor;
    if (!fresh && value === shown.current?.text) return;
    const show = () => {
      shown.current = { editor, text: value };
      const lossy = wouldLose(editor, value);
      setLocked(lossy);
      if (lossy) return onTools(undefined);
      editor.commands.setContent(value, { contentType: 'markdown', emitUpdate: false });
    };
    if (fresh) return show();
    // Beside the text, it follows once typing pauses, because reading a long text takes a moment.
    const pause = setTimeout(show, 150);
    return () => clearTimeout(pause);
  }, [editor, value, onTools]);

  function link(address: string) {
    // The editor can only take the focus once the dialog is gone.
    flushSync(() => setLinking(false));
    const chain = editor.chain().focus();
    if (editor.state.selection.empty) {
      chain.insertContent({ type: 'text', text: address, marks: [{ type: 'link', attrs: { href: address } }] }).run();
    } else chain.setLink({ href: address }).run();
  }

  return (
    <>
      {locked ? (
        <>
          <p className="mb-3 text-sm text-content-secondary">
            This text has pictures, HTML or link references, which would be lost here. You can change it as text.
          </p>
          <Markdown>{value}</Markdown>
        </>
      ) : (
        <EditorContent editor={editor} className="h-full" />
      )}
      {linking && <LinkDialog onLink={link} onClose={() => setLinking(false)} />}
    </>
  );
}

function LinkDialog({ onLink, onClose }: { onLink: (address: string) => void; onClose: () => void }) {
  const [address, setAddress] = useState('');
  const [error, setError] = useState<string>();
  return (
    <Dialog title="Add a link" onClose={onClose}>
      <form
        noValidate
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          // The form around the editor would be saved too.
          event.stopPropagation();
          const checked = webAddress.safeParse(address);
          if (checked.success) onLink(checked.data);
          else setError(checked.error.issues[0]!.message);
        }}
      >
        <TextInput id="link-address" label="Web address" inputMode="url" required value={address} onChange={setAddress} error={error} />
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" hierarchy="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Add link</Button>
        </div>
      </form>
    </Dialog>
  );
}
