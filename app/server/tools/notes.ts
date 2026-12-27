import { noteInput, notePatch } from '../../shared/schemas.js';
import { type ItemKind, itemRoutes } from '../items.js';

const notes: ItemKind = {
  collection: 'notes',
  empty: { body: '' },
  input: noteInput,
  patch: notePatch,
  read: async (doc) => ({ body: doc.get('body') }),
};

export const noteRoutes = itemRoutes(notes);
