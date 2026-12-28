import { IconNotes } from '@tabler/icons-react';
import { useLoaderData } from 'react-router';
import type { ItemSummary, Note } from '../../../shared/types';
import { api } from '../../api';
import { ItemList } from '../../sharing/ItemList';
import { SearchableItems } from '../../sharing/SearchableItems';
import { ButtonLink, Page } from '../../ui';
import type { Tool } from '../registry';
import { CardCover } from './Cover';
import { NoteEditor } from './NoteEditor';
import { NoteView, place } from './NoteView';

const loadNote = ({ params }: { params: { id?: string } }) => api<Note>('GET', `/notes/${params.id}`);

export const notes: Tool = {
  path: 'notes',
  name: 'Notes',
  description: 'Text you want to keep and find again.',
  icon: IconNotes,
  color: 'yellow',
  routes: [
    { index: true, loader: () => api<ItemSummary[]>('GET', '/notes'), element: <Notes /> },
    { path: 'new', element: <NoteEditor /> },
    { path: ':id', loader: loadNote, element: <NoteView /> },
    { path: ':id/edit', loader: loadNote, element: <NoteEditor /> },
  ],
};

const day = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'short' });

function Notes() {
  const items = useLoaderData<ItemSummary[]>().toSorted((a, b) => b.updatedAt - a.updatedAt);
  return (
    <Page title="Notes" actions={<ButtonLink to="/notes/new">New note</ButtonLink>}>
      <SearchableItems place={place}>
        <ItemList
          items={items}
          path="notes"
          empty={<p>You have no notes yet. Choose "New note" to write your first one.</p>}
          cover={(item) => <CardCover note={item} />}
          note={(item) => `Changed ${day.format(item.updatedAt)}`}
        />
      </SearchableItems>
    </Page>
  );
}
