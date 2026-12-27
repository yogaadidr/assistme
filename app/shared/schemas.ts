import { z } from 'zod';

export const invitationInput = z.object({
  email: z.string().trim().pipe(z.email('Enter a valid email address.').max(254, 'This email address is too long.')),
});

export const userPatch = z
  .object({ role: z.enum(['admin', 'member']), status: z.enum(['active', 'inactive']) })
  .partial();
