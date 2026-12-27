import { randomUUID } from 'node:crypto';
import { expect, test } from 'vitest';
import { clearBeforeEach, joined } from './support.js';

clearBeforeEach();

const task = { title: 'Entry', description: '', dueDate: '' };
const bookmark = { title: 'Entry', description: '', url: 'https://example.com' };
const kinds = [
  { path: '/notes', content: { body: 'Text' }, entry: undefined },
  { path: '/todo-lists', content: {}, entry: task },
  { path: '/bookmark-folders', content: {}, entry: bookmark },
];

for (const { path, content, entry } of kinds) {
  test(`AC-NFR5 every row of the access table holds for ${path}`, async () => {
    const [owner, editor, viewer, other] = [
      await joined('owner'),
      await joined('editor'),
      await joined('viewer'),
      await joined('other'),
    ];
    const admin = await joined('admin', 'admin');

    /** A fresh item for each attempt, shared with the editor and the viewer. */
    const make = async () => {
      const item = `${path}/${randomUUID()}`;
      await owner.call('POST', path, { id: item.split('/').pop(), title: 'Item', ...content });
      await owner.call('PUT', `${item}/access/${editor.uid}`, { access: 'edit' });
      await owner.call('PUT', `${item}/access/${viewer.uid}`, { access: 'view' });
      const inside = `${item}/entries/${randomUUID()}`;
      if (entry) await owner.call('POST', `${item}/entries`, { id: inside.split('/').pop(), ...entry });
      return { item, inside };
    };
    type Place = Awaited<ReturnType<typeof make>>;
    type Attempt = [method: string, address: (place: Place) => string, body?: () => object];

    const read: Attempt[] = [['GET', ({ item }) => item]];
    const change: Attempt[] = [['PATCH', ({ item }) => item, () => ({ version: 1, title: 'New' })]];
    if (entry) {
      change.push(
        ['POST', ({ item }) => `${item}/entries`, () => ({ id: randomUUID(), ...entry })],
        ['PATCH', ({ inside }) => inside, () => ({ version: 1, title: 'New' })],
        ['DELETE', ({ inside }) => inside],
      );
    }
    const share: Attempt[] = [
      ['PUT', ({ item }) => `${item}/access/${other.uid}`, () => ({ access: 'view' })],
      ['PUT', ({ item }) => `${item}/access/${viewer.uid}`, () => ({ access: 'edit' })],
    ];
    const remove: Attempt[] = [['DELETE', ({ item }) => item]];

    const table: [Attempt[], owner: boolean, editor: boolean, viewer: boolean][] = [
      [read, true, true, true],
      [change, true, true, false],
      [share, true, false, false],
      [remove, true, false, false],
    ];
    await Promise.all(
      table.flatMap(([attempts, ...allowed]) =>
        attempts.flatMap(([method, address, body]) =>
          [owner, editor, viewer, other, admin].map(async (person, column) => {
            const place = await make();
            const reply = await person.call(method, address(place), body?.());
            const expected = column > 2 ? [404] : allowed[column] ? [200, 201, 204] : [403];
            expect(expected, `${person.name}: ${method} ${address(place)}`).toContain(reply.status);
          }),
        ),
      ),
    );

    const { item } = await make();
    for (const person of [editor, viewer]) {
      expect((await person.call('DELETE', `${item}/access/${person.uid}`)).status).toBe(204);
      expect((await person.call('GET', item)).status).toBe(404);
    }
    for (const person of [other, admin]) {
      expect((await person.call('DELETE', `${item}/access/${person.uid}`)).status).toBe(404);
    }
  });
}
