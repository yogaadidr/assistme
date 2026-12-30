import { Button } from '@idds/react';
import { IconFolder, IconNotes } from '@tabler/icons-react';
import { useState } from 'react';
import { useLoaderData, useNavigate } from 'react-router';
import type { ItemSummary, NoteFolder } from '../../../shared/types';
import { api } from '../../api';
import { IconTile } from '../../colors';
import { CardCover } from '../../Cover';
import { day } from '../../dates';
import { ItemCard, ItemGroup, sharedBy, SharedGroup } from '../../sharing/ItemList';
import { SearchableItems } from '../../sharing/SearchableItems';
import { ButtonLink, ConfirmDialog, Page } from '../../ui';
import { useSubmit } from '../../useSubmit';
import { FolderDialog, FolderPath, folderAddress, foldersIn, pathTo } from './folders';
import { place } from './NoteView';
import { Tags } from './Tags';

export interface NotesData {
  notes: ItemSummary[];
  folders: NoteFolder[];
}

const newestFirst = (notes: ItemSummary[]) => notes.toSorted((a, b) => b.updatedAt - a.updatedAt);
const isOwn = (note: ItemSummary) => note.level === 'owner';

/** The first screen: folders, notes that are in none, and notes from others. */
export function Notes() {
  const { notes, folders } = useLoaderData<NotesData>();
  const [creating, setCreating] = useState(false);
  const [tag, setTag] = useState<string>();
  const all = newestFirst(notes);
  const own = all.filter(isOwn);
  // The folder of a note may have been deleted.
  const loose = own.filter((note) => pathTo(folders, note.folder).length === 0);
  const tags = [...new Set(all.flatMap((note) => note.tags ?? []))].toSorted((a, b) => a.localeCompare(b, 'en'));
  // The last note with the chosen tag may be gone.
  const chosen = tag !== undefined && tags.includes(tag) ? tag : undefined;

  return (
    <Page
      title="Notes"
      actions={
        <>
          <ButtonLink to="/notes/new">New note</ButtonLink>
          <Button hierarchy="secondary" onClick={() => setCreating(true)}>
            New folder
          </Button>
        </>
      }
    >
      <SearchableItems place={place} hint="Finds titles, tags and text." card={(note) => <NoteCard note={note} />}>
        {tags.length > 0 && (
          <div role="group" aria-label="Filter by tag" className="mb-6 flex flex-wrap items-center gap-2">
            {tags.map((name) => (
              <Button
                key={name}
                size="sm"
                hierarchy={name === chosen ? 'primary' : 'secondary'}
                aria-pressed={name === chosen}
                onClick={() => setTag(name === chosen ? undefined : name)}
              >
                {name}
              </Button>
            ))}
          </div>
        )}
        {chosen !== undefined ? (
          <ItemGroup title={`Tagged "${chosen}"`} cards>
            {all.filter((note) => note.tags?.includes(chosen)).map(toCard)}
          </ItemGroup>
        ) : (
          <>
            <FolderCards folders={foldersIn(folders, '')} all={folders} notes={own} />
            <ItemGroup
              title="Mine"
              cards
              empty={
                <p>
                  {own.length === 0
                    ? 'You have no notes yet. Choose "New note" to write your first one.'
                    : 'All your notes are in folders.'}
                </p>
              }
            >
              {loose.map(toCard)}
            </ItemGroup>
            <SharedGroup cards>{all.filter((note) => !isOwn(note)).map(toCard)}</SharedGroup>
          </>
        )}
      </SearchableItems>
      {creating && <FolderDialog parent="" onClose={() => setCreating(false)} />}
    </Page>
  );
}

/** A folder with the folders and notes inside it. */
export function FolderScreen() {
  const { folder, notes, folders } = useLoaderData<NotesData & { folder: NoteFolder }>();
  const [open, setOpen] = useState<'create' | 'rename' | 'remove'>();
  const { busy, error, setError, submit } = useSubmit();
  const navigate = useNavigate();
  const own = newestFirst(notes).filter(isOwn);

  const close = () => {
    setOpen(undefined);
    setError(undefined);
  };
  const remove = async () => {
    if (await submit(() => api('DELETE', `/note-folders/${folder.id}`))) {
      await navigate(folderAddress(folder.parent), { replace: true });
    }
  };

  return (
    <Page
      title={folder.name}
      actions={
        <>
          <ButtonLink to={`/notes/new?folder=${folder.id}`}>New note</ButtonLink>
          {!folder.parent && (
            <Button hierarchy="secondary" onClick={() => setOpen('create')}>
              New folder
            </Button>
          )}
          <Button hierarchy="secondary" onClick={() => setOpen('rename')}>
            Rename
          </Button>
          <Button hierarchy="secondary" onClick={() => setOpen('remove')}>
            Delete folder
          </Button>
        </>
      }
    >
      <FolderPath path={pathTo(folders, folder.parent)} />
      <FolderCards folders={foldersIn(folders, folder.id)} all={folders} notes={own} />
      <ItemGroup title="Notes" cards empty={<p>There are no notes in this folder yet.</p>}>
        {own.filter((note) => note.folder === folder.id).map(toCard)}
      </ItemGroup>
      {open === 'create' && <FolderDialog parent={folder.id} onClose={close} />}
      {open === 'rename' && <FolderDialog parent={folder.parent} folder={folder} onClose={close} />}
      {open === 'remove' && (
        <ConfirmDialog
          title="Delete this folder?"
          confirm="Delete folder"
          busy={busy}
          error={error?.message}
          onConfirm={() => void remove()}
          onCancel={close}
        >
          "{folder.name}"{!folder.parent && ' and the folders inside it'} will be deleted. The notes are kept, and will
          be in no folder.
        </ConfirmDialog>
      )}
    </Page>
  );
}

function FolderCards({ folders, all, notes }: { folders: NoteFolder[]; all: NoteFolder[]; notes: ItemSummary[] }) {
  if (folders.length === 0) return null;
  return (
    <ItemGroup title="Folders" cards>
      {folders.map(({ id, name }) => {
        const count = notes.filter((note) => pathTo(all, note.folder).some((folder) => folder.id === id)).length;
        return (
          <ItemCard
            key={id}
            to={folderAddress(id)}
            title={name}
            detail={`${count} ${count === 1 ? 'note' : 'notes'}`}
            icon={<IconTile icon={IconFolder} color="yellow" />}
          />
        );
      })}
    </ItemGroup>
  );
}

const toCard = (note: ItemSummary) => <NoteCard key={note.id} note={note} />;

function NoteCard({ note }: { note: ItemSummary }) {
  return (
    <ItemCard
      to={`/notes/${note.id}`}
      title={note.title}
      cover={
        <CardCover
          address={note.hasCover ? `/notes/${note.id}/cover` : undefined}
          version={note.version}
          icon={IconNotes}
          color="yellow"
        />
      }
      detail={
        <>
          {!isOwn(note) && <span className="block">{sharedBy(note)}</span>}
          <span className="block">Created {day(note.createdAt)}</span>
          <span className="block">Changed {day(note.updatedAt)}</span>
          <Tags tags={note.tags} />
        </>
      }
    />
  );
}
