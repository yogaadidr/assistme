import { isDeepStrictEqual } from 'node:util';
import {
  type DocumentData,
  type DocumentReference,
  type DocumentSnapshot,
  FieldPath,
  FieldValue,
  type Transaction,
} from 'firebase-admin/firestore';
import { type Context, Hono } from 'hono';
import type { z } from 'zod';
import * as schemas from '../shared/schemas.js';
import type { Access, BoardColor, Entry, Item, ItemSummary, Level, Match, Person } from '../shared/types.js';
import { type Env, requireGoogle, requireUser } from './auth.js';
import { ApiError } from './errors.js';
import { db } from './firebase.js';
import { check, readBody } from './input.js';
import { findPeople, findUser } from './people.js';

/** The part that every shareable item has, whichever tool it belongs to. */
export interface ItemDoc {
  ownerId: string;
  access: Record<string, Access>;
  title: string;
  version: number;
  createdAt: number;
  updatedAt: number;
  /** How many entries each page holds. Only for items with entries. */
  pageCounts?: number[];
  /** Only for notes. */
  hasCover?: boolean;
  tags?: string[];
  folder?: string;
  /** Only for todo boards. */
  color?: BoardColor;
}

type Content = Record<string, unknown>;

export interface ItemKind {
  collection: string;
  /** What a new item holds besides the common part. Also stands in for what older items lack. */
  empty?: Content;
  /** The fields a search looks through besides the title. */
  searched?: string[];
  /** Adds what is stored besides what was sent. */
  settle?: (sent: Content) => Content;
  input: z.ZodType<{ id: string; title: string }>;
  patch: z.ZodType<{ version: number }>;
  /** For items that hold entries, such as the tasks of a list. */
  entries?: EntryKind;
}

export interface EntryKind {
  input: z.ZodType<{ id: string }>;
  patch: z.ZodType<{ version: number }>;
  /** The fields a search looks through. */
  searched: string[];
  /** Each entry can have a cover picture, stored on its own because a page of entries has no room for them. */
  covers?: boolean;
  /** Turns what was sent into what is stored. `current` is missing for a new entry. */
  settle: (sent: Content, current?: Content) => Content;
}

/** Entries are stored in pages, so that a page fits in one document even with the longest texts. */
const pageSize = 50;

type Page = Record<string, Omit<Entry, 'id'> & Content>;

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
  if (Object.entries(change).every(([key, value]) => isDeepStrictEqual(current[key], value))) return;
  throw new ApiError(409, 'stale', 'Someone else changed this after you opened it.', { latest: current });
}

/** The user's own items and those shared with them. */
export async function accessibleItems(kind: ItemKind, uid: string, fields?: string[]) {
  const items = db.collection(kind.collection);
  const queries = [items.where('ownerId', '==', uid), items.where(new FieldPath('access', uid), 'in', ['view', 'edit'])];
  const results = await Promise.all(queries.map((query) => (fields ? query.select(...fields) : query).get()));
  return results.flatMap(({ docs }) => docs);
}

/** The stored fields that a summary is made of. */
const listed = ['ownerId', 'access', 'title', 'version', 'createdAt', 'updatedAt', 'hasCover', 'tags', 'folder', 'color'];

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
  createdAt: item.createdAt,
  updatedAt: item.updatedAt,
  ...(item.tags && { tags: item.tags }),
  // Folders are the owner's own order, which nobody else sees.
  ...(item.folder && item.ownerId === uid && { folder: item.folder }),
  ...(item.hasCover && { hasCover: true }),
  ...(item.color && { color: item.color }),
});

const pageRef = (item: DocumentReference, page: number) => item.collection('pages').doc(String(page));

const coverRef = (item: DocumentReference, entry: string) => item.collection('covers').doc(entry);

const pageRefs = (item: DocumentReference, { pageCounts = [] }: ItemDoc) =>
  pageCounts.map((_, page) => pageRef(item, page));

interface Reader {
  getAll(...refs: DocumentReference[]): Promise<DocumentSnapshot[]>;
}

async function readPages(refs: DocumentReference[], from: Reader = db): Promise<Page[]> {
  if (refs.length === 0) return [];
  const docs = await from.getAll(...refs);
  return docs.map((doc) => doc.get('entries') ?? {});
}

const entriesOf = (pages: Page[]): (Entry & Content)[] =>
  pages.flatMap((page) => Object.entries(page).map(([id, entry]) => ({ id, ...entry })));

