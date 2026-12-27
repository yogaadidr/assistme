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
  updatedAt: number;
}

export interface Item extends ItemSummary {
  /** Everyone the item is shared with. Only its owner receives this. */
  people: PersonWithAccess[];
}

export interface Note extends Item {
  body: string;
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
  /** Someone is working on it. Missing on tasks from before the board. */
  started?: boolean;
  completedAt: number | null;
}

export interface Bookmark extends Entry {
  url: string;
  title: string;
  description: string;
}

/** A todo list or bookmark folder with everything in it. */
export interface Container<E extends Entry> extends Item {
  entries: E[];
}

/** A search result: the item itself, or an entry inside it. */
export interface Match<E extends Entry = Entry> {
  item: ItemSummary;
  entry?: E;
}
