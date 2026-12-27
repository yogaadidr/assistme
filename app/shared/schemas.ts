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
