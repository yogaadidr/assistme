import { noteFolderChoice, noteInput, notePatch } from '../../shared/schemas.js';
import { db } from '../firebase.js';
import { readBody } from '../input.js';
import { type ItemKind, itemRef, itemRoutes, permit } from '../items.js';

const notes: ItemKind = {
  collection: 'notes',
  empty: { body: '', cover: '', tags: [] },
  searched: ['body', 'tags'],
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

// Like sharing, moving a note is only for its owner and is no change to the note itself.
noteRoutes.put('/:id/folder', async (c) => {
  const ref = itemRef(notes, c.req.param('id'));
  const { folder } = await readBody(c, noteFolderChoice);
  await db.runTransaction(async (tx) => {
    permit(await tx.get(ref), c.get('user').uid, 'owner');
    tx.update(ref, { folder });
  });
  return c.body(null, 204);
});