/** What an item itself holds besides the common part. */
const ownContent = (kind: ItemKind, item: DocumentData): Content =>
  Object.fromEntries(Object.entries(kind.empty ?? {}).map(([key, empty]) => [key, item[key] ?? empty]));

/** What an item holds besides the common part, with its entries. */
async function contentOf(kind: ItemKind, doc: DocumentSnapshot): Promise<Content> {
  const item = doc.data() as ItemDoc;
  return {
    ...ownContent(kind, item),
    ...(kind.entries && { entries: entriesOf(await readPages(pageRefs(doc.ref, item))) }),
  };
}

async function detail(kind: ItemKind, doc: DocumentSnapshot, uid: string): Promise<Item & Content> {
  const item = permit(doc, uid, 'view');
  const shared = item.ownerId === uid ? Object.entries(item.access) : [];
  const [people, content] = await Promise.all([
    findPeople([item.ownerId, ...shared.map(([person]) => person)]),
    contentOf(kind, doc),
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
    const docs = await accessibleItems(kind, uid, listed);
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
        ...(kind.settle?.(content) ?? content),
        ...(kind.entries && { pageCounts: [] }),
        ownerId: uid,
        access: {},
        version: 1,
        createdAt: now,
        updatedAt: now,
      });
    });
    return c.json(await detail(kind, await ref.get(), uid), 201);
  });

  // The text travels in a header, which keeps it out of addresses and access logs.
  routes.get('/search', async (c) => {
    const { uid } = c.get('user');
    const wanted = readSearch(c).toLowerCase();
    const has = (content: Content, fields: string[]) =>
      fields.some((field) => String(content[field]).toLowerCase().includes(wanted));
    const docs = await accessibleItems(kind, uid);
    const [items, contents] = await Promise.all([
      summaries(docs, uid),
      Promise.all(docs.map((doc) => contentOf(kind, doc))),
    ]);
    const matches = items.flatMap((item, index): Match[] => {
      const { entries = [], ...own } = contents[index] as Content & { entries?: (Entry & Content)[] };
      const found = entries.filter((entry) => has(entry, kind.entries!.searched));
      return [
        ...(has({ title: item.title, ...own }, ['title', ...(kind.searched ?? [])]) ? [{ item }] : []),
        ...found.map((entry) => ({ item, entry })),
      ];
    });
    return c.json(matches);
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
      refuseStale({ title: item.title, version: item.version, ...ownContent(kind, item) }, version, change);
      tx.update(ref, { ...(kind.settle?.(change) ?? change), version: item.version + 1, updatedAt: Date.now() });
    });
    return c.json(await detail(kind, await ref.get(), uid));
  });

  routes.delete('/:id', async (c) => {
    const ref = itemRef(kind, c.req.param('id'));
    await db.runTransaction(async (tx) => {
      const item = permit(await tx.get(ref), c.get('user').uid, 'owner');
      const pages = pageRefs(ref, item);
      const entries = kind.entries?.covers ? entriesOf(await readPages(pages, tx)) : [];
      for (const { id, hasCover } of entries) if (hasCover) tx.delete(coverRef(ref, id));
      for (const page of pages) tx.delete(page);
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

  if (kind.entries) routes.route('/:id/entries', entryRoutes(kind, kind.entries));
  return routes;
}

function readSearch(c: Context): string {
  let text: string;
  try {
    text = decodeURIComponent(c.req.header('X-Search') ?? '');
  } catch {
    throw new ApiError(400, 'invalid', 'The search could not be read.');
  }
  return check(schemas.searchInput, { search: text }).search;
}

/** Adding, changing and deleting what an item holds. Editing the item is allowed or refused as a whole. */
function entryRoutes(kind: ItemKind, entryKind: EntryKind) {
  const routes = new Hono<Env>();

  /** An item whose entries may be changed, all read in the same transaction. */
  const open = async (tx: Transaction, id: string, uid: string) => {
    const ref = itemRef(kind, id);
    const item = permit(await tx.get(ref), uid, 'edit');
    return { ref, pageCounts: item.pageCounts ?? [], pages: await readPages(pageRefs(ref, item), tx) };
  };
  type Opened = Awaited<ReturnType<typeof open>>;

  const change = <T>(c: Context<Env>, work: (tx: Transaction, item: Opened) => T | Promise<T>): Promise<T> =>
    db.runTransaction(async (tx) => work(tx, await open(tx, c.req.param('id') ?? '', c.get('user').uid)));

  const insert = (tx: Transaction, { ref, pageCounts }: Opened, id: string, entry: Page[string]) => {
    const room = pageCounts.findIndex((count) => count < pageSize);
    const page = room < 0 ? pageCounts.length : room;
    tx.set(pageRef(ref, page), { entries: { [id]: entry } }, { merge: true });
    const counts = [...pageCounts];
    counts[page] = (counts[page] ?? 0) + 1;
    tx.update(ref, { pageCounts: counts });
  };

  const remove = (tx: Transaction, { ref, pageCounts }: Opened, id: string, page: number, entry: Page[string]) => {
    if (entry.hasCover) tx.delete(coverRef(ref, id));
    tx.update(pageRef(ref, page), new FieldPath('entries', id), FieldValue.delete());
    tx.update(ref, { pageCounts: pageCounts.with(page, pageCounts[page]! - 1) });
  };

  const locate = (pages: Page[], id: string) => {
    const page = pages.findIndex((entries) => Object.hasOwn(entries, id));
    if (page < 0) throw gone();
    return { page, entry: pages[page]![id]! };
  };

  const coverOf = (doc: DocumentSnapshot): string => doc.get('cover') ?? '';

  if (entryKind.covers) {
    routes.get('/:entry/cover', async (c) => {
      const ref = itemRef(kind, c.req.param('id') ?? '');
      permit(await ref.get(), c.get('user').uid, 'view');
      const id = c.req.param('entry');
      if (!schemas.id.safeParse(id).success) throw gone();
      return c.json({ cover: coverOf(await coverRef(ref, id).get()) });
    });
  }

  routes.post('/', async (c) => {
    const { id, cover, ...sent } = (await readBody(c, entryKind.input)) as { id: string; cover?: string } & Content;
    const saved = await change(c, (tx, item) => {
      // A repeated request finds the entry it already added.
      const existing = entriesOf(item.pages).find((entry) => entry.id === id);
      if (existing) return existing;
      const entry = {
        ...entryKind.settle(sent),
        ...(cover && { hasCover: true }),
        version: 1,
        createdAt: Date.now(),
      };
      if (cover) tx.set(coverRef(item.ref, id), { cover });
      insert(tx, item, id, entry);
      return { id, ...entry };
    });
    return c.json(saved, 201);
  });

  routes.patch('/:entry', async (c) => {
    const id = c.req.param('entry');
    const { version, cover, folder, ...sent } = (await readBody(c, entryKind.patch)) as {
      version: number;
      cover?: string;
      /** The item to move the entry to, for kinds that allow it. */
      folder?: string;
    } & Content;
    const saved = await change(c, async (tx, item) => {
      const target = folder && folder !== item.ref.id ? await open(tx, folder, c.get('user').uid) : undefined;
      // A repeated request finds the entry it already moved.
      const moved = target && entriesOf(target.pages).find((entry) => entry.id === id);
      if (moved) return moved;
      const { page, entry } = locate(item.pages, id);
      const settled = entryKind.settle(sent, entry);
      const stored = entryKind.covers && { cover: coverOf(await tx.get(coverRef(item.ref, id))) };
      refuseStale({ id, ...entry, ...stored }, version, { ...settled, ...(cover !== undefined && { cover }) });
      if (cover !== undefined) settled.hasCover = cover !== '';
      const next = { ...entry, ...settled, version: entry.version + 1 };
      if (target) {
        remove(tx, item, id, page, entry);
        insert(tx, target, id, next);
        const kept = cover ?? (stored && stored.cover);
        if (kept) tx.set(coverRef(target.ref, id), { cover: kept });
      } else {
        if (cover) tx.set(coverRef(item.ref, id), { cover });
        else if (cover === '') tx.delete(coverRef(item.ref, id));
        tx.update(pageRef(item.ref, page), new FieldPath('entries', id), next);
      }
      return { id, ...next };
    });
    return c.json(saved);
  });

  routes.delete('/:entry', async (c) => {
    const id = c.req.param('entry');
    await change(c, (tx, item) => {
      const { page, entry } = locate(item.pages, id);
      remove(tx, item, id, page, entry);
    });
    return c.body(null, 204);
  });

  return routes;
}
