import { randomUUID } from 'node:crypto';
import { expect, test } from 'vitest';
import { clearBeforeEach, joined } from './support.js';

clearBeforeEach();

async function start() {
  const ana = await joined('ana');
  const list = `/todo-lists/${(await ana.call('GET', '/todo-lists')).body[0].id}`;
  const add = (task: object) =>
    ana.call('POST', `${list}/entries`, { id: randomUUID(), title: 'Task', description: '', dueDate: '', ...task });
  return { ana, list, add };
}

test('AC7.1 the first list accepts tasks and can be renamed', async () => {
  const { ana, list, add } = await start();
  expect(await add({ title: '  Call  ', dueDate: '2026-12-31' })).toMatchObject({
    status: 201,
    body: { title: 'Call', dueDate: '2026-12-31', completedAt: null, version: 1 },
  });
  await ana.call('PATCH', list, { version: 1, title: 'Work' });
  expect((await ana.call('GET', list)).body).toMatchObject({ title: 'Work', entries: [{ title: 'Call' }] });
  expect((await ana.call('GET', '/todo-lists')).body[0]).not.toHaveProperty('entries');
});

test('limits are checked and each field gets its reason', async () => {
  const { add } = await start();
  expect((await add({ title: ' ' })).body.fields).toEqual({ title: 'Enter a title.' });
  expect((await add({ title: 'a'.repeat(201), description: 'b'.repeat(2001), dueDate: '2026-02-30' })).body.fields).toEqual({
    title: 'Use at most 200 characters.',
    description: 'Use at most 2,000 characters.',
    dueDate: 'Enter a valid date.',
  });
  expect((await add({ title: 'a'.repeat(200), description: 'b'.repeat(2000) })).status).toBe(201);
});

test('AC8.4 AC8.6 a task moves, is completed and reopened, and remembers its column', async () => {
  const { ana, list, add } = await start();
  const { id } = (await add({ title: 'Call', description: 'Ask about Monday' })).body;
  const set = async (version: number, change: object) =>
    (await ana.call('PATCH', `${list}/entries/${id}`, { version, ...change })).body;
  expect(await set(1, { column: 'doing' })).toMatchObject({ column: 'doing', completedAt: null });
  const done = await set(2, { column: 'done' });
  expect(done).toMatchObject({ title: 'Call', description: 'Ask about Monday', column: 'doing', version: 3 });
  expect(done.completedAt).toBeGreaterThan(0);
  // Sent again because the answer was lost.
  expect(await set(2, { column: 'done' })).toMatchObject({ completedAt: done.completedAt });
  expect(await set(4, { title: 'Renamed' })).toMatchObject({ column: 'doing', completedAt: done.completedAt });
  expect(await set(5, { column: 'todo' })).toMatchObject({ column: 'todo', completedAt: null });
  expect((await ana.call('PATCH', `${list}/entries/${id}`, { version: 6, column: '../x' })).status).toBe(400);
});

test('AC8.1 a task is added straight to a column', async () => {
  const { add } = await start();
  expect((await add({ column: 'doing' })).body).toMatchObject({ column: 'doing', completedAt: null });
  expect((await add({ column: 'done' })).body.completedAt).toBeGreaterThan(0);
});

test('AC7.3 AC7.4 a board gets its own columns and color', async () => {
  const { ana, list } = await start();
  const [todo, doing, done] = (await ana.call('GET', list)).body.columns;
  expect([todo.name, doing.name, done.name]).toEqual(['To do', 'In progress', 'Done']);
  const columns = [todo, { id: randomUUID(), name: 'Review' }, { ...done, name: 'Shipped' }];
  const save = (version: number) => ana.call('PATCH', list, { version, columns, color: 'red' });
  expect(await save(1)).toMatchObject({ status: 200, body: { columns, color: 'red', version: 2 } });
  // Sent again because the answer was lost.
  expect((await save(1)).status).toBe(200);
  expect(await ana.call('PATCH', list, { version: 1, color: 'blue' })).toMatchObject({
    status: 409,
    body: { latest: { color: 'red', columns } },
  });
  const [summary] = (await ana.call('GET', '/todo-lists')).body;
  expect(summary).toMatchObject({ color: 'red' });
  expect(summary).not.toHaveProperty('columns');

  const refused = async (change: object) => (await ana.call('PATCH', list, { version: 3, ...change })).body.fields;
  expect(await refused({ columns: [todo, { ...doing, name: ' ' }, done] })).toEqual({ 'columns.1.name': 'Enter a name.' });
  expect(await refused({ columns: [done, todo] })).toEqual({ columns: 'The column for completed tasks comes last.' });
  expect(await refused({ columns: [todo, todo, done] })).toHaveProperty('columns');
  expect(await refused({ columns: [done] })).toHaveProperty('columns');
  expect(await refused({ color: 'url(x)' })).toHaveProperty('color');
});
