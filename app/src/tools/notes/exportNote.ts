import type { Note } from '../../../shared/types';

/** Systems refuse some characters in file names, and Windows also a dot at the end. */
export const fileName = (title: string) =>
  `${title.replace(/[\\/:*?"<>|\p{Cc}]+/gu, '-').replace(/^[\s.]+|[\s.]+$/g, '') || 'note'}.md`;

/** Downloads the note's title and text as a Markdown file. */
export function exportNote({ title, body }: Pick<Note, 'title' | 'body'>) {
  const address = URL.createObjectURL(new Blob([`# ${title}\n\n${body}\n`], { type: 'text/markdown' }));
  const link = document.createElement('a');
  link.href = address;
  link.download = fileName(title);
  link.click();
  // Some browsers still read it right after the click.
  setTimeout(() => URL.revokeObjectURL(address), 10_000);
}
