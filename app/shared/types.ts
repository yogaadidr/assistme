export type Role = 'admin' | 'member';
export type Status = 'active' | 'inactive';

export interface Person {
  uid: string;
  name: string;
  email: string;
}

export interface User extends Person {
  photoUrl: string;
  role: Role;
  status: Status;
}

export interface Invitation {
  email: string;
  createdAt: number;
}

/** What to call someone whose Google account may have no name. */
export const displayName = (person: Person) => person.name || person.email;

/** What someone else may do with a shared item. */
export type Access = 'view' | 'edit';
export type Level = Access | 'owner';

export interface PersonWithAccess extends Person {
  access: Access;
}

export interface ItemSummary {
  id: string;
  title: string;
  version: number;
  level: Level;
  owner: Person;
  createdAt: number;
  updatedAt: number;
  /** The note has a cover picture, which is fetched on its own. */
  hasCover?: boolean;
  /** Only for notes. */
  tags?: string[];
  /** The folder of a note. Only its owner receives this. */
  folder?: string;
  /** Set once someone picks a color for the board. */
  color?: BoardColor;
}

export interface Item extends ItemSummary {
  /** Everyone the item is shared with. Only its owner receives this. */
  people: PersonWithAccess[];
}

/** A folder that a person keeps their own notes in. A folder inside a folder holds only notes. */
export interface NoteFolder {
  id: string;
  name: string;
  /** The folder it is in, or empty. */
  parent: string;
}

export interface Note extends Item {
  tags: string[];
  body: string;
  /** A small picture as a `data:` address, or empty. */
  cover: string;
}

/** Something inside an item. It has the same access as its item. */
export interface Entry {
  id: string;
  version: number;
  createdAt: number;
}

export interface Task extends Entry {
  title: string;
  description: string;
  /** A date such as `2026-12-31`, or empty. */
  dueDate: string;
  /** The open column it is in, or was in before it was completed. */
  column?: string;
  /** Stands for the column "doing" on tasks from before boards had their own columns. */
  started?: boolean;
  /** Set while the task is in the last column. */
  completedAt: number | null;
}

export interface Column {
  id: string;
  name: string;
}

/** The last column of every board. It holds the completed tasks. */
export const doneColumn = 'done';

/** What a board has until someone changes its columns. */
export const defaultColumns: Column[] = [
  { id: 'todo', name: 'To do' },
  { id: 'doing', name: 'In progress' },
  { id: doneColumn, name: 'Done' },
];

export interface Bookmark extends Entry {
  url: string;
  title: string;
  description: string;
  /** It has a cover picture, which is fetched on its own. */
  hasCover?: boolean;
}

/** A todo list or bookmark folder with everything in it. */
export interface Container<E extends Entry> extends Item {
  entries: E[];
}

export const boardColors = ['blue', 'teal', 'green', 'yellow', 'orange', 'red', 'pink', 'purple', 'gray'] as const;
export type BoardColor = (typeof boardColors)[number];

export interface Board extends Container<Task> {
  color: BoardColor;
  columns: Column[];
}

/** A search result: the item itself, or an entry inside it. */
export interface Match<E extends Entry = Entry> {
  item: ItemSummary;
  entry?: E;
}
