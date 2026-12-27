import { z } from 'zod';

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

const note = { title: itemTitle, body: z.string().max(100_000, maxLength(100_000)) };
export const noteInput = z.object({ id, ...note });
export const notePatch = z.object({ version, ...note }).partial({ title: true, body: true });

/** A todo list or bookmark folder. */
export const itemInput = z.object({ id, title: itemTitle });
export const itemPatch = z.object({ version, title: itemTitle });

const entryTitle = z.string().trim().max(200, maxLength(200));
const description = z.string().max(2000, maxLength(2000));

const task = {
  title: entryTitle.min(1, 'Enter a title.'),
  description,
  /** A date without a time, or empty. */
  dueDate: z.union([z.literal(''), z.iso.date('Enter a valid date.')], 'Enter a valid date.'),
};
export const taskInput = z.object({ id, ...task });
export const taskPatch = z.object({ version, ...z.object({ ...task, started: z.boolean(), completed: z.boolean() }).partial().shape });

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

const url = z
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
const bookmark = { url, title: entryTitle, description };
export const bookmarkInput = z.object({ id, ...bookmark });
export const bookmarkPatch = z.object({ version, ...z.object(bookmark).partial().shape });

export const searchInput = z.object({
  search: z.string().trim().min(1, 'Enter something to search for.').max(200, maxLength(200)),
});
