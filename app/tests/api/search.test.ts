import { randomUUID } from 'node:crypto';
import { expect, test } from 'vitest';
import type { Match } from '../../shared/types.js';
import { type Caller, clearBeforeEach, joined } from './support.js';

clearBeforeEach();

const search = (person: Caller, tool: string, text: string) =>
  person.call('GET', `${tool}/search`, undefined, { 'X-Search': encodeURIComponent(text) });

async function create(owner: Caller, tool: string, title: string, content: object = {}, entries: object[] = []) {
  const id = randomUUID();
  await owner.call('POST', tool, { id, title, ...content });
  for (const entry of entries) await owner.call('POST', `${tool}/${id}/entries`, { id: randomUUID(), ...entry });
  return `${tool}/${id}`;
}

/** Each match as "item" or "item > entry". */
const found = (matches: Match<any>[]) =>
  matches.map(({ item, entry }) => (entry ? `${item.title} > ${entry.title}` : item.title)).sort();

const tools = [
  {
    tool: '/notes',
    fill: (owner: Caller, name: string) => create(owner, '/notes', name, { body: 'About the GARDEN fence' }),
    expected: ['Mine', 'Shared'],
  },
  {
    tool: '/todo-lists',
    fill: (owner: Caller, name: string) =>
      create(owner, '/todo-lists', name, {}, [
        { title: 'Gardening', description: '', dueDate: '' },
        { title: 'Call', description: 'about the garden', dueDate: '' },
        { title: 'Unrelated', description: '', dueDate: '' },
      ]),
    expected: ['Mine > Call', 'Mine > Gardening', 'Shared > Call', 'Shared > Gardening'],
  },
  {
    tool: '/bookmark-folders',
    fill: (owner: Caller, name: string) =>
      create(owner, '/bookmark-folders', name, {}, [
        { title: 'Shop', description: '', url: 'https://example.com/Gardens' },
        { title: 'Tips', description: 'For the garden', url: 'https://example.com' },
        { title: 'Unrelated', description: '', url: 'https://example.com' },
      ]),
    expected: ['Mine > Shop', 'Mine > Tips', 'Shared > Shop', 'Shared > Tips'],
  },
];

for (const { tool, fill, expected } of tools) {
  test(`AC12.1 AC12.2 ${tool} finds text in own and shared items, and in nothing else`, async () => {
    const [ana, budi] = [await joined('ana'), await joined('budi')];
    await fill(ana, 'Mine');
    const shared = await fill(budi, 'Shared');
    await fill(budi, 'Private');
    await budi.call('PUT', `${shared}/access/${ana.uid}`, { access: 'view' });
    expect(found((await search(ana, tool, ' gArDe ')).body)).toEqual(expected);
    // A title of an item, not of an entry.
    expect(found((await search(ana, tool, 'SHAR')).body)).toEqual(['Shared']);
    expect((await search(ana, tool, 'nothing like this')).body).toEqual([]);
    expect((await search(ana, tool, '')).status).toBe(400);
  });
}

test('search accepts any script and refuses unreadable text', async () => {
  const ana = await joined('ana');
  await create(ana, '/notes', 'Café 好', { body: '' });
  expect(found((await search(ana, '/notes', 'CAFÉ 好')).body)).toEqual(['Café 好']);
  expect((await ana.call('GET', '/notes/search', undefined, { 'X-Search': '%E0%A4%A' })).status).toBe(400);
});
