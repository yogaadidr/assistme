import type { Context } from 'hono';
import type { z } from 'zod';
import { ApiError } from './errors.js';

export function check<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) fields[issue.path.join('.')] ??= issue.message;
  throw new ApiError(400, 'invalid', 'Please check the highlighted fields.', { fields });
}

export async function readBody<T extends z.ZodType>(c: Context, schema: T): Promise<z.output<T>> {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    throw new ApiError(400, 'invalid', 'The request could not be read.');
  }
  return check(schema, body);
}
