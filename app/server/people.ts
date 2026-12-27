import type { Person, User } from '../shared/types.js';
import { db } from './firebase.js';

export type UserDoc = Omit<User, 'uid'> & { emailLower: string; createdAt: number };

export const users = db.collection('users');

export const toUser = (uid: string, { email, name, photoUrl, role, status }: UserDoc): User => ({
  uid,
  email,
  name,
  photoUrl,
  role,
  status,
});

export async function findUser(uid: string): Promise<User | null> {
  const doc = await users.doc(uid).get();
  return doc.exists ? toUser(uid, doc.data() as UserDoc) : null;
}

/** Names and addresses for the given users, by ID. */
export async function findPeople(uids: string[]): Promise<Map<string, Person>> {
  const unique = [...new Set(uids)];
  if (unique.length === 0) return new Map();
  const docs = await db.getAll(...unique.map((uid) => users.doc(uid)));
  return new Map(docs.map((doc) => [doc.id, { uid: doc.id, name: doc.get('name'), email: doc.get('email') }]));
}
