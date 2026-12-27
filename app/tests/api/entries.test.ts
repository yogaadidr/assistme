import { randomUUID } from 'node:crypto';
import { expect, test } from 'vitest';
import { db } from '../../server/firebase.js';
import { type Caller, clearBeforeEach, joined } from './support.js';

clearBeforeEach();

async function newList(owner: Caller) {
  const id = randomUUID();
  await owner.call('POST', '/todo-lists', { id, title: 'Plan' });
  return { id, path: `/todo-lists/${id}`, doc: db.doc(`todoLists/${id}`) };
}

const task = (title: string, id: string = randomUUID()) => ({ id, title, description: '', dueDate: '' });

const stored = (count: number) =>
  Object.fromEntries(
    Array.from({ length: count }, () => {
      const { id, ...rest } = task('Stored');
      return [id, { ...rest, completedAt: null, version: 1, createdAt: 1 }];
    }),
  );

const counts = async (list: { doc: FirebaseFirestore.DocumentReference }) => (await list.doc.get()).get('pageCounts');

test('the 51st entry starts a second page, and freed space is used again', async () => {
  const ana = await joined('ana');
  const list = await newList(ana);
  await list.doc.update({ pageCounts: [49] });
  await list.doc.collection('pages').doc('0').set({ entries: stored(49) });

  const fiftieth = task('Fiftieth');
  expect((await ana.call('POST', `${list.path}/entries`, fiftieth)).status).toBe(201);
  expect((await ana.call('POST', `${list.path}/entries`, task('Next page'))).status).toBe(201);
  expect(await counts(list)).toEqual([50, 1]);
  expect((await ana.call('GET', list.path)).body.entries).toHaveLength(51);

  expect((await ana.call('DELETE', `${list.path}/entries/${fiftieth.id}`)).status).toBe(204);
  expect(await counts(list)).toEqual([49, 1]);
  await ana.call('POST', `${list.path}/entries`, task('Reuses space'));
  expect(await counts(list)).toEqual([50, 1]);
});

test('a page holds 50 bookmarks with every field at its longest', async () => {
  const ana = await joined('ana');
  const id = randomUUID();
  await ana.call('POST', '/bookmark-folders', { id, title: 'Full' });
  // A script that takes three bytes for each character.
  const long = (length: number) => '好'.repeat(length);
  const longest = { url: `https://a.id/${long(2035)}`, title: long(200), description: long(2000) };
  const add = () => ana.call('POST', `/bookmark-folders/${id}/entries`, { id: randomUUID(), ...longest });
  const { id: _, ...first } = (await add()).body;
  const entries = Object.fromEntries(Array.from({ length: 49 }, () => [randomUUID(), first]));
  await db.doc(`bookmarkFolders/${id}/pages/0`).set({ entries });
  await db.doc(`bookmarkFolders/${id}`).update({ pageCounts: [49] });
  expect((await add()).status).toBe(201);
  const folder = await db.doc(`bookmarkFolders/${id}`).get();
  expect(folder.get('pageCounts')).toEqual([50]);
  expect((await ana.call('GET', `/bookmark-folders/${id}`)).body.entries).toHaveLength(50);
});

test('entries added at the same moment are all kept', async () => {
  const ana = await joined('ana');
  const list = await newList(ana);
  const replies = await Promise.all(['One', 'Two'].map((title) => ana.call('POST', `${list.path}/entries`, task(title))));
  expect(replies.map((reply) => reply.status)).toEqual([201, 201]);
  expect(await counts(list)).toEqual([2]);
  expect((await ana.call('GET', list.path)).body.entries).toHaveLength(2);
});

test('adding the same entry twice at once adds it once', async () => {
  const ana = await joined('ana');
  const list = await newList(ana);
  const same = task('Once');
  const replies = await Promise.all([same, same].map((entry) => ana.call('POST', `${list.path}/entries`, entry)));
  expect(replies.map((reply) => reply.status)).toEqual([201, 201]);
  expect(replies[0]!.body).toEqual(replies[1]!.body);
  expect(await counts(list)).toEqual([1]);
});

test('AC14.2 changes to different entries are both kept', async () => {
  const [ana, budi] = [await joined('ana'), await joined('budi')];
  const list = await newList(ana);
  await ana.call('PUT', `${list.path}/access/${budi.uid}`, { access: 'edit' });
  const [one, two] = [task('One'), task('Two')];
  for (const entry of [one, two]) await ana.call('POST', `${list.path}/entries`, entry);
  const replies = await Promise.all([
    ana.call('PATCH', `${list.path}/entries/${one.id}`, { version: 1, title: 'From Ana' }),
    budi.call('PATCH', `${list.path}/entries/${two.id}`, { version: 1, title: 'From Budi' }),
  ]);
  expect(replies.map((reply) => reply.status)).toEqual([200, 200]);
  const { entries } = (await ana.call('GET', list.path)).body;
  expect(entries.map((entry: { title: string }) => entry.title).sort()).toEqual(['From Ana', 'From Budi']);
});

test('AC14.1 the second change to one entry is stopped and returns the latest', async () => {
  const ana = await joined('ana');
  const list = await newList(ana);
  const one = task('One');
  await ana.call('POST', `${list.path}/entries`, one);
  const save = (version: number, title: string) =>
    ana.call('PATCH', `${list.path}/entries/${one.id}`, { version, title });
  expect((await save(1, 'First')).body).toMatchObject({ id: one.id, title: 'First', version: 2 });
  expect(await save(1, 'Second')).toMatchObject({
    status: 409,
    body: { code: 'stale', latest: { id: one.id, title: 'First', version: 2 } },
  });
  // The answer to the first save was lost, so it is sent again.
  expect((await save(1, 'First')).status).toBe(200);
});

test('AC15.2 deleting an item deletes all its pages, for everyone', async () => {
  const [ana, budi] = [await joined('ana'), await joined('budi')];
  const list = await newList(ana);
  await ana.call('PUT', `${list.path}/access/${budi.uid}`, { access: 'edit' });
  for (const [page, count] of [50, 50, 3].entries()) {
    await list.doc.collection('pages').doc(String(page)).set({ entries: stored(count) });
  }
  await list.doc.update({ pageCounts: [50, 50, 3] });
  expect((await budi.call('GET', list.path)).body.entries).toHaveLength(103);
  expect((await ana.call('DELETE', list.path)).status).toBe(204);
  expect((await list.doc.collection('pages').get()).size).toBe(0);
  expect((await budi.call('GET', list.path)).status).toBe(404);
});

test('AC15.3 acting on a deleted entry says it is no longer available', async () => {
  const ana = await joined('ana');
  const list = await newList(ana);
  const missing = `${list.path}/entries/${randomUUID()}`;
  const answer = { status: 404, body: { message: 'This is no longer available.' } };
  expect(await ana.call('PATCH', missing, { version: 1, title: 'Late' })).toMatchObject(answer);
  expect(await ana.call('DELETE', missing)).toMatchObject(answer);
});
