import { z } from 'zod';
import { boardColors, doneColumn } from './types.js';

export const invitationInput = z.object({
  email: z.string().trim().pipe(z.email('Enter a valid email address.').max(254, 'This email address is too long.')),
});

export const userPatch = z
  .object({ role: z.enum(['admin', 'member']), status: z.enum(['active', 'inactive']) })
  .partial();

const maxLength = (max: number) => `Use at most ${max.toLocaleString('en')} characters.`;

export const id = z.uuid();
export const version = z.int().positive();
export const itemTitle = z.string().trim().min(1, 'Enter a title.').max(120, maxLength(120));

export const accessInput = z.object({ access: z.enum(['view', 'edit']) });

/** The longest cover, as text. Together with the longest note it stays below the database's limit for one document. */
export const maxCover = 200_000;
/** Only pictures that cannot hold scripts or point to another site. */
const cover = z
  .string()
  .max(maxCover, 'This picture is too large.')
  .regex(/^(data:image\/(jpeg|png|webp);base64,[A-Za-z\d+/]+={0,2})?$/, 'Choose a JPEG, PNG or WebP picture.');

export const maxTags = 10;
/** Tags are kept in small letters, so that "Work" and "work" are the same one. */
const tags = z
  .array(z.string().trim().toLowerCase().min(1).max(30, 'Use at most 30 characters for each tag.'))
  .transform((all) => [...new Set(all)])
  .pipe(z.array(z.string()).max(maxTags, `Use at most ${maxTags} tags.`));

/** The ID of a folder, or empty for none. */
const folder = z.union([z.literal(''), id]);
export const noteFolderChoice = z.object({ folder });
const folderName = z.string().trim().min(1, 'Enter a name.').max(50, maxLength(50));
export const noteFolderInput = z.object({ id, name: folderName, parent: folder });
export const noteFolderPatch = z.object({ name: folderName });

const note = { title: itemTitle, body: z.string().max(100_000, maxLength(100_000)) };
export const noteInput = z.object({ id, ...note, cover: cover.optional(), tags: tags.optional(), folder: folder.optional() });
export const notePatch = z.object({ version, ...z.object({ ...note, cover, tags }).partial().shape });

/** A new todo board, or a bookmark folder. */
export const itemInput = z.object({ id, title: itemTitle });
export const itemPatch = z.object({ version, title: itemTitle });

export const maxColumns = 12;
const columnId = z.string().regex(/^[\w-]{1,36}$/);
const columns = z
  .array(z.object({ id: columnId, name: z.string().trim().min(1, 'Enter a name.').max(50, maxLength(50)) }))
  .min(2, 'A board needs at least two columns.')
  .max(maxColumns, `A board can have at most ${maxColumns} columns.`)
  .refine((all) => new Set(all.map((column) => column.id)).size === all.length, 'Each column can appear only once.')
  .refine((all) => all.at(-1)?.id === doneColumn, 'The column for completed tasks comes last.');
export const boardPatch = z.object({ version, ...z.object({ title: itemTitle, color: z.enum(boardColors), columns }).partial().shape });

const entryTitle = z.string().trim().max(200, maxLength(200));
const description = z.string().max(2000, maxLength(2000));

const task = {
  title: entryTitle.min(1, 'Enter a title.'),
  description,
  /** A date without a time, or empty. */
  dueDate: z.union([z.literal(''), z.iso.date('Enter a valid date.')], 'Enter a valid date.'),
};
export const taskInput = z.object({ id, ...task, column: columnId.optional() });
export const taskPatch = z.object({ version, ...z.object({ ...task, column: columnId }).partial().shape });

/** Adds `https://` where no kind of address is given. "example.com:8080" has a port, not a kind. */
const withPrefix = (address: string) =>
  address === '' || /^[a-z][a-z\d+.-]*:(?!\d+([/?#]|$))/i.test(address) ? address : `https://${address}`;

function isWebAddress(address: string) {
  try {
    return ['http:', 'https:'].includes(new URL(address).protocol);
  } catch {
    return false;
  }
}

export const webAddress = z
  .string()
  .trim()
  .transform(withPrefix)
  .pipe(
    z
      .string()
      .min(1, 'Enter a web address.')
      .max(2048, maxLength(2048))
      .refine(isWebAddress, 'Enter a valid web address that starts with http:// or https://.'),
  );

/** Without a title, a bookmark is named after its site. */
const bookmark = { url: webAddress, title: entryTitle, description };
export const bookmarkInput = z.object({ id, ...bookmark, cover: cover.optional() });
/** With another folder, the bookmark moves there. */
export const bookmarkPatch = z.object({ version, ...z.object({ ...bookmark, cover, folder: id }).partial().shape });

export const searchInput = z.object({
  search: z.string().trim().min(1, 'Enter something to search for.').max(200, maxLength(200)),
});
