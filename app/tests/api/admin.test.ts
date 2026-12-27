import { expect, test } from 'vitest';
import { db } from '../../server/firebase.js';
import { googleIdToken } from '../firebase.js';
import { call, clearBeforeEach, joined } from './support.js';

clearBeforeEach();

test('AC2.1 an invited address appears among open invitations with its date', async () => {
  const admin = await joined('admin', 'admin');
  const started = Date.now();
  expect((await admin.call('POST', '/admin/invitations', { email: ' New@Example.com ' })).status).toBe(201);
  const { body } = await admin.call('GET', '/admin/invitations');
  expect(body).toEqual([{ email: 'New@Example.com', createdAt: expect.any(Number) }]);
  expect(body[0].createdAt).toBeGreaterThanOrEqual(started);
});

test('AC2.2 an address with an account or open invitation is not invited again', async () => {
  const admin = await joined('admin', 'admin');
  await joined('member');
  await admin.call('POST', '/admin/invitations', { email: 'new@example.com' });
  const codes = [];
  for (const email of ['NEW@example.com', 'Member@Example.com']) {
    const reply = await admin.call('POST', '/admin/invitations', { email });
    codes.push([reply.status, reply.body.code]);
  }
  expect(codes).toEqual([[409, 'already_invited'], [409, 'already_member']]);
  expect((await admin.call('GET', '/admin/invitations')).body).toHaveLength(1);
});

test('an invalid address is refused with a reason', async () => {
  const admin = await joined('admin', 'admin');
  const { status, body } = await admin.call('POST', '/admin/invitations', { email: 'nope' });
  expect([status, body.fields]).toEqual([400, { email: 'Enter a valid email address.' }]);
});

test('AC2.3 a cancelled invitation no longer lets its holder in', async () => {
  const admin = await joined('admin', 'admin');
  await admin.call('POST', '/admin/invitations', { email: 'New@example.com' });
  expect((await admin.call('DELETE', '/admin/invitations/New%40example.com')).status).toBe(204);
  expect((await call(await googleIdToken('new@example.com'), 'POST', '/session')).body.code).toBe('not_invited');
});

test('AC3.1 an admin sees every user with name, email, role and status', async () => {
  const admin = await joined('admin', 'admin');
  const member = await joined('member');
  await admin.call('PATCH', `/admin/users/${member.uid}`, { status: 'inactive' });
  expect((await admin.call('GET', '/admin/users')).body).toMatchObject([
    { name: 'admin', email: 'admin@example.com', role: 'admin', status: 'active' },
    { name: 'member', email: 'member@example.com', role: 'member', status: 'inactive' },
  ]);
});

test('AC3.2 a member is refused every admin operation', async () => {
  const member = await joined('member');
  const replies = await Promise.all([
    member.call('GET', '/admin/users'),
    member.call('PATCH', `/admin/users/${member.uid}`, { role: 'admin' }),
    member.call('GET', '/admin/invitations'),
    member.call('POST', '/admin/invitations', { email: 'x@example.com' }),
    member.call('DELETE', '/admin/invitations/x@example.com'),
  ]);
  expect(replies.map((reply) => reply.status)).toEqual([403, 403, 403, 403, 403]);
  expect((await member.call('GET', '/me')).body.role).toBe('member');
});

test('AC3.3 the last active admin cannot be deactivated or made a member', async () => {
  const admin = await joined('admin', 'admin');
  for (const patch of [{ status: 'inactive' }, { role: 'member' }]) {
    expect(await admin.call('PATCH', `/admin/users/${admin.uid}`, patch)).toMatchObject({
      status: 409,
      body: { code: 'last_admin' },
    });
  }
});

test('AC3.3 two admins removing each other at once leaves one', async () => {
  const a = await joined('a', 'admin');
  const b = await joined('b', 'admin');
  await Promise.all([
    a.call('PATCH', `/admin/users/${b.uid}`, { role: 'member' }),
    b.call('PATCH', `/admin/users/${a.uid}`, { role: 'member' }),
  ]);
  expect((await db.collection('users').where('role', '==', 'admin').get()).size).toBe(1);
});

test('AC3.4 a changed role applies to the next request', async () => {
  const admin = await joined('admin', 'admin');
  const member = await joined('member');
  await admin.call('PATCH', `/admin/users/${member.uid}`, { role: 'admin' });
  expect((await member.call('GET', '/me')).body.role).toBe('admin');
  expect((await member.call('GET', '/admin/users')).status).toBe(200);
});

test('AC4.2 AC4.3 deactivation refuses every request at once, and reactivation restores access', async () => {
  const admin = await joined('admin', 'admin');
  const member = await joined('member');
  await admin.call('PATCH', `/admin/users/${member.uid}`, { status: 'inactive' });
  for (const [method, path] of [['GET', '/me'], ['POST', '/session']] as const) {
    expect(await member.call(method, path)).toMatchObject({ status: 403, body: { code: 'inactive' } });
  }
  await admin.call('PATCH', `/admin/users/${member.uid}`, { status: 'active' });
  expect((await member.call('POST', '/session')).body).toMatchObject({ uid: member.uid, status: 'active' });
  const lists = await db.collection('todoLists').where('ownerId', '==', member.uid).get();
  expect(lists.size).toBe(1);
});
