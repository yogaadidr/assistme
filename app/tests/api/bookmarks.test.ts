import { randomUUID } from 'node:crypto';
import { expect, test } from 'vitest';
import { db } from '../../server/firebase.js';
import { clearBeforeEach, joined } from './support.js';

clearBeforeEach();

async function start() {
  const ana = await joined('ana');
  const id = randomUUID();
  await ana.call('POST', '/bookmark-folders', { id, title: 'Links' });
  const entries = `/bookmark-folders/${id}/entries`;
  const add = (url: string, title = '', description = '') =>
    ana.call('POST', entries, { id: randomUUID(), url, title, description });
  return { ana, entries, add };
}

test('AC11.1 without a title, the site name is used', async () => {
  const { ana, entries, add } = await start();
  const saved = (await add('https://example.com/page')).body;
  expect(saved).toMatchObject({ title: 'example.com', url: 'https://example.com/page' });
  const change = (version: number, patch: object) => ana.call('PATCH', `${entries}/${saved.id}`, { version, ...patch });
  expect((await change(1, { title: 'Mine' })).body.title).toBe('Mine');
  expect((await change(2, { title: '' })).body.title).toBe('example.com');
});

test('AC11.2 https:// is added to an address without it', async () => {
  const { add } = await start();
  for (const [typed, stored] of [
    [' example.com ', 'https://example.com'],
    ['example.com:8080/x', 'https://example.com:8080/x'],
    ['localhost:3000', 'https://localhost:3000'],
    ['example.com/a?next=http://b.com', 'https://example.com/a?next=http://b.com'],
    ['HTTP://example.com', 'HTTP://example.com'],
  ] as const) {
    expect(await add(typed)).toMatchObject({ status: 201, body: { url: stored } });
  }
});

test('AC11.3 other kinds of address and invalid ones are refused with the reason', async () => {
  const { ana, entries, add } = await start();
  const invalid = 'Enter a valid web address that starts with http:// or https://.';
  for (const typed of [
    'javascript:alert(1)',
    ' JavaScript:alert(1)',
    'java\nscript:alert(1)',
    'file:///etc/passwd',
    'data:text/html,hi',
    'mailto:ana@example.com',
    'two words',
    'https://',
  ]) {
    expect(await add(typed), typed).toMatchObject({ status: 400, body: { fields: { url: invalid } } });
  }
  expect((await add('  ')).body.fields).toEqual({ url: 'Enter a web address.' });
  const { id } = (await add('example.com')).body;
  expect((await ana.call('PATCH', `${entries}/${id}`, { version: 1, url: 'javascript:alert(1)' })).status).toBe(400);
});

test('limits are checked, counting the added prefix, and the same address may be saved twice', async () => {
  const { add } = await start();
  const longest = `https://example.com/${'a'.repeat(2028)}`;
  expect((await add(longest, 'a'.repeat(200), 'b'.repeat(2000))).status).toBe(201);
  expect((await add(longest)).status).toBe(201);
  expect((await add(`${longest}a`, 'a'.repeat(201), 'b'.repeat(2001))).body.fields).toEqual({
    url: 'Use at most 2,048 characters.',
    title: 'Use at most 200 characters.',
    description: 'Use at most 2,000 characters.',
  });
});

test('AC11.5 a cover is stored beside its bookmark, follows access and is deleted with it', async () => {
  const [ana, budi] = [await joined('ana'), await joined('budi')];
  const folder = randomUUID();
  const path = `/bookmark-folders/${folder}`;
  await ana.call('POST', '/bookmark-folders', { id: folder, title: 'Reading' });
  const cover = 'data:image/jpeg;base64,/9j/4AAQ';
  const add = async (rest: object) => {
    const id = randomUUID();
    const sent = { id, url: 'https://example.com', title: '', description: '', ...rest };
    return { id, reply: await ana.call('POST', `${path}/entries`, sent) };
  };
  const covers = async () => (await db.collection(`bookmarkFolders/${folder}/covers`).get()).size;

  const { id, reply } = await add({ cover });
  expect(reply.body).toMatchObject({ hasCover: true });
  expect(reply.body).not.toHaveProperty('cover');
  expect((await ana.call('GET', path)).body.entries[0]).not.toHaveProperty('cover');
  const entry = `${path}/entries/${id}`;
  expect((await budi.call('GET', `${entry}/cover`)).status).toBe(404);
  await ana.call('PUT', `${path}/access/${budi.uid}`, { access: 'view' });
  expect((await budi.call('GET', `${entry}/cover`)).body).toEqual({ cover });
  expect((await add({ cover: 'https://example.com/track.png' })).reply.status).toBe(400);

  // Changing only the text keeps the cover, and another cover from an old version is a conflict.
  expect((await ana.call('PATCH', entry, { version: 1, title: 'New' })).body).toMatchObject({ hasCover: true });
  const other = 'data:image/jpeg;base64,AAAA';
  expect(await ana.call('PATCH', entry, { version: 1, cover: other })).toMatchObject({
    status: 409,
    body: { latest: { cover, title: 'New' } },
  });
  expect((await ana.call('PATCH', entry, { version: 2, cover: other })).status).toBe(200);
  expect((await ana.call('PATCH', entry, { version: 2, cover: other })).status).toBe(200);
  expect((await ana.call('GET', `${entry}/cover`)).body).toEqual({ cover: other });
  expect((await ana.call('PATCH', entry, { version: 4, cover: '' })).body).toMatchObject({ hasCover: false });
  expect(await covers()).toBe(0);

  const second = await add({ cover });
  await add({ cover });
  expect(await covers()).toBe(2);
  await ana.call('DELETE', `${path}/entries/${second.id}`);
  expect(await covers()).toBe(1);
  await ana.call('DELETE', path);
  expect(await covers()).toBe(0);
});

