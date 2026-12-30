import { Button } from '@idds/react';
import { type FormEvent, useState } from 'react';
import { Link, useRevalidator } from 'react-router';
import type { NoteFolder } from '../../../shared/types';
import { api } from '../../api';
import { Dialog, ErrorNote, TextInput } from '../../ui';
import { useSubmit } from '../../useSubmit';

export const loadFolders = () => api<NoteFolder[]>('GET', '/note-folders');

export const foldersIn = (folders: NoteFolder[], parent: string) =>
  folders.filter((folder) => folder.parent === parent).toSorted((a, b) => a.name.localeCompare(b.name, 'en'));

export const folderAddress = (id: string) => (id ? `/notes/folders/${id}` : '/notes');

/** The folder and the one around it, outermost first. */
export function pathTo(folders: NoteFolder[], id: string | undefined): NoteFolder[] {
  const folder = folders.find((folder) => folder.id === id);
  return folder ? [...pathTo(folders, folder.parent), folder] : [];
}

/** The way from all notes to a folder. */
export function FolderPath({ path }: { path: NoteFolder[] }) {
  return (
    <nav aria-label="Folder" className="mb-4 text-sm wrap-anywhere text-content-secondary">
      {[{ id: '', name: 'Notes' }, ...path].map(({ id, name }, index) => (
        <span key={id}>
          {index > 0 && <span aria-hidden> / </span>}
          <Link to={folderAddress(id)} className="underline">
            {name}
          </Link>
        </span>
      ))}
    </nav>
  );
}

/** Creates a folder inside `parent`, or renames the given one. */
export function FolderDialog({ parent, folder, onClose }: { parent: string; folder?: NoteFolder; onClose: () => void }) {
  const [id] = useState(() => folder?.id ?? crypto.randomUUID());
  const [name, setName] = useState(folder?.name ?? '');
  const { busy, error, submit } = useSubmit();
  const { revalidate } = useRevalidator();

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const done = await submit(async () => {
      await (folder
        ? api('PATCH', `/note-folders/${id}`, { name })
        : api('POST', '/note-folders', { id, name, parent }));
      await revalidate();
    });
    if (done) onClose();
  }

  return (
    <Dialog title={folder ? 'Rename this folder' : 'New folder'} onClose={onClose}>
      <form onSubmit={(event) => void onSubmit(event)} noValidate className="flex flex-col gap-4">
        <TextInput id="folder-name" label="Name" required value={name} onChange={setName} error={error?.fields.name} />
        {error && !error.fields.name && <ErrorNote>{error.message}</ErrorNote>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" hierarchy="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={busy}>
            {folder ? 'Save' : 'Create'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
