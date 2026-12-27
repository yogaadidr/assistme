import { expect, test } from 'vitest';
import { auth, db } from '../../server/firebase.js';
import { googleIdToken, passwordIdToken } from '../firebase.js';
import { call, clearBeforeEach, joined } from './support.js';

clearBeforeEach();

const lists = async (uid: string) => (await db.collection('todoLists').where('ownerId', '==', uid).get()).docs;

test('AC1.1 an invited person joins as an active member and the invitation closes', async () => {
  await db.doc('invitations/new@example.com').set({ email: 'New@Example.com', createdAt: 1 });
  const { status, body } = await call(await googleIdToken('New@example.com'), 'POST', '/session');
  expect(status).toBe(200);
  expect(body).toMatchObject({ role: 'member', status: 'active' });
  expect((await db.doc('invitations/new@example.com').get()).exists).toBe(false);
});

test('AC1.2 an uninvited person gets no account and no data', async () => {
  const token = await googleIdToken('stranger@example.com');
  const { uid } = await auth.verifyIdToken(token);
  expect(await call(token, 'POST', '/session')).toMatchObject({ status: 403, body: { code: 'not_invited' } });
  // Local Firebase already rejects the token of a removed sign-in; the live one relies on the member check.
  expect([401, 403]).toContain((await call(token, 'GET', '/me')).status);
  expect((await db.collection('users').get()).size).toBe(0);
  await expect(auth.getUser(uid)).rejects.toMatchObject({ code: 'auth/user-not-found' });
});

test('AC1.3 the named first admin enters as admin, in any letter case', async () => {
  const token = await googleIdToken('first.admin@example.com');
  expect((await call(token, 'POST', '/session')).body.role).toBe('admin');
});

test('AC7.1 a new member has one list named "My tasks", even after signing in twice', async () => {
  const user = await joined('ana');
  await user.call('POST', '/session');
  expect((await lists(user.uid)).map((doc) => doc.get('title'))).toEqual(['My tasks']);
});

test('two joining requests at once create one account and one list', async () => {
  const email = 'twice@example.com';
  await db.doc(`invitations/${email}`).set({ email, createdAt: 1 });
  const token = await googleIdToken(email);
  const replies = await Promise.all([call(token, 'POST', '/session'), call(token, 'POST', '/session')]);
  expect(replies.map((reply) => reply.status)).toEqual([200, 200]);
  expect(await lists(replies[0]!.body.uid)).toHaveLength(1);
});

test('name and picture refresh at each sign-in', async () => {
  const user = await joined('ana');
  const token = await googleIdToken(user.email, { name: 'Ana Baru', picture: 'https://example.com/ana.png' });
  const { body } = await call(token, 'POST', '/session');
  expect(body).toMatchObject({ uid: user.uid, name: 'Ana Baru', photoUrl: 'https://example.com/ana.png' });
});

test('missing, invalid, password and unverified sign-ins are refused', async () => {
  const unverified = await googleIdToken('unverified@example.com', { email_verified: false });
  expect((await call(null, 'POST', '/session')).status).toBe(401);
  expect((await call('nonsense', 'POST', '/session')).status).toBe(401);
  for (const token of [await passwordIdToken('password@example.com'), unverified]) {
    expect(await call(token, 'POST', '/session')).toMatchObject({ status: 403, body: { code: 'google_required' } });
  }
});
