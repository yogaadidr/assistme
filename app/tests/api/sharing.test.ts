import { randomUUID } from 'node:crypto';
import { expect, test } from 'vitest';
import { type Caller, clearBeforeEach, joined } from './support.js';

clearBeforeEach();

async function newNote(owner: Caller, title = 'Plan') {
  const id = randomUUID();
  await owner.call('POST', '/notes', { id, title, body: 'Private text' });
  return `/notes/${id}`;
}

const share = (owner: Caller, note: string, person: Caller, access: 'view' | 'edit') =>
  owner.call('PUT', `${note}/access/${person.uid}`, { access });

const titles = async (person: Caller) =>
  (await person.call('GET', '/notes')).body.map((item: { title: string }) => item.title);

test('AC13.1 view access shows the item, with its owner, and allows no change', async () => {
  const [ana, budi] = [await joined('ana'), await joined('budi')];
  const note = await newNote(ana);
  expect(await titles(budi)).toEqual([]);
  expect((await share(ana, note, budi, 'view')).status).toBe(204);
  expect((await budi.call('GET', '/notes')).body).toMatchObject([
    { title: 'Plan', level: 'view', owner: { uid: ana.uid, name: 'ana', email: 'ana@example.com' } },
  ]);
  expect((await budi.call('GET', note)).body).toMatchObject({ body: 'Private text', people: [] });
  expect((await budi.call('PATCH', note, { version: 1, title: 'Mine' })).status).toBe(403);
});

test('AC13.2 a change by an editor reaches the owner', async () => {
  const [ana, budi] = [await joined('ana'), await joined('budi')];
  const note = await newNote(ana);
  await share(ana, note, budi, 'edit');
  expect((await budi.call('PATCH', note, { version: 1, body: 'Better text' })).status).toBe(200);
  expect((await ana.call('GET', note)).body).toMatchObject({ title: 'Plan', body: 'Better text', version: 2 });
});

test('AC13.3 viewers and editors cannot share or delete', async () => {
  const [ana, budi, citra] = [await joined('ana'), await joined('budi'), await joined('citra')];
  const note = await newNote(ana);
  await share(ana, note, citra, 'view');
  for (const access of ['view', 'edit'] as const) {
    await share(ana, note, budi, access);
    const replies = [
      await share(budi, note, citra, 'edit'),
      await share(budi, note, budi, 'edit'),
      await budi.call('DELETE', `${note}/access/${citra.uid}`),
      await budi.call('DELETE', note),
    ];
    expect(replies.map((reply) => reply.status)).toEqual([403, 403, 403, 403]);
  }
  expect((await ana.call('GET', note)).body.people).toHaveLength(2);
});

test('AC13.4 removed access ends with the next request', async () => {
  const [ana, budi] = [await joined('ana'), await joined('budi')];
  const note = await newNote(ana);
  await share(ana, note, budi, 'edit');
  expect((await ana.call('DELETE', `${note}/access/${budi.uid}`)).status).toBe(204);
  expect((await budi.call('GET', note)).status).toBe(404);
  expect((await budi.call('PATCH', note, { version: 1, title: 'Mine' })).status).toBe(404);
  expect(await titles(budi)).toEqual([]);
});

test('AC13.5 a save after edit access became view is refused with the reason', async () => {
  const [ana, budi] = [await joined('ana'), await joined('budi')];
  const note = await newNote(ana);
  await share(ana, note, budi, 'edit');
  await share(ana, note, budi, 'view');
  expect(await budi.call('PATCH', note, { version: 1, title: 'Mine' })).toMatchObject({
    status: 403,
    body: { message: 'You can view this, but you can no longer change it.' },
  });
});

test('AC13.6 a person can give up their own access', async () => {
  const [ana, budi] = [await joined('ana'), await joined('budi')];
  const note = await newNote(ana);
  await share(ana, note, budi, 'view');
  expect((await budi.call('DELETE', `${note}/access/${budi.uid}`)).status).toBe(204);
  expect(await titles(budi)).toEqual([]);
  expect((await ana.call('GET', note)).body.people).toEqual([]);
});

test('AC13.7 people to share with are the other active members', async () => {
  const admin = await joined('admin', 'admin');
  const [ana, budi, citra] = [await joined('ana'), await joined('budi'), await joined('citra')];
  await admin.call('POST', '/admin/invitations', { email: 'pending@example.com' });
  await admin.call('PATCH', `/admin/users/${citra.uid}`, { status: 'inactive' });
  const { body } = await ana.call('GET', '/members');
  expect(body.map((person: { email: string }) => person.email)).toEqual([admin.email, budi.email]);
  const note = await newNote(ana);
  expect((await share(ana, note, citra, 'view')).status).toBe(400);
  expect((await share(ana, note, ana, 'view')).status).toBe(400);
  expect((await ana.call('PUT', `${note}/access/nobody`, { access: 'view' })).status).toBe(400);
});

test('AC13.8 an admin without access is refused, exactly as for something that does not exist', async () => {
  const admin = await joined('admin', 'admin');
  const ana = await joined('ana');
  const note = await newNote(ana);
  const missing = `/notes/${randomUUID()}`;
  const attempts = [
    ['GET', '', undefined],
    ['PATCH', '', { version: 1, title: 'Mine' }],
    ['DELETE', '', undefined],
    ['PUT', `/access/${admin.uid}`, { access: 'edit' }],
    ['DELETE', `/access/${admin.uid}`, undefined],
  ] as const;
  for (const [method, path, body] of attempts) {
    const real = await admin.call(method, note + path, body);
    expect(real.status).toBe(404);
    expect(real).toEqual(await admin.call(method, missing + path, body));
  }
  expect(await titles(admin)).toEqual([]);
});

test('AC4.4 an item stays shared after its owner is deactivated', async () => {
  const admin = await joined('admin', 'admin');
  const [ana, budi] = [await joined('ana'), await joined('budi')];
  const note = await newNote(ana);
  await share(ana, note, budi, 'edit');
  await admin.call('PATCH', `/admin/users/${ana.uid}`, { status: 'inactive' });
  expect((await budi.call('GET', note)).body).toMatchObject({ body: 'Private text', owner: { name: 'ana' } });
  expect((await budi.call('PATCH', note, { version: 1, body: 'Still works' })).status).toBe(200);
});

test('every item request needs a member', async () => {
  const ana = await joined('ana');
  const note = await newNote(ana);
  const { call } = await import('./support.js');
  expect((await call(null, 'GET', note)).status).toBe(401);
  expect((await call(null, 'GET', '/members')).status).toBe(401);
});
