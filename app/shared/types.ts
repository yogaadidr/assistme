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
