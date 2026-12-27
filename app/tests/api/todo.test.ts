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

test('AC8.4 a task is completed and reopened without touching its text', async () => {
  const { ana, list, add } = await start();
  const { id } = (await add({ title: 'Call', description: 'Ask about Monday' })).body;
  const set = (version: number, completed: boolean) =>
    ana.call('PATCH', `${list}/entries/${id}`, { version, completed });
  const done = (await set(1, true)).body;
  expect(done).toMatchObject({ title: 'Call', description: 'Ask about Monday', version: 2 });
  expect(done.completedAt).toBeGreaterThan(0);
  // Sent again because the answer was lost.
  expect(await set(1, true)).toMatchObject({ status: 200, body: { completedAt: done.completedAt } });
  expect((await set(3, false)).body.completedAt).toBeNull();
});

test('AC8.6 a task is started, completed and put back, and remembers that it was started', async () => {
  const { ana, list, add } = await start();
  const { id, started } = (await add({})).body;
  expect(started).toBe(false);
  const set = async (version: number, change: object) =>
    (await ana.call('PATCH', `${list}/entries/${id}`, { version, ...change })).body;
  expect(await set(1, { started: true, completed: false })).toMatchObject({ started: true, completedAt: null });
  expect(await set(2, { completed: true })).toMatchObject({ started: true, completedAt: expect.any(Number) });
  expect(await set(3, { title: 'Renamed' })).toMatchObject({ started: true, completedAt: expect.any(Number) });
  expect(await set(4, { completed: false })).toMatchObject({ started: true, completedAt: null });
  expect(await set(5, { started: false, completed: false })).toMatchObject({ started: false, completedAt: null });
  expect((await ana.call('PATCH', `${list}/entries/${id}`, { version: 6, started: 'yes' })).status).toBe(400);
});
