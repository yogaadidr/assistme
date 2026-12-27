import { randomUUID } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

// The "demo-" prefix makes Firebase tools refuse to contact a real project.
export const projectId = 'demo-assistant';

const firestoreHost = emulator('FIRESTORE_EMULATOR_HOST');
const authHost = emulator('FIREBASE_AUTH_EMULATOR_HOST');

function emulator(name: string): string {
  const host = process.env[name];
  if (!host) throw new Error(`${name} is not set. Run the tests with "npm test", which starts local Firebase.`);
  return host;
}

export const db = getFirestore(initializeApp({ projectId }));

export const documentUrl = (path: string) =>
  `http://${firestoreHost}/v1/projects/${projectId}/databases/(default)/documents/${path}`;

/** Signs in a made-up Google user on the local emulator and returns their ID token. */
export async function googleIdToken(email: string): Promise<string> {
  const google = JSON.stringify({ sub: randomUUID(), email, email_verified: true, name: email });
  const response = await fetch(
    `http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=test`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        postBody: new URLSearchParams({ id_token: google, providerId: 'google.com' }).toString(),
        requestUri: 'http://localhost',
        returnSecureToken: true,
      }),
    },
  );
  if (!response.ok) throw new Error(`Test sign-in failed: ${await response.text()}`);
  return ((await response.json()) as { idToken: string }).idToken;
}
