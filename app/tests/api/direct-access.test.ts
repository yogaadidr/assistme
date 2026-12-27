import { randomUUID } from 'node:crypto';
import { expect, test } from 'vitest';
import { db } from '../../server/firebase.js';
import { documentUrl, googleIdToken } from '../firebase.js';

const visitor = async () => ({});
const signedIn = async () => ({ Authorization: `Bearer ${await googleIdToken('member@example.com')}` });

test.for([
  ['a visitor', visitor],
  ['a signed-in user', signedIn],
] as const)('%s cannot read or write the database directly', async ([, headers]) => {
  const path = `notes/${randomUUID()}`;
  await db.doc(path).set({ title: 'Private' });
  const auth = await headers();

  const read = await fetch(documentUrl(path), { headers: auth });
  const write = await fetch(documentUrl(path), {
    method: 'PATCH',
    headers: { ...auth, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: { title: { stringValue: 'Changed' } } }),
  });

  expect([read.status, write.status]).toEqual([403, 403]);
  expect((await db.doc(path).get()).data()).toEqual({ title: 'Private' });
});
