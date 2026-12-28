import { useLoaderData } from 'react-router';
import { displayName, type Note } from '../../../shared/types';
import { ItemActions, type ItemPlace } from '../../sharing/ItemActions';
import { ButtonLink, Page } from '../../ui';
import { Markdown } from '../../Markdown';

export const place: ItemPlace = { api: '/notes', tool: 'notes', noun: 'note' };

export function NoteView() {
  const note = useLoaderData<Note>();
  return (
    <Page
      title={note.title}
      actions={
        <>
          {note.level !== 'view' && <ButtonLink to={`/notes/${note.id}/edit`}>Edit</ButtonLink>}
          <ItemActions item={note} place={place} />
        </>
      }
    >
      {note.level !== 'owner' && (
        <p className="mb-4 text-sm text-content-secondary">Shared by {displayName(note.owner)}</p>
      )}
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
