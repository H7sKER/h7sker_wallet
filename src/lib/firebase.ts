import { Capacitor } from '@capacitor/core';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  indexedDBLocalPersistence,
  initializeAuth,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = Capacitor.isNativePlatform()
  ? initializeAuth(app, { persistence: indexedDBLocalPersistence })
  : getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
    return 'Google sign-in is disabled. Enable Google in Firebase Authentication sign-in providers.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'This sign-in domain is not authorized in Firebase Authentication.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/invalid-app-credential') {
    return 'Google sign-in was rejected. Check the Android app registration and signing SHA-1/SHA-256 in Firebase.';
  }
  if (code === 'auth/invalid-api-key') {
    return 'The Firebase API key is invalid. Check the app Firebase configuration.';
  }
  if (raw.toLowerCase().includes('the requested action is invalid')) {
    return 'Firebase rejected this sign-in action. Verify Google sign-in is enabled and the Android OAuth app is configured.';
  }
  if (raw.toLowerCase().includes('default firebaseapp is not initialized')) {
    return 'Android Firebase is not configured. Add the matching google-services.json and signing fingerprints in Firebase.';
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
