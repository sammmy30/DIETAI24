
import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import { existsSync, readFileSync } from 'node:fs';

const serviceAccountPath =
  process.env.FIREBASE_SERVICE_ACCOUNT_FILE ||
  '/etc/secrets/firebase-service-account.json';

let firebaseAuth: Auth | null = null;

if (getApps().length > 0) {
  firebaseAuth = getAuth();
} else if (existsSync(serviceAccountPath)) {
  const serviceAccount = JSON.parse(
    readFileSync(serviceAccountPath, 'utf8')
  );

  const app = initializeApp({
    credential: cert(serviceAccount),
  });

  firebaseAuth = getAuth(app);
}

export async function verifyFirebaseToken(token: string) {
  if (!firebaseAuth) {
    throw new Error('Firebase Admin credentials are not configured.');
  }

  return firebaseAuth.verifyIdToken(token);
}
