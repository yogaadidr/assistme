import { type DocumentSnapshot, FieldPath, FieldValue } from 'firebase-admin/firestore';
import { type Context, Hono } from 'hono';
import { noteFolderInput, noteFolderPatch } from '../../shared/schemas.js';
import type { NoteFolder } from '../../shared/types.js';
import { type Env, requireGoogle, requireUser } from '../auth.js';
import { ApiError } from '../errors.js';
import { db } from '../firebase.js';
import { readBody } from '../input.js';

type Folders = Record<string, Omit<NoteFolder, 'id'>>;

const maxFolders = 100;

/** All folders of a person are in one document, so each change sees the whole hierarchy. */
const mine = (c: Context<Env>) => db.collection('noteFolders').doc(c.get('user').uid);
const foldersIn = (doc: DocumentSnapshot): Folders => doc.get('folders') ?? {};

export const noteFolderRoutes = new Hono<Env>();
noteFolderRoutes.use(requireGoogle, requireUser);

noteFolderRoutes.get('/', async (c) => {
  const folders = foldersIn(await mine(c).get());
  return c.json(Object.entries(folders).map(([id, folder]) => ({ id, ...folder })));
});

noteFolderRoutes.post('/', async (c) => {
  const { id, name, parent } = await readBody(c, noteFolderInput);
  const ref = mine(c);
  await db.runTransaction(async (tx) => {
    const folders = foldersIn(await tx.get(ref));
    // A repeated request finds the folder it already created.
    if (folders[id]) return;
    if (parent && !folders[parent]) throw new ApiError(400, 'invalid', 'The folder around this one no longer exists.');
    if (parent && folders[parent]!.parent) {
      throw new ApiError(400, 'invalid', 'A folder inside another folder cannot hold more folders.');
    }
    if (Object.keys(folders).length >= maxFolders) {
      throw new ApiError(400, 'invalid', `You can have at most ${maxFolders} folders.`);
    }
    tx.set(ref, { folders: { [id]: { name, parent } } }, { merge: true });
  });
  return c.json({ id, name, parent }, 201);
});

noteFolderRoutes.patch('/:id', async (c) => {
  const id = c.req.param('id');
  const { name } = await readBody(c, noteFolderPatch);
  const ref = mine(c);
  await db.runTransaction(async (tx) => {
    if (!Object.hasOwn(foldersIn(await tx.get(ref)), id)) throw gone();
    tx.update(ref, new FieldPath('folders', id, 'name'), name);
  });
  return c.body(null, 204);
});

/** Also deletes the folders inside. Notes are kept: one whose folder is gone counts as being in none. */
noteFolderRoutes.delete('/:id', async (c) => {
  const id = c.req.param('id');
  const ref = mine(c);
  await db.runTransaction(async (tx) => {
    const folders = foldersIn(await tx.get(ref));
    if (!Object.hasOwn(folders, id)) throw gone();
    const removed = Object.keys(folders).filter((key) => key === id || folders[key]!.parent === id);
    for (const key of removed) tx.update(ref, new FieldPath('folders', key), FieldValue.delete());
  });
  return c.body(null, 204);
});

const gone = () => new ApiError(404, 'not_found', 'This is no longer available.');
