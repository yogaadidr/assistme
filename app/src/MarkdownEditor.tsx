import { Button } from '@idds/react';
import {
  IconBold,
  IconCheckbox,
  IconCode,
  IconHeading,
  IconItalic,
  IconLink,
  IconList,
  IconListNumbers,
  IconMinus,
  IconQuote,
  IconStrikethrough,
  IconTable,
} from '@tabler/icons-react';
import { lazy, Suspense, useState } from 'react';
import { ErrorNote, Loading, TextBox } from './ui';

/** Replaces the text between `from` and `to`, then selects a part, counted from `from`. */
interface Edit {
  from: number;
  to: number;
  text: string;
  select: [start: number, end: number];
}
type Tool = (value: string, start: number, end: number) => Edit;

/** Puts marks around the selection, or takes them away. */
const around =
  (mark: string): Tool =>
  (value, start, end) => {
    const chosen = value.slice(start, end);
    const size = mark.length;
    const marked = value.slice(0, start).endsWith(mark) && value.slice(end).startsWith(mark);
    // The mark for italics is also half of the one for bold.
    const longer = value.slice(0, start - size).endsWith(mark) && !value.slice(0, start - 2 * size).endsWith(mark);
    if (marked && !longer) {
      return { from: start - size, to: end + size, text: chosen, select: [0, chosen.length] };
    }
    return { from: start, to: end, text: mark + chosen + mark, select: [size, size + chosen.length] };
  };

/** Starts each selected line with a mark, or takes the marks away. */
const before =
  (mark: (line: number) => string, existing: RegExp): Tool =>
  (value, start, end) => {
    const from = value.lastIndexOf('\n', start - 1) + 1;
    const next = value.indexOf('\n', end);
    const to = next < 0 ? value.length : next;
    const lines = value.slice(from, to).split('\n');
    const marked = lines.every((line) => existing.test(line));
    const text = lines.map((line, index) => (marked ? line.replace(existing, '') : mark(index) + line)).join('\n');
    return { from, to, text, select: [start === end ? text.length : 0, text.length] };
  };

const link: Tool = (value, start, end) => {
  const name = value.slice(start, end) || 'link';
  const address = 'https://';
  const at = name.length + 3;
  return { from: start, to: end, text: `[${name}](${address})`, select: [at, at + address.length] };
};

/** Puts a part on lines of its own. */
const block =
  (part: string): Tool =>
  (value, _, end) => {
    const text = `${end === 0 || value.slice(0, end).endsWith('\n\n') ? '' : '\n\n'}${part}\n\n`;
    return { from: end, to: end, text, select: [text.length, text.length] };
  };

