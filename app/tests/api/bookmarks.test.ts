import { randomUUID } from 'node:crypto';
import { expect, test } from 'vitest';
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
