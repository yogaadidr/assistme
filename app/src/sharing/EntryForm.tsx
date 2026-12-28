import { Button } from '@idds/react';
import { type FormEvent, type ReactNode, useState } from 'react';
import { useRevalidator } from 'react-router';
import type { Entry } from '../../shared/types';
import { api } from '../api';
import { Dialog } from '../ui';
import { UnsavedWarning } from '../unsaved';
import { useSubmit } from '../useSubmit';
import { SaveProblem } from './SaveProblem';

type Values = Record<string, string>;

export interface EntryField {
  id: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}

/**
 * A dialog that adds an entry, or changes the given one, and closes once that is saved.
 * `start` names the entry's text fields with their first values.
 */
export function EntryForm<E extends Entry, V extends Values>({
  entries,
  noun,
  entry,
  start,
  read,
  onClose,
  children,
}: {
  /** Address of the item's entries in the API. */
  entries: string;
  noun: string;
  entry?: E;
  start: V;
  /** The entry's values for the fields. */
  read: (entry: E) => V;
  onClose: () => void;
  children: (field: (name: keyof V & string) => EntryField) => ReactNode;
}) {
  const [id] = useState(() => entry?.id ?? crypto.randomUUID());
  const [version, setVersion] = useState(entry?.version);
  const [saved, setSaved] = useState(() => (entry ? read(entry) : start));
  const [values, setValues] = useState(saved);
  const { busy, error, setError, submit } = useSubmit();
  const { revalidate } = useRevalidator();

  function load(latest: E) {
    setSaved(read(latest));
    setValues(read(latest));
    setVersion(latest.version);
    setError(undefined);
  }

  async function save(version: number | undefined) {
    const done = await submit(async () => {
      await (version === undefined
        ? api('POST', entries, { id, ...values })
        : api('PATCH', `${entries}/${id}`, { version, ...values }));
      await revalidate();
    });
    if (done) onClose();
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void save(version);
  }

  const field = (name: keyof V & string): EntryField => ({
    id: `${name}-${id}`,
    value: values[name] ?? '',
    onChange: (value) => setValues((current) => ({ ...current, [name]: value })),
    error: error?.fields[name],
  });

  return (
    <Dialog title={entry ? `Edit ${noun}` : `New ${noun}`} size="lg" onClose={onClose}>
      <form
        onSubmit={onSubmit}
        noValidate
        aria-label={entry ? `Edit ${noun}` : `Add ${noun}`}
        className="flex flex-col gap-4"
      >
        {children(field)}
        <SaveProblem error={error} busy={busy} onLoad={load} onReplace={(latest) => void save(latest.version)} />
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy}>
            {entry ? 'Save' : `Add ${noun}`}
          </Button>
          <Button type="button" hierarchy="secondary" onClick={onClose}>
            Cancel
          </Button>
        </div>
        <UnsavedWarning dirty={Object.keys(start).some((name) => values[name] !== saved[name])} />
      </form>
    </Dialog>
  );
}
