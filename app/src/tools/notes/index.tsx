import { IconNotes } from '@tabler/icons-react';
import type { ItemSummary, Note } from '../../../shared/types';
import { ApiError, api } from '../../api';
import type { Tool } from '../registry';
import { loadFolders } from './folders';
import { NoteEditor } from './NoteEditor';
import { FolderScreen, Notes, type NotesData } from './Notes';
import { NoteView } from './NoteView';

type Args = { params: { id?: string } };

async function loadNotes(): Promise<NotesData> {
  const [notes, folders] = await Promise.all([api<ItemSummary[]>('GET', '/notes'), loadFolders()]);
  return { notes, folders };
}

async function loadFolder({ params }: Args) {
  const data = await loadNotes();
  const folder = data.folders.find(({ id }) => id === params.id);
  if (!folder) throw new ApiError(404, 'not_found', 'This is no longer available.');
  return { ...data, folder };
}

async function loadNote({ params }: Args) {
  const [note, folders] = await Promise.all([api<Note>('GET', `/notes/${params.id}`), loadFolders()]);
  return { note, folders };
}

export const notes: Tool = {
  path: 'notes',
  name: 'Notes',
  description: 'Text you want to keep and find again.',
  icon: IconNotes,
  color: 'yellow',
  routes: [
    { index: true, loader: loadNotes, element: <Notes /> },
    { path: 'folders/:id', loader: loadFolder, element: <FolderScreen /> },
    { path: 'new', loader: async () => ({ folders: await loadFolders() }), element: <NoteEditor /> },
    { path: ':id', loader: loadNote, element: <NoteView /> },
    { path: ':id/edit', loader: loadNote, element: <NoteEditor /> },
  ],
};
