import { type DocumentData, type DocumentSnapshot, FieldPath, FieldValue } from 'firebase-admin/firestore';
import { Hono } from 'hono';
import type { z } from 'zod';
import * as schemas from '../shared/schemas.js';
import type { Access, Item, ItemSummary, Level, Person } from '../shared/types.js';
import { type Env, requireGoogle, requireUser } from './auth.js';
import { ApiError } from './errors.js';
import { db } from './firebase.js';
import { readBody } from './input.js';
import { findPeople, findUser } from './people.js';

/** The part that every shareable item has, whichever tool it belongs to. */
export interface ItemDoc {
  ownerId: string;
  access: Record<string, Access>;
  title: string;
  version: number;
  createdAt: number;
  updatedAt: number;
}

type Content = Record<string, unknown>;

export interface ItemKind {
  collection: string;
  /** What a new item holds besides the common part. */
  empty?: Content;
  input: z.ZodType<{ id: string; title: string }>;
  patch: z.ZodType<{ version: number }>;
  /** The tool's own content, added when one item is opened. */
  read?: (doc: DocumentSnapshot) => Promise<Content>;
}

const levels: Level[] = ['view', 'edit', 'owner'];

const gone = () => new ApiError(404, 'not_found', 'This is no longer available.');

const levelOf = (item: ItemDoc, uid: string): Level | undefined =>
  item.ownerId === uid ? 'owner' : item.access[uid];

/**
 * The one place that decides who may do what with an item. Without any access, the answer is the
 * same as for an item that does not exist.
 */
export function permit(doc: DocumentSnapshot, uid: string, needed: Level): ItemDoc & DocumentData {
  const item = doc.data() as ItemDoc | undefined;
  const level = item && levelOf(item, uid);
  if (!item || !level) throw gone();
  if (levels.indexOf(level) < levels.indexOf(needed)) {
    const message =
      needed === 'owner' ? 'Only the owner can do this.' : 'You can view this, but you can no longer change it.';
    throw new ApiError(403, 'forbidden', message);
  }
  return item;
}

export function itemRef(kind: ItemKind, id: string) {
  if (!schemas.id.safeParse(id).success) throw gone();
  return db.collection(kind.collection).doc(id);
}

/**
 * Refuses a save that started from an older version, unless it changes nothing, as when a save is
 * repeated because its answer got lost.
 */
export function refuseStale(current: Content & { version: number }, started: number, change: Content) {
  if (current.version === started) return;
  if (Object.entries(change).every(([key, value]) => current[key] === value)) return;
  throw new ApiError(409, 'stale', 'Someone else changed this after you opened it.', { latest: current });
}

/** The user's own items and those shared with them. */
export async function accessibleItems(kind: ItemKind, uid: string, fields?: string[]) {
  const items = db.collection(kind.collection);
  const queries = [items.where('ownerId', '==', uid), items.where(new FieldPath('access', uid), 'in', ['view', 'edit'])];
  const results = await Promise.all(queries.map((query) => (fields ? query.select(...fields) : query).get()));
  return results.flatMap(({ docs }) => docs);
}

export async function summaries(docs: DocumentSnapshot[], uid: string): Promise<ItemSummary[]> {
  const items = docs.map((doc) => ({ id: doc.id, item: doc.data() as ItemDoc }));
  const people = await findPeople(items.map(({ item }) => item.ownerId));
  return items.map(({ id, item }) => summary(id, item, uid, people));
}

const summary = (id: string, item: ItemDoc, uid: string, people: Map<string, Person>): ItemSummary => ({
  id,
  title: item.title,
  version: item.version,
  level: levelOf(item, uid)!,
  owner: people.get(item.ownerId)!,
  updatedAt: item.updatedAt,
});

async function detail(kind: ItemKind, doc: DocumentSnapshot, uid: string): Promise<Item & Content> {
  const item = permit(doc, uid, 'view');
  const shared = item.ownerId === uid ? Object.entries(item.access) : [];
  const [people, content] = await Promise.all([
    findPeople([item.ownerId, ...shared.map(([person]) => person)]),
    kind.read?.(doc),
  ]);
  return {
    ...summary(doc.id, item, uid, people),
    people: shared.map(([person, access]) => ({ ...people.get(person)!, access })),
    ...content,
  };
}

/** Creating, opening, changing, deleting and sharing, which work the same for every kind of item. */
export function itemRoutes(kind: ItemKind) {
  const routes = new Hono<Env>();
  routes.use(requireGoogle, requireUser);

  routes.get('/', async (c) => {
    const { uid } = c.get('user');
    const docs = await accessibleItems(kind, uid, ['ownerId', 'access', 'title', 'version', 'updatedAt']);
    return c.json(await summaries(docs, uid));
  });

  routes.post('/', async (c) => {
    const { uid } = c.get('user');
    const { id, ...content } = await readBody(c, kind.input);
    const ref = itemRef(kind, id);
    await db.runTransaction(async (tx) => {
      const existing = await tx.get(ref);
      // A repeated request finds the item it already created.
      if (existing.exists) return void permit(existing, uid, 'owner');
      const now = Date.now();
      tx.create(ref, {
        ...kind.empty,
        ...content,
        ownerId: uid,
        access: {},
        version: 1,
        createdAt: now,
        updatedAt: now,
      });
    });
    return c.json(await detail(kind, await ref.get(), uid), 201);
  });

  routes.get('/:id', async (c) =>
    c.json(await detail(kind, await itemRef(kind, c.req.param('id')).get(), c.get('user').uid)),
  );

  routes.patch('/:id', async (c) => {
    const { uid } = c.get('user');
    const ref = itemRef(kind, c.req.param('id'));
    const { version, ...change } = await readBody(c, kind.patch);
    await db.runTransaction(async (tx) => {
      const item = permit(await tx.get(ref), uid, 'edit');
      const current = Object.fromEntries(Object.keys(kind.empty ?? {}).map((key) => [key, item[key]]));
      refuseStale({ title: item.title, version: item.version, ...current }, version, change);
      tx.update(ref, { ...change, version: item.version + 1, updatedAt: Date.now() });
    });
    return c.json(await detail(kind, await ref.get(), uid));
  });

  routes.delete('/:id', async (c) => {
    const ref = itemRef(kind, c.req.param('id'));
    await db.runTransaction(async (tx) => {
      permit(await tx.get(ref), c.get('user').uid, 'owner');
      tx.delete(ref);
    });
    return c.body(null, 204);
  });

  routes.put('/:id/access/:person', async (c) => {
    const { uid } = c.get('user');
    const ref = itemRef(kind, c.req.param('id'));
    const person = c.req.param('person');
    const { access } = await readBody(c, schemas.accessInput);
    const user = await findUser(person);
    await db.runTransaction(async (tx) => {
      const item = permit(await tx.get(ref), uid, 'owner');
      if (person === uid) throw new ApiError(400, 'invalid', 'You already own this.');
      if (user?.status !== 'active' && !item.access[person]) {
        throw new ApiError(400, 'invalid', 'You can only share with an active member.');
      }
      tx.update(ref, new FieldPath('access', person), access);
    });
    return c.body(null, 204);
  });

  routes.delete('/:id/access/:person', async (c) => {
    const { uid } = c.get('user');
    const ref = itemRef(kind, c.req.param('id'));
    const person = c.req.param('person');
    await db.runTransaction(async (tx) => {
      permit(await tx.get(ref), uid, person === uid ? 'view' : 'owner');
      tx.update(ref, new FieldPath('access', person), FieldValue.delete());
    });
    return c.body(null, 204);
  });

  return routes;
}
