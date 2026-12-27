import { Badge } from '@idds/react';
import { type DragEvent, useLayoutEffect, useRef, useState } from 'react';
import { useLoaderData, useRevalidator } from 'react-router';
import type { Container, Task } from '../../../shared/types';
import { ApiError, api } from '../../api';
import { ContainerPage } from '../../sharing/ContainerPage';
import { EntryActions } from '../../sharing/EntryActions';
import { EntryForm } from '../../sharing/EntryForm';
import type { ItemPlace } from '../../sharing/ItemActions';
import { SaveProblem } from '../../sharing/SaveProblem';
import { Dialog, Select, TextBox, TextInput } from '../../ui';
import { type Column, columnOf, columns, inOrder, isOverdue, type Progress, progressIn, withProgress } from './order';

export const place: ItemPlace = { api: '/todo-lists', tool: 'todo', noun: 'board' };

/** A task's latest move to another column. */
interface Move {
  progress: Progress;
  /** The task in its new column while saving, and afterwards as it was last saved. */
  shown: Task;
  saving?: boolean;
  error?: ApiError;
}

export function Board() {
  const board = useLoaderData<Container<Task>>();
  const entries = `${place.api}/${board.id}/entries`;
  const editable = board.level !== 'view';
  const [editing, setEditing] = useState<Task>();
  const [dragged, setDragged] = useState<string>();
  const [over, setOver] = useState<Column>();
  const { moves, move, settled, forget } = useMoves(entries);

  const tasks = inOrder(
    board.entries.map((task) => {
      const own = moves[task.id];
      // The board's own data arrives a moment after a save, and until then shows the old column.
      return own && (own.saving || own.shown.version > task.version) ? own.shown : task;
    }),
  );

  const endDrag = () => {
    setDragged(undefined);
    setOver(undefined);
  };
  /** Only cards of this board can be dropped. */
  const dropZone = (column: Column) => ({
    onDragOver: (event: DragEvent) => {
      if (!dragged) return;
      event.preventDefault();
      setOver(column);
    },
    onDragLeave: (event: DragEvent) => {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(undefined);
    },
    onDrop: (event: DragEvent) => {
      const task = tasks.find(({ id }) => id === dragged);
      if (!task) return;
      event.preventDefault();
      endDrag();
      if (columnOf(task) !== column) move(task, progressIn[column]);
    },
  });

  return (
    <ContainerPage
      key={board.id}
      item={board}
      place={place}
      entryNoun="task"
      form={(close) => <TaskForm entries={entries} onClose={close} />}
    >
      <div className="mt-4 grid items-stretch gap-4 md:grid-cols-3">
        {columns.map(({ id, name }) => {
          const inside = tasks.filter((task) => columnOf(task) === id);
          return (
            <section
              key={id}
              aria-label={name}
              className={`min-w-0 rounded-lg border p-3 ${over === id ? 'border-content-primary' : 'border-stroke-primary'}`}
              {...dropZone(id)}
            >
              <h2 className="mb-3 flex items-center justify-between font-semibold">
                {name}
                <span className="text-sm font-normal text-content-secondary">{inside.length}</span>
              </h2>
              <ul aria-label={name} className="flex flex-col gap-3">
                {inside.map((task) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    address={`${entries}/${task.id}`}
                    editable={editable}
                    problem={moves[task.id]?.error}
                    onMove={(progress, control) => move(task, progress, control)}
                    onReplace={(latest) => move(latest, moves[task.id]!.progress)}
                    onLoad={() => forget(task.id)}
                    onEdit={() => void settled(task).then(setEditing)}
                    onDragStart={() => setDragged(task.id)}
                    onDragEnd={endDrag}
                  />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {editing && (
        // Outside the columns, so typed text survives when a colleague moves the task meanwhile.
        <Dialog title="Edit task" onClose={() => setEditing(undefined)}>
          <TaskForm entries={entries} task={editing} onClose={() => setEditing(undefined)} />
        </Dialog>
      )}
    </ContainerPage>
  );
}

/**
 * Shows each task in its new column at once, and puts it back if saving fails. A task that moves again
 * while it is being saved is saved once more, on top of its own first save.
 */
function useMoves(entries: string) {
  const [moves, setMoves] = useState<Record<string, Move>>({});
  const saving = useRef(new Map<string, { next?: Progress; result: Promise<Task> }>());
  const control = useRef<string>(undefined);
  const { revalidate } = useRevalidator();

  // A card that changes columns is drawn anew, which would drop the keyboard's place.
  useLayoutEffect(() => {
    if (control.current && document.activeElement === document.body) document.getElementById(control.current)?.focus();
  }, [moves]);

  const set = (id: string, move: Move) => setMoves((current) => ({ ...current, [id]: move }));

  function move(task: Task, progress: Progress, usedControl?: string) {
    control.current = usedControl;
    set(task.id, { progress, shown: withProgress(task, progress), saving: true });
    const running = saving.current.get(task.id);
    if (running) running.next = { ...running.next, ...progress };
    else saving.current.set(task.id, { next: progress, result: save(task) });
  }

  /** Saves until nothing is waiting, and answers with the task as it was last saved. */
  async function save(task: Task): Promise<Task> {
    const { id } = task;
    let saved = task;
    let sending: Progress = { completed: task.completedAt !== null };
    // The first move is noted right after this starts.
    await Promise.resolve();
    const own = saving.current.get(id)!;
    try {
      while (own.next) {
        sending = own.next;
        own.next = undefined;
        saved = await api<Task>('PATCH', `${entries}/${id}`, { version: saved.version, ...sending });
        if (!own.next) await revalidate();
      }
      set(id, { progress: sending, shown: saved });
    } catch (error) {
      const known = error instanceof ApiError;
      set(id, { progress: { ...sending, ...own.next }, shown: saved, error: known ? error : undefined });
      if (!known) throw error;
    } finally {
      saving.current.delete(id);
    }
    return saved;
  }

  /** The task once its moves are saved, so that editing starts from its latest version. */
  const settled = async (task: Task) => (await saving.current.get(task.id)?.result) ?? task;

  function forget(id: string) {
    setMoves(({ [id]: _, ...others }) => others);
    void revalidate();
  }

  return { moves, move, settled, forget };
}

function TaskForm({ entries, task, onClose }: { entries: string; task?: Task; onClose: () => void }) {
  return (
    <EntryForm<Pick<Task, 'title' | 'description' | 'dueDate'>>
      entries={entries}
      noun="task"
      entry={task}
      start={{ title: '', description: '', dueDate: '' }}
      onClose={onClose}
    >
      {(field) => (
        <>
          <TextInput label="Title" required {...field('title')} />
          <TextBox label="Description" minRows={3} {...field('description')} />
          <TextInput label="Due date" type="date" {...field('dueDate')} />
        </>
      )}
    </EntryForm>
  );
}

// The date has no time or place, so it is read and shown as the same day everywhere.
const day = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });

function TaskCard({
  task,
  address,
  editable,
  problem,
  onMove,
  onReplace,
  onLoad,
  onEdit,
  onDragStart,
  onDragEnd,
}: {
  task: Task;
  address: string;
  editable: boolean;
  problem?: ApiError;
  /** `control` is the ID of what the person used, which keeps the focus. */
  onMove: (progress: Progress, control: string) => void;
  onReplace: (latest: Task) => void;
  onLoad: () => void;
  onEdit: () => void;
  onDragStart: () => void;
  onDragEnd: () => void;
}) {
  const done = task.completedAt !== null;
  return (
    <li
      draggable={editable}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = 'move';
        // Firefox starts a drag only when it carries something.
        event.dataTransfer.setData('text/plain', task.title);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      className={`flex flex-col gap-3 rounded-lg border border-stroke-primary bg-background-primary p-3 ${editable ? 'cursor-grab' : ''}`}
    >
      <div className="flex items-start gap-3">
        <input
          id={`completed-${task.id}`}
          type="checkbox"
          className="mt-0.5 size-5 shrink-0"
          aria-label={`Completed: ${task.title}`}
          checked={done}
          disabled={!editable}
          onChange={(event) => onMove({ completed: !done }, event.target.id)}
        />
        {/* A shortcut for the mouse. The Edit button does the same for everyone. */}
        <div className={`min-w-0 flex-1 ${editable ? 'cursor-pointer' : ''}`} onClick={editable ? onEdit : undefined}>
          <p className={`wrap-anywhere ${done ? 'text-content-secondary line-through' : 'font-medium'}`}>{task.title}</p>
          {task.description && (
            <p className="text-sm wrap-anywhere whitespace-pre-wrap text-content-secondary">{task.description}</p>
          )}
          {task.dueDate && (
            <p className="flex flex-wrap items-center gap-2 text-sm text-content-secondary">
              Due {day.format(new Date(task.dueDate))}
              {isOverdue(task) && <Badge variant="error">Overdue</Badge>}
            </p>
          )}
        </div>
      </div>
      {editable && (
        <div className="flex flex-wrap items-center gap-2">
          {/* Dragging needs a mouse. This also works by touch and keyboard. */}
          <Select
            id={`column-${task.id}`}
            label={`Column of ${task.title}`}
            value={columnOf(task)}
            onChange={(event) => onMove(progressIn[event.target.value as Column], event.target.id)}
          >
            {columns.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </Select>
          <EntryActions address={address} title={task.title} noun="task" onEdit={onEdit} />
        </div>
      )}
      <SaveProblem<Task> error={problem} busy={false} onLoad={onLoad} onReplace={onReplace} />
    </li>
  );
}
