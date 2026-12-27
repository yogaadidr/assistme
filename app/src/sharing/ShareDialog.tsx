import { Button } from '@idds/react';
import { useCallback, useEffect, useState } from 'react';
import { useRevalidator } from 'react-router';
import { type Access, displayName, type Item, type Person } from '../../shared/types';
import { api } from '../api';
import { Dialog, ErrorNote, Loading, Select, TextInput } from '../ui';
import { useSubmit } from '../useSubmit';

export function ShareDialog({
  item,
  address,
  noun,
  onClose,
}: {
  item: Item;
  address: string;
  noun: string;
  onClose: () => void;
}) {
  const [members, setMembers] = useState<Person[]>();
  const [search, setSearch] = useState('');
  const [access, setAccess] = useState<Access>('view');
  const { busy, error, submit } = useSubmit();
  const { revalidate } = useRevalidator();

  const loadMembers = useCallback(
    () => submit(async () => setMembers(await api<Person[]>('GET', '/members'))),
    [submit],
  );
  useEffect(() => void loadMembers(), [loadMembers]);

  const change = (person: Person, next: Access | null) =>
    submit(async () => {
      const target = `${address}/access/${person.uid}`;
      await (next ? api('PUT', target, { access: next }) : api('DELETE', target));
      await revalidate();
    });

  const sharedWith = new Set(item.people.map((person) => person.uid));
  const wanted = search.trim().toLowerCase();
  const others = members?.filter(
    (person) =>
      !sharedWith.has(person.uid) &&
      (person.name.toLowerCase().includes(wanted) || person.email.toLowerCase().includes(wanted)),
  );

  return (
    <Dialog title={`Share this ${noun}`} onClose={onClose}>
      <div className="flex flex-col gap-6">
        {error && <ErrorNote>{error.message}</ErrorNote>}
        <section aria-label="People with access">
          <h3 className="mb-1 font-semibold">People with access</h3>
          {item.people.length === 0 && <p className="text-content-secondary">Only you.</p>}
          <ul className="divide-y divide-stroke-primary">
            {item.people.map((person) => (
              <li key={person.uid} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <Name person={person} />
                <span className="flex items-center gap-2">
                  <AccessSelect
                    label={`Access for ${displayName(person)}`}
                    value={person.access}
                    disabled={busy}
                    onChange={(next) => void change(person, next)}
                  />
                  <Button
                    hierarchy="secondary"
                    size="sm"
                    disabled={busy}
                    aria-label={`Remove ${displayName(person)}`}
                    onClick={() => void change(person, null)}
                  >
                    Remove
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section aria-label="Add a person">
          <h3 className="mb-2 font-semibold">Add a person</h3>
          <div className="flex flex-wrap items-end gap-2">
            <div className="min-w-40 flex-1">
              <TextInput id="find-person" label="Find by name or email" value={search} onChange={setSearch} />
            </div>
            <AccessSelect label="Access to give" value={access} disabled={busy} onChange={setAccess} />
          </div>
          {!others && !error && <Loading />}
          {others?.length === 0 && <p className="mt-2 text-content-secondary">No one else matches.</p>}
          <ul className="mt-2 divide-y divide-stroke-primary">
            {others?.map((person) => (
              <li key={person.uid} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <Name person={person} />
                <Button
                  size="sm"
                  disabled={busy}
                  aria-label={`Share with ${displayName(person)}`}
                  onClick={() => void change(person, access)}
                >
                  Share
                </Button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Dialog>
  );
}

function Name({ person }: { person: Person }) {
  return (
    <span className="min-w-0 wrap-anywhere">
      {displayName(person)}
      {person.name && <span className="block text-sm text-content-secondary">{person.email}</span>}
    </span>
  );
}

function AccessSelect(props: {
  label: string;
  value: Access;
  disabled: boolean;
  onChange: (access: Access) => void;
}) {
  return (
    <Select
      label={props.label}
      value={props.value}
      disabled={props.disabled}
      onChange={(event) => props.onChange(event.target.value as Access)}
    >
      <option value="view">Can view</option>
      <option value="edit">Can edit</option>
    </Select>
  );
}
