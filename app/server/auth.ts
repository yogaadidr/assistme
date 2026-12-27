import type { DecodedIdToken } from 'firebase-admin/auth';
import { createMiddleware } from 'hono/factory';
import type { User } from '../shared/types.js';
import { ApiError } from './errors.js';
import { auth } from './firebase.js';
import { findUser } from './people.js';

export interface GoogleAccount {
  uid: string;
  email: string;
  name: string;
  photoUrl: string;
}

export type Env = { Variables: { google: GoogleAccount; user: User } };

async function verify(token: string): Promise<DecodedIdToken> {
  try {
    return await auth.verifyIdToken(token);
  } catch (error) {
    const code = (error as { code?: string }).code ?? '';
    if (!code.startsWith('auth/') || code === 'auth/internal-error') throw error;
    throw new ApiError(401, 'signed_out', 'Please sign in again.');
  }
}

/** Requires a Google sign-in, whether or not the person has joined the app. */
export const requireGoogle = createMiddleware<Env>(async (c, next) => {
  const token = c.req.header('Authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!token) throw new ApiError(401, 'signed_out', 'Please sign in.');
  const claims = await verify(token);
  if (claims.firebase.sign_in_provider !== 'google.com' || !claims.email || !claims.email_verified) {
    throw new ApiError(403, 'google_required', 'Please use a Google account with a verified email address.');
  }
  c.set('google', {
    uid: claims.uid,
    email: claims.email,
    name: (claims.name as string | undefined) ?? '',
    photoUrl: claims.picture ?? '',
  });
  await next();
});

/** Requires an active member. Read on every request, so deactivation applies at once. */
export const requireUser = createMiddleware<Env>(async (c, next) => {
  const user = await findUser(c.get('google').uid);
  if (!user) throw notInvited();
  if (user.status !== 'active') throw inactive();
  c.set('user', user);
  await next();
});

export const requireAdmin = createMiddleware<Env>(async (c, next) => {
  if (c.get('user').role !== 'admin') throw new ApiError(403, 'admin_only', 'Only admins can do this.');
  await next();
});

export const notInvited = () =>
  new ApiError(403, 'not_invited', 'Access is by invitation. Ask an admin to invite your email address.');
export const inactive = () =>
  new ApiError(403, 'inactive', 'Your account is inactive. Ask an admin to reactivate it.');
