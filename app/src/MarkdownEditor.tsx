import { Button } from '@idds/react';
import {
  IconBold,
  IconCode,
  IconHeading,
  IconItalic,
  IconLink,
  IconList,
  IconListNumbers,
  IconQuote,
} from '@tabler/icons-react';
import { useState } from 'react';
import { Markdown } from './Markdown';
import { ErrorNote, TextBox } from './ui';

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

const tools = [
  { name: 'Heading', icon: IconHeading, tool: before(() => '## ', /^#{1,6} /) },
  { name: 'Bold', icon: IconBold, tool: around('**') },
  { name: 'Italic', icon: IconItalic, tool: around('*') },
  { name: 'Bulleted list', icon: IconList, tool: before(() => '- ', /^[-*+] /) },
  { name: 'Numbered list', icon: IconListNumbers, tool: before((line) => `${line + 1}. `, /^\d+\. /) },
  { name: 'Quote', icon: IconQuote, tool: before(() => '> ', /^> /) },
  { name: 'Code', icon: IconCode, tool: around('`') },
  { name: 'Link', icon: IconLink, tool: link },
];

/** Writes Markdown with buttons for its marks, and shows how it will look. The text stays as typed. */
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
  const [preview, setPreview] = useState(false);

  function apply(tool: Tool) {
    const field = document.getElementById(id) as HTMLTextAreaElement;
    const { from, to, text, select } = tool(value, field.selectionStart, field.selectionEnd);
    field.focus();
    field.setSelectionRange(from, to);
    // Unlike setting the value, this can be undone with the keyboard. It reports the change by itself.
    if (!document.execCommand('insertText', false, text)) onChange(value.slice(0, from) + text + value.slice(to));
    field.setSelectionRange(from + select[0], from + select[1]);
  }

  const mode = (name: string, shown: boolean) => (
    <Button
      type="button"
      size="sm"
      hierarchy={preview === shown ? 'primary' : 'secondary'}
      aria-pressed={preview === shown}
      onClick={() => setPreview(shown)}
    >
      {name}
    </Button>
  );

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {mode('Write', false)}
        {mode('Preview', true)}
        {!preview && (
          <div role="group" aria-label="Formatting" className="flex flex-wrap">
            {tools.map(({ name, icon: Icon, tool }) => (
              <button
                key={name}
                type="button"
                aria-label={name}
                title={name}
                onClick={() => apply(tool)}
                className="flex size-9 items-center justify-center rounded-md hover:bg-background-secondary"
              >
                <Icon size={20} aria-hidden />
              </button>
            ))}
          </div>
        )}
      </div>
      {preview ? (
        <>
          <section aria-label="Preview" className="min-h-32 rounded-lg border border-stroke-primary p-4">
            {value.trim() ? <Markdown>{value}</Markdown> : <p className="text-content-secondary">Nothing to show yet.</p>}
          </section>
          {error && <ErrorNote>{error}</ErrorNote>}
        </>
      ) : (
        <TextBox id={id} label={label} value={value} onChange={onChange} minRows={minRows} error={error} />
      )}
    </div>
  );
}
