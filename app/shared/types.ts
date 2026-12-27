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
