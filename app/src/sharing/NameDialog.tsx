import { Button } from '@idds/react';
import { type FormEvent, useState } from 'react';
import { useNavigate, useRevalidator } from 'react-router';
import type { ItemSummary } from '../../shared/types';
import { api } from '../api';
import { Dialog, TextInput } from '../ui';
import { useSubmit } from '../useSubmit';
import type { ItemPlace } from './ItemActions';
import { SaveProblem } from './SaveProblem';

/** Names a new board or folder and opens it, or renames the given one. */
export function NameDialog({ place, item, onClose }: { place: ItemPlace; item?: ItemSummary; onClose: () => void }) {
  const [id] = useState(() => item?.id ?? crypto.randomUUID());
  const [version, setVersion] = useState(item?.version);
  const [title, setTitle] = useState(item?.title ?? '');
  const { busy, error, setError, submit } = useSubmit();
  const { revalidate } = useRevalidator();
  const navigate = useNavigate();

  async function save(version: number | undefined) {
    const done = await submit(() =>
      version === undefined
        ? api('POST', place.api, { id, title })
        : api('PATCH', `${place.api}/${id}`, { version, title }),
    );
    if (!done) return;
    if (item) {
      await revalidate();
      onClose();
    } else {
      await navigate(`/${place.tool}/${id}`);
    }
  }

  function load(latest: Pick<ItemSummary, 'title' | 'version'>) {
    setTitle(latest.title);
    setVersion(latest.version);
    setError(undefined);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void save(version);
  }

  return (
    <Dialog title={item ? `Rename this ${place.noun}` : `New ${place.noun}`} onClose={onClose}>
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        <TextInput id="item-name" label="Name" required value={title} onChange={setTitle} error={error?.fields.title} />
        <SaveProblem error={error} busy={busy} onLoad={load} onReplace={(latest) => void save(latest.version)} />
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" hierarchy="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {item ? 'Save' : 'Create'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
