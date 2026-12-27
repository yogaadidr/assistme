
// The "demo-" prefix makes Firebase tools refuse to contact a real project.
export const projectId = 'demo-assistant';

const firestoreHost = emulator('FIRESTORE_EMULATOR_HOST');
const authHost = emulator('FIREBASE_AUTH_EMULATOR_HOST');

function emulator(name: string): string {
  const host = process.env[name];
  if (!host) throw new Error(`${name} is not set. Run the tests with "npm test", which starts local Firebase.`);
  return host;
}

export const documentUrl = (path: string) =>
  `http://${firestoreHost}/v1/projects/${projectId}/databases/(default)/documents/${path}`;

/** Signs in a made-up Google user on the local emulator and returns their ID token. */
export async function googleIdToken(email: string, claims: object = {}): Promise<string> {
  const google = JSON.stringify({ sub: email, email, email_verified: true, name: email.split('@')[0], ...claims });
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

export async function clearData() {
  await fetch(
    `http://${firestoreHost}/emulator/v1/projects/${projectId}/databases/(default)/documents`,
    { method: 'DELETE' },
  );
}

/** Signs in with an email and password, which the app must not accept. */
export async function passwordIdToken(email: string): Promise<string> {
  const response = await fetch(`http://${authHost}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=test`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'only-for-tests', returnSecureToken: true }),
  });
  return ((await response.json()) as { idToken: string }).idToken;
}