test('AC11.6 a bookmark moves with its cover, only between folders the person can edit', async () => {
  const [ana, budi] = [await joined('ana'), await joined('budi')];
  const make = async (owner: typeof ana, title: string) => {
    const id = randomUUID();
    await owner.call('POST', '/bookmark-folders', { id, title });
    return id;
  };
  const [from, to, theirs] = [await make(ana, 'From'), await make(ana, 'To'), await make(budi, 'Theirs')];
  const cover = 'data:image/jpeg;base64,/9j/4AAQ';
  const id = randomUUID();
  const path = (folder: string) => `/bookmark-folders/${folder}/entries/${id}`;
  const sent = { id, url: 'https://example.com', title: 'Site', description: '', cover };
  const { createdAt } = (await ana.call('POST', `/bookmark-folders/${from}/entries`, sent)).body;
  const inside = async (folder: string) => (await ana.call('GET', `/bookmark-folders/${folder}`)).body.entries;
  const stored = async (folder: string) => {
    const ref = db.doc(`bookmarkFolders/${folder}`);
    return { counts: (await ref.get()).get('pageCounts'), covers: (await ref.collection('covers').get()).size };
  };

  // No access, only viewing, and a folder that does not exist: nothing moves.
  expect((await ana.call('PATCH', path(from), { version: 1, folder: theirs })).status).toBe(404);
  await budi.call('PUT', `/bookmark-folders/${theirs}/access/${ana.uid}`, { access: 'view' });
  expect((await ana.call('PATCH', path(from), { version: 1, folder: theirs })).status).toBe(403);
  expect((await ana.call('PATCH', path(from), { version: 1, folder: randomUUID() })).status).toBe(404);
  await ana.call('PUT', `/bookmark-folders/${from}/access/${budi.uid}`, { access: 'view' });
  expect((await budi.call('PATCH', path(from), { version: 1, folder: theirs })).status).toBe(403);
  expect(await stored(from)).toEqual({ counts: [1], covers: 1 });

  // The changed text goes along, and sending it again changes nothing.
  for (let time = 0; time < 2; time++) {
    const reply = await ana.call('PATCH', path(from), { version: 1, title: 'New', folder: to });
    expect(reply).toMatchObject({ status: 200, body: { id, title: 'New', version: 2, createdAt, hasCover: true } });
  }
  expect(await inside(from)).toEqual([]);
  expect(await inside(to)).toMatchObject([{ id, title: 'New' }]);
  expect(await stored(from)).toEqual({ counts: [0], covers: 0 });
  expect(await stored(to)).toEqual({ counts: [1], covers: 1 });
  expect((await ana.call('GET', `${path(to)}/cover`)).body).toEqual({ cover });

  // A save from an old version does not move it, and the folder it is in is no move.
  expect((await ana.call('PATCH', path(to), { version: 1, title: 'Old', folder: from })).status).toBe(409);
  expect((await ana.call('PATCH', path(to), { version: 2, folder: to })).status).toBe(200);
  // It can go to someone else's folder that the person can edit, without its cover here.
  await budi.call('PUT', `/bookmark-folders/${theirs}/access/${ana.uid}`, { access: 'edit' });
  expect((await ana.call('PATCH', path(to), { version: 3, cover: '', folder: theirs })).body.hasCover).toBe(false);
  expect(await stored(to)).toEqual({ counts: [0], covers: 0 });
  expect(await stored(theirs)).toEqual({ counts: [1], covers: 0 });
});
