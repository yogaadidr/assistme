import { noteInput, notePatch } from '../../shared/schemas.js';
import { type ItemKind, itemRef, itemRoutes, permit } from '../items.js';

const notes: ItemKind = {
  collection: 'notes',
  empty: { body: '', cover: '' },
  searched: ['body'],
  input: noteInput,
  patch: notePatch,
  settle: (sent) => (sent.cover === undefined ? sent : { ...sent, hasCover: sent.cover !== '' }),
};

export const noteRoutes = itemRoutes(notes);

// The list only says which notes have a cover. All covers together could be too large for one answer.
noteRoutes.get('/:id/cover', async (c) => {
  const note = permit(await itemRef(notes, c.req.param('id')).get(), c.get('user').uid, 'view');
  return c.json({ cover: note.cover ?? '' });
});
