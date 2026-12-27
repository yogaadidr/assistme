import type { Task } from '../../../shared/types';

export const columns = [
  { id: 'todo', name: 'To do' },
  { id: 'doing', name: 'In progress' },
  { id: 'done', name: 'Done' },
] as const;
export type Column = (typeof columns)[number]['id'];

/** The part of a task that decides its column, as sent to the API. */
export interface Progress {
  started?: boolean;
  completed: boolean;
}

/** What puts a task in each column. A completed task remembers whether it was started. */
export const progressIn: Record<Column, Progress> = {
  todo: { started: false, completed: false },
  doing: { started: true, completed: false },
  done: { completed: true },
};

export const columnOf = ({ started, completedAt }: Pick<Task, 'started' | 'completedAt'>): Column =>
  completedAt !== null ? 'done' : started ? 'doing' : 'todo';

/** The task as it will be once this progress is saved. */
export const withProgress = (task: Task, { started = task.started, completed }: Progress): Task => ({
  ...task,
  started,
  completedAt: completed ? (task.completedAt ?? Date.now()) : null,
});

/** Open tasks by due date, undated ones last, then completed ones, latest first. */
export function inOrder(tasks: Task[]): Task[] {
  return tasks.toSorted((a, b) => {
    if (a.completedAt !== null && b.completedAt !== null) return b.completedAt - a.completedAt;
    if (a.completedAt !== null || b.completedAt !== null) return a.completedAt === null ? -1 : 1;
    if (a.dueDate !== b.dueDate) return !a.dueDate ? 1 : !b.dueDate ? -1 : a.dueDate < b.dueDate ? -1 : 1;
    return a.createdAt - b.createdAt;
  });
}

/** Whether an open task's date has passed, by the calendar of this device. */
export function isOverdue({ dueDate, completedAt }: Pick<Task, 'dueDate' | 'completedAt'>, now = new Date()): boolean {
  const two = (value: number) => String(value).padStart(2, '0');
  const today = `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
  return completedAt === null && dueDate !== '' && dueDate < today;
}
