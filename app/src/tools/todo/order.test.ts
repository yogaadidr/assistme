import { expect, test } from 'vitest';
import { defaultColumns, type Task } from '../../../shared/types';
import { columnOf, inColumn, inOrder, isOverdue, openColumnOf } from './order';

const task = (id: string, rest: Partial<Task>): Task => ({
  id,
  title: id,
  description: '',
  dueDate: '',
  completedAt: null,
  createdAt: 0,
  version: 1,
  ...rest,
});

test('AC8.2 open tasks by date then age, undated last, completed after them, latest first', () => {
  const tasks = [
    task('done first', { completedAt: 10, dueDate: '2026-01-01' }),
    task('undated new', { createdAt: 9 }),
    task('later', { dueDate: '2027-01-01', createdAt: 1 }),
    task('done last', { completedAt: 20 }),
    task('undated old', { createdAt: 2 }),
    task('sooner, new', { dueDate: '2026-12-31', createdAt: 8 }),
    task('sooner, old', { dueDate: '2026-12-31', createdAt: 3 }),
  ];
  const expected = ['sooner, old', 'sooner, new', 'later', 'undated old', 'undated new', 'done last', 'done first'];
  expect(inOrder(tasks).map(({ id }) => id)).toEqual(expected);
  expect(inOrder(tasks.toReversed()).map(({ id }) => id)).toEqual(expected);
});

test('AC8.3 overdue starts the day after the due date, by the local calendar', () => {
  const open = { dueDate: '2026-03-09', completedAt: null };
  expect(isOverdue(open, new Date(2026, 2, 9, 23, 59))).toBe(false);
  expect(isOverdue(open, new Date(2026, 2, 10, 0, 0))).toBe(true);
  expect(isOverdue({ ...open, completedAt: 1 }, new Date(2026, 2, 10))).toBe(false);
  expect(isOverdue({ ...open, dueDate: '' }, new Date(2026, 2, 10))).toBe(false);
});

test('AC8.6 a task is in the column it was moved to, and returns there after Done', () => {
  for (const { id } of defaultColumns) expect(columnOf(inColumn(task('any', {}), id), defaultColumns)).toBe(id);
  const completed = inColumn(task('moved', { column: 'doing' }), 'done');
  expect(columnOf(completed, defaultColumns)).toBe('done');
  expect(openColumnOf(completed, defaultColumns)).toBe('doing');
});

test('AC7.3 tasks from before custom columns, or whose column was deleted, still have a place', () => {
  expect(columnOf(task('old', {}), defaultColumns)).toBe('todo');
  expect(columnOf(task('old, started', { started: true }), defaultColumns)).toBe('doing');
  expect(columnOf(task('old, moved back', { started: true, column: 'todo' }), defaultColumns)).toBe('todo');
  const columns = [{ id: 'new', name: 'New' }, defaultColumns[2]!];
  expect(columnOf(task('any', { column: 'doing' }), columns)).toBe('new');
  expect(columnOf(task('any', { started: true }), columns)).toBe('new');
});
