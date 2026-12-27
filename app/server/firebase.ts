import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

function start() {
  const key = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (key) return initializeApp({ credential: cert(JSON.parse(key)) });
  if (process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST) {
    return initializeApp({ projectId: process.env.GCLOUD_PROJECT });
  }
  throw new Error('FIREBASE_SERVICE_ACCOUNT is not set. See .env.example.');
}

const firebase = getApps()[0] ?? start();

export const auth = getAuth(firebase);
export const db = getFirestore(firebase);
