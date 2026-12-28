import { Button } from '@idds/react';
import { IconArrowDown, IconArrowUp, IconTrash } from '@tabler/icons-react';
import { type FormEvent, type ReactNode, useState } from 'react';
import { flushSync } from 'react-dom';
import { useRevalidator } from 'react-router';
import { maxColumns } from '../../../shared/schemas';
import { type Board, boardColors, type Column, doneColumn } from '../../../shared/types';
import { api } from '../../api';
import { shades } from '../../colors';
import { SaveProblem } from '../../sharing/SaveProblem';
import { Dialog, TextInput } from '../../ui';
import { useSubmit } from '../../useSubmit';

const fieldOf = (column: string) => `column-${column}`;

/** Changes a board's color and columns. Nothing is saved until the person chooses Save. */
export function CustomizeDialog({ board, address, onClose }: { board: Board; address: string; onClose: () => void }) {
  const [version, setVersion] = useState(board.version);
  const [color, setColor] = useState(board.color);
  const [columns, setColumns] = useState(board.columns);
  const { busy, error, setError, submit } = useSubmit();
  const { revalidate } = useRevalidator();

  async function save(version: number) {
    const done = await submit(async () => {
      await api('PATCH', address, { version, color, columns });
      await revalidate();
    });
    if (done) onClose();
  }

  function load(latest: Pick<Board, 'version' | 'color' | 'columns'>) {
    setVersion(latest.version);
    setColor(latest.color);
    setColumns(latest.columns);
    setError(undefined);
  }

  /** The button that was used may be gone or disabled afterwards, so the focus goes to a name. */
  function arrange(next: Column[], focus: string) {
    // The reasons belong to the old positions.
    setError(undefined);
    flushSync(() => setColumns(next));
    document.getElementById(fieldOf(focus))?.focus();
  }

  function add() {
    const id = crypto.randomUUID();
    arrange([...columns.slice(0, -1), { id, name: '' }, columns.at(-1)!], id);
  }

  function shift(index: number, by: -1 | 1) {
    const next = [...columns];
    [next[index], next[index + by]] = [next[index + by]!, next[index]!];
    arrange(next, columns[index]!.id);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void save(version);
  }

  return (
    <Dialog title="Customize this board" onClose={onClose}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <fieldset>
          <legend className="mb-2 font-semibold">Color</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {boardColors.map((name) => (
              <label key={name} className="flex min-h-8 items-center gap-2 text-sm">
                <input type="radio" name="color" checked={color === name} onChange={() => setColor(name)} />
                <span aria-hidden className="size-5 rounded-full" style={{ background: shades[name] }} />
                {name[0]!.toUpperCase() + name.slice(1)}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 font-semibold">Columns</legend>
          <p className="text-sm text-content-secondary">
            Tasks in the last column count as completed. If you delete a column, its tasks move to the first one.
          </p>
          {columns.map(({ id, name }, index) => {
            const known = name || `column ${index + 1}`;
            const last = id === doneColumn;
            return (
              <div key={id} className="flex flex-wrap items-end gap-1">
                <div className="min-w-40 flex-1">
                  <TextInput
                    id={fieldOf(id)}
                    label={last ? `Column ${index + 1}, for completed tasks` : `Column ${index + 1}`}
                    required
                    value={name}
                    onChange={(name) => setColumns((all) => all.map((column) => (column.id === id ? { id, name } : column)))}
                    error={error?.fields[`columns.${index}.name`]}
                  />
                </div>
                {!last && (
                  <div className="flex">
                    <IconButton label={`Move ${known} up`} disabled={index === 0} onClick={() => shift(index, -1)}>
                      <IconArrowUp size={18} aria-hidden />
                    </IconButton>
                    <IconButton
                      label={`Move ${known} down`}
                      disabled={index === columns.length - 2}
                      onClick={() => shift(index, 1)}
                    >
                      <IconArrowDown size={18} aria-hidden />
                    </IconButton>
                    <IconButton
                      label={`Delete ${known}`}
                      disabled={columns.length === 2}
                      onClick={() => arrange(columns.toSpliced(index, 1), columns[index + 1]!.id)}
                    >
                      <IconTrash size={18} aria-hidden />
                    </IconButton>
                  </div>
                )}
              </div>
            );
          })}
          <div>
            <Button
              type="button"
              size="sm"
              hierarchy="secondary"
              disabled={columns.length >= maxColumns}
              onClick={add}
            >
              Add column
            </Button>
          </div>
        </fieldset>
        <SaveProblem error={error} busy={busy} onLoad={load} onReplace={(latest) => void save(latest.version)} />
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" hierarchy="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            Save
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className="flex size-10 items-center justify-center rounded-md hover:bg-background-secondary disabled:opacity-40"
    >
      {children}
    </button>
  );
}
