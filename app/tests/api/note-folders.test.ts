import { randomUUID } from 'node:crypto';
import { expect, test } from 'vitest';
import { type Caller, clearBeforeEach, joined } from './support.js';

clearBeforeEach();

const make = async (owner: Caller, name: string, parent = '') => {
  const id = randomUUID();
  return { id, reply: await owner.call('POST', '/note-folders', { id, name, parent }) };
};
const names = async (owner: Caller) =>
  (await owner.call('GET', '/note-folders')).body.map(({ name }: { name: string }) => name).sort();

test('AC9.6 folders go two levels deep, and belong to one person', async () => {
  const [ana, budi] = [await joined('ana'), await joined('budi')];
  expect((await ana.call('GET', '/note-folders')).body).toEqual([]);
  const work = await make(ana, '  Work ');
  expect(work.reply).toMatchObject({ status: 201, body: { name: 'Work', parent: '' } });
  const plans = await make(ana, 'Plans', work.id);
  expect(plans.reply.status).toBe(201);
  expect((await make(ana, 'Too deep', plans.id)).reply).toMatchObject({
    status: 400,
    body: { message: 'A folder inside another folder cannot hold more folders.' },
  });
  expect((await make(ana, 'Lost', randomUUID())).reply.status).toBe(400);
  expect((await make(ana, ' ')).reply.body.fields).toEqual({ name: 'Enter a name.' });
  // Sent again because the answer was lost.
  await ana.call('POST', '/note-folders', { id: work.id, name: 'Work', parent: '' });
  expect(await names(ana)).toEqual(['Plans', 'Work']);

  expect(await names(budi)).toEqual([]);
  expect((await make(budi, 'Inside', work.id)).reply.status).toBe(400);
  expect((await budi.call('PATCH', `/note-folders/${work.id}`, { name: 'Taken' })).status).toBe(404);
  expect((await budi.call('DELETE', `/note-folders/${work.id}`)).status).toBe(404);

  expect((await ana.call('PATCH', `/note-folders/${work.id}`, { name: 'Office' })).status).toBe(204);
  expect(await names(ana)).toEqual(['Office', 'Plans']);
  expect((await ana.call('DELETE', `/note-folders/${work.id}`)).status).toBe(204);
  expect(await names(ana)).toEqual([]);
});

test('AC9.6 only the owner moves a note, and only they see its folder', async () => {
  const [ana, budi] = [await joined('ana'), await joined('budi')];
  const [work, home] = [await make(ana, 'Work'), await make(ana, 'Home')];
  const id = randomUUID();
  const created = await ana.call('POST', '/notes', { id, title: 'Plan', body: '', folder: work.id });
  expect(created.body).toMatchObject({ folder: work.id, createdAt: expect.any(Number) });
  await ana.call('PUT', `/notes/${id}/access/${budi.uid}`, { access: 'edit' });
  expect((await budi.call('GET', `/notes/${id}`)).body).not.toHaveProperty('folder');
  expect((await budi.call('GET', '/notes')).body[0]).not.toHaveProperty('folder');
  expect((await budi.call('PUT', `/notes/${id}/folder`, { folder: '' })).status).toBe(403);
  await budi.call('PATCH', `/notes/${id}`, { version: 1, body: 'Better', folder: home.id });
  expect((await ana.call('GET', `/notes/${id}`)).body).toMatchObject({ body: 'Better', folder: work.id });

  expect((await ana.call('PUT', `/notes/${id}/folder`, { folder: home.id })).status).toBe(204);
  // Moving is no change to the text, so it stops nobody's save.
  expect((await ana.call('GET', '/notes')).body[0]).toMatchObject({ folder: home.id, version: 2 });
  await ana.call('DELETE', `/note-folders/${home.id}`);
  expect((await ana.call('GET', `/notes/${id}`)).status).toBe(200);
});

test('AC9.7 AC12.1 tags are tidied, limited and found', async () => {
  const ana = await joined('ana');
  const id = randomUUID();
  const create = (tags: string[], own = randomUUID()) =>
    ana.call('POST', '/notes', { id: own, title: 'Plan', body: '', tags });
  expect((await create([' Garden ', 'garden', 'Work'], id)).body.tags).toEqual(['garden', 'work']);
  expect((await ana.call('GET', '/notes')).body[0].tags).toEqual(['garden', 'work']);
  const search = (text: string) => ana.call('GET', '/notes/search', undefined, { 'X-Search': text });
  expect((await search('GARD')).body).toMatchObject([{ item: { id, tags: ['garden', 'work'] } }]);
  expect((await create(['a'.repeat(31)])).body.fields).toEqual({ 'tags.0': 'Use at most 30 characters for each tag.' });
  expect((await create(Array.from({ length: 11 }, (_, index) => `t${index}`))).body.fields).toEqual({
    tags: 'Use at most 10 tags.',
  });
  const save = () => ana.call('PATCH', `/notes/${id}`, { version: 1, tags: ['home'] });
  expect((await save()).body.tags).toEqual(['home']);
  // Sent again because the answer was lost.
  expect((await save()).status).toBe(200);
});
