import { Badge, Button } from '@idds/react';
import { IconPlus } from '@tabler/icons-react';
import { type DragEvent, type MouseEvent, useLayoutEffect, useRef, useState } from 'react';
import { useLoaderData, useRevalidator } from 'react-router';
import { type Board as BoardData, type Column, doneColumn, type Task } from '../../../shared/types';
import { ApiError, api } from '../../api';
import { shades } from '../../colors';
import { Markdown } from '../../Markdown';
import { MarkdownEditor } from '../../MarkdownEditor';
import { ContainerPage } from '../../sharing/ContainerPage';
import { EntryActions } from '../../sharing/EntryActions';
import { EntryForm } from '../../sharing/EntryForm';
import type { ItemPlace } from '../../sharing/ItemActions';
import { SaveProblem } from '../../sharing/SaveProblem';
import { Select, TextInput } from '../../ui';
import { CustomizeDialog } from './CustomizeDialog';
import { columnOf, inColumn, inOrder, isOverdue, openColumnOf } from './order';

export const place: ItemPlace = { api: '/todo-lists', tool: 'todo', noun: 'board' };

/** A task's latest move to another column. */
interface Move {
  column: string;
  /** The task in its new column while saving, and afterwards as it was last saved. */
  shown: Task;
  saving?: boolean;
  error?: ApiError;
}

