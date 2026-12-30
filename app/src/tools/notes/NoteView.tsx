import { Button } from '@idds/react';
import { useLoaderData } from 'react-router';
import { displayName, type Note, type NoteFolder } from '../../../shared/types';
import { day } from '../../dates';
import { ItemActions, type ItemPlace } from '../../sharing/ItemActions';
import { ButtonLink, Page } from '../../ui';
import { Markdown } from '../../Markdown';
import { exportNote } from './exportNote';
import { FolderPath, pathTo } from './folders';
import { Tags } from './Tags';

export const place: ItemPlace = { api: '/notes', tool: 'notes', noun: 'note' };

export function NoteView() {
  const { note, folders } = useLoaderData<{ note: Note; folders: NoteFolder[] }>();
  const path = pathTo(folders, note.folder);
  return (
    <Page
      title={note.title}
      actions={
        <>
          {note.level !== 'view' && <ButtonLink to={`/notes/${note.id}/edit`}>Edit</ButtonLink>}
          <Button hierarchy="secondary" onClick={() => exportNote(note)}>
            Export
          </Button>
          <ItemActions item={note} place={place} />
        </>
      }
    >
      {path.length > 0 && <FolderPath path={path} />}
      <div className="mb-4 text-sm text-content-secondary">
        {note.level !== 'owner' && <p>Shared by {displayName(note.owner)}</p>}
        <p>
          Created {day(note.createdAt)} · Changed {day(note.updatedAt)}
        </p>
        <Tags tags={note.tags} />
      </div>
      {note.cover && <img src={note.cover} alt="" className="mb-6 max-h-80 w-full rounded-lg object-cover" />}
      {/* Long lines are hard to read. */}
      <div className="max-w-3xl">
        {note.body.trim() ? (
          <Markdown>{note.body}</Markdown>
        ) : (
          <p className="text-content-secondary">This note has no text.</p>
        )}
      </div>
    </Page>
  );
}
