import { cert, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { GoogleAuth, JWT } from 'google-auth-library';

function start() {
  if (process.env.FIREBASE_SERVICE_ACCOUNT) return startWithKey(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT));
  if (process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    return initializeApp({ projectId: process.env.GCLOUD_PROJECT });
  }
  throw new Error('FIREBASE_SERVICE_ACCOUNT is not set. See .env.example.');
}

/**
 * By itself, firebase-admin signs in with this key in two ways that Google's library has deprecated.
 * Here one client, made the recommended way, signs in for both Authentication and Firestore.
 */
function startWithKey(key: { project_id: string; client_email: string; private_key: string }) {
  const authClient = new JWT({
    email: key.client_email,
    key: key.private_key,
    scopes: ['https://www.googleapis.com/auth/cloud-platform'],
  });
  const getAccessToken = async () => {
    const { token } = await authClient.getAccessToken();
    const expires = authClient.credentials.expiry_date;
    if (!token || !expires) throw new Error('Google returned no access token for the service account.');
    return { access_token: token, expires_in: Math.floor((expires - Date.now()) / 1000) };
  };
  const app = initializeApp({ credential: Object.assign(cert(key as ServiceAccount), { getAccessToken }) });
  getFirestore(app).settings({ auth: new GoogleAuth({ authClient, projectId: key.project_id }) });
  return app;
}

const firebase = getApps()[0] ?? start();

export const auth = getAuth(firebase);
export const db = getFirestore(firebase);
