import { randomUUID } from 'node:crypto';
import { expect, test } from 'vitest';
import { clearBeforeEach, joined } from './support.js';

clearBeforeEach();

test('a note can be created, read, changed and deleted', async () => {
  const ana = await joined('ana');
  const id = randomUUID();
  const created = await ana.call('POST', '/notes', { id, title: '  Plan  ', body: '# Hi' });
  expect(created).toMatchObject({ status: 201, body: { id, title: 'Plan', body: '# Hi', version: 1, level: 'owner' } });
  const changed = await ana.call('PATCH', `/notes/${id}`, { version: 1, title: 'Plans', body: '' });
  expect(changed).toMatchObject({ status: 200, body: { title: 'Plans', body: '', version: 2 } });
  expect((await ana.call('DELETE', `/notes/${id}`)).status).toBe(204);
  expect((await ana.call('GET', `/notes/${id}`)).status).toBe(404);
  expect((await ana.call('DELETE', `/notes/${id}`)).status).toBe(404);
});

test('creating the same note twice at once makes one note', async () => {
  const ana = await joined('ana');
  const note = { id: randomUUID(), title: 'Once', body: '' };
  const replies = await Promise.all([ana.call('POST', '/notes', note), ana.call('POST', '/notes', note)]);
  expect(replies.map((reply) => reply.status)).toEqual([201, 201]);
  expect((await ana.call('GET', '/notes')).body).toHaveLength(1);
});

test("someone else's note ID cannot be taken over", async () => {
  const [ana, budi] = [await joined('ana'), await joined('budi')];
  const id = randomUUID();
  await ana.call('POST', '/notes', { id, title: 'Mine', body: 'Secret' });
  const reply = await budi.call('POST', '/notes', { id, title: 'Taken', body: '' });
  expect(reply.status).toBe(404);
  expect((await ana.call('GET', `/notes/${id}`)).body).toMatchObject({ title: 'Mine', body: 'Secret' });
});

test('the list leaves out note text', async () => {
  const ana = await joined('ana');
  await ana.call('POST', '/notes', { id: randomUUID(), title: 'Plan', body: 'Long text' });
  expect((await ana.call('GET', '/notes')).body[0]).not.toHaveProperty('body');
});

test('limits are checked and each field gets its reason', async () => {
  const ana = await joined('ana');
  const create = (title: string, body: string) => ana.call('POST', '/notes', { id: randomUUID(), title, body });
  expect((await create('   ', '')).body.fields).toEqual({ title: 'Enter a title.' });
  expect((await create('a'.repeat(121), 'b'.repeat(100_001))).body.fields).toEqual({
    title: 'Use at most 120 characters.',
    body: 'Use at most 100,000 characters.',
  });
  // The longest text, in a script that takes three bytes for each character.
  expect((await create('a'.repeat(120), '好'.repeat(100_000))).status).toBe(201);
  expect((await ana.call('POST', '/notes', { id: '../users', title: 'x', body: '' })).status).toBe(400);
});

test('AC14.1 the second of two saves is stopped and returns the latest version', async () => {
  const [ana, budi] = [await joined('ana'), await joined('budi')];
  const id = randomUUID();
  await ana.call('POST', '/notes', { id, title: 'Plan', body: 'Start' });
  await ana.call('PUT', `/notes/${id}/access/${budi.uid}`, { access: 'edit' });
  await ana.call('PATCH', `/notes/${id}`, { version: 1, body: 'From Ana' });

  const late = await budi.call('PATCH', `/notes/${id}`, { version: 1, body: 'From Budi' });
  expect(late).toMatchObject({
    status: 409,
    body: { code: 'stale', latest: { title: 'Plan', body: 'From Ana', version: 2 } },
  });
  expect((await ana.call('GET', `/notes/${id}`)).body.body).toBe('From Ana');

  const replaced = await budi.call('PATCH', `/notes/${id}`, { version: 2, body: 'From Budi' });
  expect(replaced).toMatchObject({ status: 200, body: { body: 'From Budi', version: 3 } });
});

test('repeating a save whose answer was lost is not a conflict', async () => {
  const ana = await joined('ana');
  const id = randomUUID();
  await ana.call('POST', '/notes', { id, title: 'Plan', body: '' });
  const save = () => ana.call('PATCH', `/notes/${id}`, { version: 1, body: 'Same' });
  expect((await save()).status).toBe(200);
  expect((await save()).status).toBe(200);
});

test('sharing does not count as a change to the text', async () => {
  const [ana, budi] = [await joined('ana'), await joined('budi')];
  const id = randomUUID();
  await ana.call('POST', '/notes', { id, title: 'Plan', body: '' });
  await ana.call('PUT', `/notes/${id}/access/${budi.uid}`, { access: 'edit' });
  expect((await ana.call('PATCH', `/notes/${id}`, { version: 1, body: 'New' })).status).toBe(200);
});

test('AC9.5 a cover is kept apart from the list and from searches, and follows access', async () => {
  const [ana, budi] = [await joined('ana'), await joined('budi')];
  const id = randomUUID();
  const cover = 'data:image/jpeg;base64,/9j/4AAQ';
  expect((await ana.call('POST', '/notes', { id, title: 'Plan', body: '', cover })).body).toMatchObject({ cover });
  const [listed] = (await ana.call('GET', '/notes')).body;
  expect(listed).toMatchObject({ hasCover: true });
  expect(listed).not.toHaveProperty('cover');
  expect((await ana.call('GET', '/notes/search', undefined, { 'X-Search': 'jpeg' })).body).toEqual([]);

  expect((await budi.call('GET', `/notes/${id}/cover`)).status).toBe(404);
  await ana.call('PUT', `/notes/${id}/access/${budi.uid}`, { access: 'view' });
  expect((await budi.call('GET', `/notes/${id}/cover`)).body).toEqual({ cover });

  // Changing only the text keeps the cover.
  expect((await ana.call('PATCH', `/notes/${id}`, { version: 1, body: 'New' })).body).toMatchObject({ cover });
  await ana.call('PATCH', `/notes/${id}`, { version: 2, cover: '' });
  expect((await ana.call('GET', '/notes')).body[0]).not.toHaveProperty('hasCover');
});

test('AC9.5 only small pictures are taken as a cover', async () => {
  const ana = await joined('ana');
  const create = async (cover: string) =>
    (await ana.call('POST', '/notes', { id: randomUUID(), title: 'x', body: '', cover })).status;
  expect(await create('https://example.com/track.png')).toBe(400);
  expect(await create('data:image/svg+xml;base64,PHN2Zz4=')).toBe(400);
  expect(await create(`data:image/png;base64,${'A'.repeat(200_000)}`)).toBe(400);
  // The longest cover and text together still fit.
  const cover = 'data:image/jpeg;base64,'.padEnd(200_000, 'A');
  const largest = { id: randomUUID(), title: 'x', body: '好'.repeat(100_000), cover };
  expect((await ana.call('POST', '/notes', largest)).status).toBe(201);
});