const tools = [
  { name: 'Heading', icon: IconHeading, tool: before(() => '## ', /^#{1,6} /) },
  { name: 'Bold', icon: IconBold, tool: around('**') },
  { name: 'Italic', icon: IconItalic, tool: around('*') },
  { name: 'Strikethrough', icon: IconStrikethrough, tool: around('~~') },
  { name: 'Bulleted list', icon: IconList, tool: before(() => '- ', /^[-*+] /) },
  { name: 'Numbered list', icon: IconListNumbers, tool: before((line) => `${line + 1}. `, /^\d+\. /) },
  { name: 'Task list', icon: IconCheckbox, tool: before(() => '- [ ] ', /^[-*+] \[[ xX]\] /) },
  { name: 'Quote', icon: IconQuote, tool: before(() => '> ', /^> /) },
  { name: 'Code', icon: IconCode, tool: around('`') },
  { name: 'Link', icon: IconLink, tool: link },
  { name: 'Table', icon: IconTable, tool: block('| Column 1 | Column 2 |\n| --- | --- |\n| Text | Text |') },
  { name: 'Divider', icon: IconMinus, tool: block('---') },
] as const satisfies { name: string; icon: unknown; tool: Tool }[];
export type ToolName = (typeof tools)[number]['name'];

/** The buttons' meaning in the visual editor. */
export interface VisualTools {
  /** Those that apply to the selection. */
  active: ToolName[];
  run: (name: ToolName) => void;
}

// It is large, so it loads once it is needed. Typed text must survive if that fails.
const VisualEditor = lazy(() =>
  import('./VisualEditor').catch(() => ({
    default: () => <ErrorNote>The visual editor could not be loaded. You can still change the text.</ErrorNote>,
  })),
);

const views = ['Text', 'Split', 'Visual'] as const;
type View = (typeof views)[number];
const viewKey = 'editor-view';

/** The view this person used last on this device. */
function firstView(): View {
  const saved = localStorage.getItem(viewKey);
  return views.find((view) => view === saved) ?? (matchMedia('(min-width: 48rem)').matches ? 'Split' : 'Text');
}

/** Edits Markdown as text, visually, or both side by side, where a change in one shows in the other. */
export function MarkdownEditor({
  id,
  label,
  value,
  onChange,
  error,
  minRows,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  minRows: number;
}) {
  const [view, setView] = useState(firstView);
  /** Side by side, the buttons work on the part that was used last. */
  const [inVisual, setInVisual] = useState(view === 'Visual');
  const [visual, setVisual] = useState<VisualTools>();

  function choose(next: View) {
    localStorage.setItem(viewKey, next);
    setView(next);
    setInVisual(next === 'Visual');
    if (next === 'Text') setVisual(undefined);
  }

  function apply(tool: Tool) {
    const field = document.getElementById(id) as HTMLTextAreaElement;
    const { from, to, text, select } = tool(value, field.selectionStart, field.selectionEnd);
    field.focus();
    field.setSelectionRange(from, to);
    // Unlike setting the value, this can be undone with the keyboard. It reports the change by itself.
    if (!document.execCommand('insertText', false, text)) onChange(value.slice(0, from) + text + value.slice(to));
    field.setSelectionRange(from + select[0], from + select[1]);
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <div role="group" aria-label="View" className="flex gap-1">
          {views.map((name) => (
            <Button
              key={name}
              type="button"
              size="sm"
              hierarchy={view === name ? 'primary' : 'secondary'}
              aria-pressed={view === name}
              onClick={() => choose(name)}
            >
              {name}
            </Button>
          ))}
        </div>
        <div role="group" aria-label="Formatting" className="flex flex-wrap">
          {tools.map(({ name, icon: Icon, tool }) => {
            const active = inVisual && visual?.active.includes(name);
            return (
              <button
                key={name}
                type="button"
                aria-label={name}
                aria-pressed={inVisual ? Boolean(active) : undefined}
                title={name}
                disabled={inVisual && !visual}
                onClick={() => (inVisual ? visual?.run(name) : apply(tool))}
                className={`flex size-9 items-center justify-center rounded-md hover:bg-background-secondary disabled:opacity-40 ${active ? 'bg-background-secondary ring-1 ring-content-primary ring-inset' : ''}`}
              >
                <Icon size={20} aria-hidden />
              </button>
            );
          })}
        </div>
      </div>
      <div className={view === 'Split' ? 'grid gap-4 md:grid-cols-2' : ''}>
        {view !== 'Visual' && (
          <div className="min-w-0" onFocus={() => setInVisual(false)}>
            <TextBox id={id} label={label} value={value} onChange={onChange} minRows={minRows} error={error} />
          </div>
        )}
        {view !== 'Text' && (
          <div className="flex min-w-0 flex-col gap-2">
            <span aria-hidden className="text-sm">
              {view === 'Visual' ? label : 'Visual'}
            </span>
            <div
              className="flex-1 overflow-x-auto rounded-lg border border-stroke-secondary p-3 focus-within:outline-2 focus-within:outline-content-primary"
              style={{ minHeight: `${minRows * 1.5}rem` }}
            >
              <Suspense fallback={<Loading />}>
                <VisualEditor
                  value={value}
                  onChange={onChange}
                  onFocus={() => setInVisual(true)}
                  onTools={setVisual}
                />
              </Suspense>
            </div>
          </div>
        )}
      </div>
      {view === 'Visual' && error && <ErrorNote>{error}</ErrorNote>}
    </div>
  );
}
