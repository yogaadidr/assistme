import { Button } from '@idds/react';
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { useRevalidator } from 'react-router';
import type { Entry } from '../../shared/types';
import { api } from '../api';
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
 * Adds an entry, or changes the given one. After adding, it empties itself for the next one.
 * `start` names the entry's text fields with their first values.
 */
export function EntryForm<V extends Values>({
  entries,
  noun,
  entry,
  start,
  onClose,
  children,
}: {
  /** Address of the item's entries in the API. */
  entries: string;
  noun: string;
  entry?: Entry & V;
  start: V;
  onClose: () => void;
  children: (field: (name: keyof V & string) => EntryField) => ReactNode;
}) {
  const pick = (from: V) => Object.fromEntries(Object.keys(start).map((name) => [name, from[name]])) as V;
  const [id, setId] = useState(() => entry?.id ?? crypto.randomUUID());
  const [version, setVersion] = useState(entry?.version);
  const [saved, setSaved] = useState(() => pick(entry ?? start));
  const [values, setValues] = useState(saved);
  const { busy, error, setError, submit } = useSubmit();
  const { revalidate } = useRevalidator();
  const form = useRef<HTMLFormElement>(null);

  // Typing can start at once, also for each next entry.
  useEffect(() => form.current?.querySelector('input')?.focus(), [id]);

  function load(latest: Entry & V) {
    setSaved(pick(latest));
    setValues(pick(latest));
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
    if (!done) return;
    if (entry) return onClose();
    setValues(start);
    setId(crypto.randomUUID());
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
    <form
      ref={form}
      onSubmit={onSubmit}
      noValidate
      aria-label={entry ? `Edit ${noun}` : `Add ${noun}`}
      className="flex flex-col gap-4 rounded-lg border border-stroke-primary p-4"
    >
      {children(field)}
      <SaveProblem error={error} busy={busy} onLoad={load} onReplace={(latest) => void save(latest.version)} />
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={busy}>
          {entry ? 'Save' : `Add ${noun}`}
        </Button>
        <Button type="button" hierarchy="secondary" onClick={onClose}>
          {entry ? 'Cancel' : 'Close'}
        </Button>
      </div>
      <UnsavedWarning dirty={Object.keys(start).some((name) => values[name] !== saved[name])} />
    </form>
  );
}
