import { type Column, doneColumn, type Task } from '../../../shared/types';

/** The open column a task is in, or returns to when it is reopened. Without its own, that is the first one. */
export function openColumnOf({ column, started }: Pick<Task, 'column' | 'started'>, columns: Column[]): string {
  const own = column ?? (started ? 'doing' : undefined);
  return columns.some(({ id }) => id === own && id !== doneColumn) ? own! : columns[0]!.id;
}

export const columnOf = (task: Pick<Task, 'column' | 'started' | 'completedAt'>, columns: Column[]): string =>
  task.completedAt !== null ? doneColumn : openColumnOf(task, columns);

/** The task as it will be once its move to this column is saved. */
export const inColumn = (task: Task, column: string): Task =>
  column === doneColumn
    ? { ...task, completedAt: task.completedAt ?? Date.now() }
    : { ...task, column, completedAt: null };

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