export function Board() {
  const board = useLoaderData<BoardData>();
  const { columns } = board;
  const entries = `${place.api}/${board.id}/entries`;
  const editable = board.level !== 'view';
  /** The task being edited, or the column that gets a new one. */
  const [form, setForm] = useState<{ task: Task } | { column: string }>();
  const [customizing, setCustomizing] = useState(false);
  const [dragged, setDragged] = useState<string>();
  const [over, setOver] = useState<string>();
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
  const dropZone = (column: string) => ({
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
      if (columnOf(task, columns) !== column) move(task, column);
    },
  });

  return (
    <ContainerPage
      key={board.id}
      item={board}
      place={place}
      entryNoun="task"
      actions={
        <Button hierarchy="secondary" onClick={() => setCustomizing(true)}>
          Customize
        </Button>
      }
    >
      <div className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))] items-stretch gap-4">
        {columns.map(({ id, name }) => {
          const inside = tasks.filter((task) => columnOf(task, columns) === id);
          return (
            <section
              key={id}
              aria-label={name}
              className={`flex min-w-0 flex-col rounded-lg border p-3 ${over === id ? 'border-content-primary' : 'border-stroke-primary'}`}
              style={{ borderTop: `4px solid ${shades[board.color]}` }}
              {...dropZone(id)}
            >
              <h2 className="mb-3 flex items-center justify-between gap-2 font-semibold">
                <span className="min-w-0 wrap-anywhere">{name}</span>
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
                    onToggle={(control) =>
                      move(task, task.completedAt === null ? doneColumn : openColumnOf(task, columns), control)
                    }
                    onReplace={(latest) => move(latest, moves[task.id]!.column)}
                    onLoad={() => forget(task.id)}
                    onEdit={() => void settled(task).then((latest) => setForm({ task: latest }))}
                    onDragStart={() => setDragged(task.id)}
                    onDragEnd={endDrag}
                  />
                ))}
              </ul>
              {editable && (
                <button
                  type="button"
                  aria-label={`Add task to ${name}`}
                  onClick={() => setForm({ column: id })}
                  className="mt-3 flex min-h-10 w-full items-center gap-2 rounded-lg px-2 text-sm text-content-secondary hover:bg-background-secondary"
                >
                  <IconPlus size={18} aria-hidden /> Add task
                </button>
              )}
            </section>
          );
        })}
      </div>
      {form && (
        // Outside the columns, so typed text survives when a colleague moves the task meanwhile.
        <TaskForm entries={entries} columns={columns} {...form} onClose={() => setForm(undefined)} />
      )}
      {customizing && (
        <CustomizeDialog board={board} address={`${place.api}/${board.id}`} onClose={() => setCustomizing(false)} />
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
  const saving = useRef(new Map<string, { waiting: string[]; result: Promise<Task> }>());
  const control = useRef<string>(undefined);
  const { revalidate } = useRevalidator();

  // A card that changes columns is drawn anew, which would drop the keyboard's place.
  useLayoutEffect(() => {
    if (control.current && document.activeElement === document.body) document.getElementById(control.current)?.focus();
  }, [moves]);

  const set = (id: string, move: Move) => setMoves((current) => ({ ...current, [id]: move }));

  function move(task: Task, column: string, usedControl?: string) {
    control.current = usedControl;
    set(task.id, { column, shown: inColumn(task, column), saving: true });
    const running = saving.current.get(task.id);
    if (running) running.waiting.push(column);
    else saving.current.set(task.id, { waiting: [column], result: save(task) });
  }

  /** Saves until nothing is waiting, and answers with the task as it was last saved. */
  async function save(task: Task): Promise<Task> {
    const { id } = task;
    let saved = task;
    let sending = '';
    // The first move is noted right after this starts.
    await Promise.resolve();
    const { waiting } = saving.current.get(id)!;
    try {
      while (waiting.length > 0) {
        sending = waiting.shift()!;
        saved = await api<Task>('PATCH', `${entries}/${id}`, { version: saved.version, column: sending });
        if (waiting.length === 0) await revalidate();
      }
      set(id, { column: sending, shown: saved });
    } catch (error) {
      const known = error instanceof ApiError;
      set(id, { column: waiting.at(-1) ?? sending, shown: saved, error: known ? error : undefined });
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

type TaskValues = Pick<Task, 'title' | 'description' | 'dueDate'> & { column: string };

function TaskForm({
  entries,
  columns,
  task,
  column = columns[0]!.id,
  onClose,
}: {
  entries: string;
  columns: Column[];
  task?: Task;
  /** Where a new task goes. */
  column?: string;
  onClose: () => void;
}) {
  return (
    <EntryForm<Task, TaskValues>
      entries={entries}
      noun="task"
      entry={task}
      start={{ title: '', description: '', dueDate: '', column }}
      read={(task) => ({
        title: task.title,
        description: task.description,
        dueDate: task.dueDate,
        column: columnOf(task, columns),
      })}
      onClose={onClose}
    >
      {(field) => {
        const { onChange, error: _, ...chosen } = field('column');
        return (
          <>
            <TextInput label="Title" required {...field('title')} />
            <MarkdownEditor label="Description" minRows={6} {...field('description')} />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextInput label="Due date" type="date" {...field('dueDate')} />
              {/* Dragging needs a mouse. This also works by touch and keyboard. */}
              <div className="flex flex-col gap-1">
                <span aria-hidden className="text-sm">
                  Column
                </span>
                <Select label="Column" {...chosen} onChange={(event) => onChange(event.target.value)}>
                  {columns.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </>
        );
      }}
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
  onToggle,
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
  onToggle: (control: string) => void;
  onReplace: (latest: Task) => void;
  onLoad: () => void;
  onEdit: () => void;
  onDragStart: () => void;
  onDragEnd: () => void;
}) {
  const done = task.completedAt !== null;
  // Links in the description open their own page instead.
  const open = (event: MouseEvent) => (event.target as Element).closest('a') || onEdit();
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
          onChange={(event) => onToggle(event.target.id)}
        />
        {/* A shortcut for the mouse. The Edit button does the same for everyone. */}
        <div className={`min-w-0 flex-1 ${editable ? 'cursor-pointer' : ''}`} onClick={editable ? open : undefined}>
          <p className={`wrap-anywhere ${done ? 'text-content-secondary line-through' : 'font-medium'}`}>{task.title}</p>
          {task.description && (
            <div className="text-sm text-content-secondary">
              <Markdown>{task.description}</Markdown>
            </div>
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
        <div className="flex justify-end">
          <EntryActions address={address} title={task.title} noun="task" onEdit={onEdit} />
        </div>
      )}
      <SaveProblem<Task> error={problem} busy={false} onLoad={onLoad} onReplace={onReplace} />
    </li>
  );
}
