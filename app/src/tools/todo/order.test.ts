import { expect, test } from 'vitest';
import type { Task } from '../../../shared/types';
import { columnOf, columns, inOrder, isOverdue, progressIn, withProgress } from './order';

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

test('AC8.6 each column leads to itself, and tasks from before the board are still to do', () => {
  expect(columnOf(task('old', {}))).toBe('todo');
  for (const { id } of columns) expect(columnOf(withProgress(task('any', {}), progressIn[id]))).toBe(id);
  const completed = withProgress(task('started', { started: true }), { completed: true });
  expect(columnOf(completed)).toBe('done');
  expect(columnOf(withProgress(completed, { completed: false }))).toBe('doing');
});
