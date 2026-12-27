import { randomUUID } from 'node:crypto';
import { Hono } from 'hono';
import type { User } from '../shared/types.js';
import { type Env, type GoogleAccount, inactive, notInvited, requireGoogle, requireUser } from './auth.js';
import { ApiError } from './errors.js';
import { auth, db } from './firebase.js';

type UserDoc = Omit<User, 'uid'> & { emailLower: string; createdAt: number };

const users = db.collection('users');
const invitation = (email: string) => db.collection('invitations').doc(email.toLowerCase());

const toUser = (uid: string, { email, name, photoUrl, role, status }: UserDoc): User => ({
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

/** Signs in an existing member, or admits an invited person or the first admin. */
async function join(google: GoogleAccount): Promise<User> {
  const { uid, email, name, photoUrl } = google;
  const emailLower = email.toLowerCase();
  return db.runTransaction(async (tx) => {
    const ref = users.doc(uid);
    const existing = (await tx.get(ref)).data() as UserDoc | undefined;
    if (existing) {
      if (existing.status !== 'active') throw inactive();
      const latest = { email, emailLower, name, photoUrl };
      tx.update(ref, latest);
      return toUser(uid, { ...existing, ...latest });
    }

    const firstAdmin = emailLower === process.env.FIRST_ADMIN_EMAIL?.trim().toLowerCase();
    const invited = (await tx.get(invitation(email))).exists;
    if (!invited && !firstAdmin) throw notInvited();

    const now = Date.now();
    const user: UserDoc = {
      email,
      emailLower,
      name,
      photoUrl,
      role: firstAdmin ? 'admin' : 'member',
      status: 'active',
      createdAt: now,
    };
    tx.create(ref, user);
    tx.create(db.collection('todoLists').doc(randomUUID()), {
      ownerId: uid,
      access: {},
      title: 'My tasks',
      version: 1,
      pageCounts: [],
      createdAt: now,
      updatedAt: now,
    });
    tx.delete(invitation(email));
    return toUser(uid, user);
  });
}

/** Firebase keeps the first name and picture in the token; the Google entry follows later changes. */
async function currentProfile(uid: string): Promise<Pick<GoogleAccount, 'name' | 'photoUrl'>> {
  const { providerData } = await auth.getUser(uid);
  const google = providerData.find((provider) => provider.providerId === 'google.com');
  return { name: google?.displayName ?? '', photoUrl: google?.photoURL ?? '' };
}

export const userRoutes = new Hono<Env>();

userRoutes.post('/session', requireGoogle, async (c) => {
  const google = c.get('google');
  try {
    return c.json(await join({ ...google, ...(await currentProfile(google.uid)) }));
  } catch (error) {
    // Leave no sign-in record behind for someone who was never invited.
    if (error instanceof ApiError && error.code === 'not_invited') await auth.deleteUser(google.uid).catch(() => {});
    throw error;
  }
});

userRoutes.get('/me', requireGoogle, requireUser, (c) => c.json(c.get('user')));
