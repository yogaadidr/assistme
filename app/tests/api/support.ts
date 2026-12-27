import { beforeEach } from 'vitest';
import { app } from '../../server/app.js';
import { db } from '../../server/firebase.js';
import type { User } from '../../shared/types.js';
import { clearData, googleIdToken } from '../firebase.js';

export const clearBeforeEach = () => beforeEach(clearData);

// Responses differ per route, and the tests check their shape.
type Reply = { status: number; body: any };

export async function call(token: string | null, method: string, path: string, body?: unknown, headers = {}): Promise<Reply> {
  const response = await app.request(`/api${path}`, {
    method,
    headers: { ...(token && { Authorization: `Bearer ${token}` }), 'Content-Type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}

export interface Caller extends User {
  token: string;
  call: (method: string, path: string, body?: unknown, headers?: object) => Promise<Reply>;
}

/** Invites and signs in a person, by default as a member. */
export async function joined(name: string, role: User['role'] = 'member'): Promise<Caller> {
  const email = `${name}@example.com`;
  await db.doc(`invitations/${email}`).set({ email, createdAt: 1 });
  const token = await googleIdToken(email);
  const { body } = await call(token, 'POST', '/session');
  if (role === 'admin') await db.doc(`users/${body.uid}`).update({ role });
  return { ...body, role, token, call: (...args) => call(token, ...args) };
}
