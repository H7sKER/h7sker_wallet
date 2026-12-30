import { Capacitor } from '@capacitor/core';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
  type Auth,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  const dbId = firebaseConfig.firestoreDatabaseId?.trim();
  const useCustomDbId = Boolean(dbId && dbId !== '(default)');
  try {
    return useCustomDbId
      ? initializeFirestore(app, { experimentalAutoDetectLongPolling: true }, dbId)
      : initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
  } catch {
    return useCustomDbId ? getFirestore(app, dbId) : getFirestore(app);
  }
}

export const db = createFirestoreInstance();

function createAuthInstance(): Auth {
  if (Capacitor.isNativePlatform()) {
    try {
      return initializeAuth(app, { persistence: indexedDBLocalPersistence });
    } catch {
      return getAuth(app);
    }
  }
  return getAuth(app);
}

export const auth = createAuthInstance();
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export async function testConnection(): Promise<void> {
  if (typeof window === 'undefined') return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (msg.includes('the client is offline')) {
      console.error(
        `Firestore unreachable for project "${firebaseConfig.projectId}". Ensure Cloud Firestore (default) database is created and enabled in Firebase Console.`
      );
    }
  }
}

void testConnection();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/** Extract a clean human-friendly error message from a Firestore or thrown error. */
export function parseReadableError(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!error) return fallback;
  const raw = error instanceof Error ? error.message : String(error);
  const code =
    typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
      ? error.code
      : '';

  if (code === 'auth/operation-not-allowed') {
    return 'Sign-in provider is disabled. Enable Google in Firebase Authentication (and Email/Password if using password login).';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This sign-in domain is not authorized in Firebase Authentication.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Sign-in popup was blocked by the browser. Allow popups and try again.';
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return 'Sign-in popup was closed before finishing. Please try again.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while connecting to Firebase Auth. Check your internet connection.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/invalid-app-credential') {
    return 'Invalid credentials or rejected sign-in. Check your email/password, or for Google verify google-services.json and APK SHA-1/SHA-256 fingerprint.';
  }
  if (code === 'auth/invalid-api-key') {
    return 'The Firebase API key is invalid. Check the app Firebase configuration.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'This email is already registered. Switch to Login to sign in.';
  }
  if (code === 'auth/invalid-email') {
    return 'Enter a valid email address.';
  }
  if (code === 'auth/weak-password') {
    return 'Password must be at least 6 characters.';
  }
  if (code === 'auth/user-not-found' || code === 'auth/wrong-password') {
    return 'Incorrect email or password. Please try again.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Please wait a minute and try again.';
  }
  if (code === 'failed-precondition' || raw.toLowerCase().includes('requires an index')) {
    return 'Database index is missing for this query. Please reload the updated app version.';
  }
  if (raw.toLowerCase().includes('the client is offline') || raw.toLowerCase().includes('unavailable')) {
    return 'Cannot reach Firebase Firestore right now. Check your internet connection and Firebase config.';
  }
  if (raw.toLowerCase().includes('the requested action is invalid')) {
    return 'Firebase rejected this sign-in action. Verify Google sign-in is enabled and the Android OAuth app is configured.';
  }
  if (raw.toLowerCase().includes('default firebaseapp is not initialized')) {
    return 'Android Firebase is not configured. Add the matching google-services.json and signing fingerprints in Firebase.';
  }
  if (raw.toLowerCase().includes('audience') || raw.toLowerCase().includes('mismatch')) {
    return 'Firebase project mismatch between Android google-services.json and web firebase-applet-config.json.';
  }

  try {
    const parsed = JSON.parse(raw) as Partial<FirestoreErrorInfo>;
    if (parsed && typeof parsed.error === 'string') {
      if (parsed.error.includes('permission-denied') || parsed.error.includes('Missing or insufficient permissions')) {
        return 'Permission denied by wallet security rules. Please verify your inputs or sign in again.';
      }
      if (parsed.error.includes('Quota exceeded')) {
        return 'Daily database quota exceeded. Please try again after midnight Pacific.';
      }
      if (parsed.error.includes('requires an index')) {
        return 'Database index is missing for this query. Please reload the updated app version.';
      }
      return parsed.error;
    }
  } catch {
    // Plain error message
  }
  if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
    return 'Action blocked by security rules. Please check card details, balance, or code status.';
  }
  return raw || fallback;
}
