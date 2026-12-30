/** Real native Android BiometricPrompt + WebAuthn platform biometric helper for H7SKER. */

const BIOMETRIC_CRED_PREFIX = 'h7sker_bio_cred_';
const BIOMETRIC_ENABLED_PREFIX = 'h7sker_bio_on_';

interface NativeBiometricBridge {
  isAvailable: () => boolean;
  authenticate: (callbackId: string, title: string, subtitle: string) => void;
}

declare global {
  interface Window {
    H7SKERBiometric?: NativeBiometricBridge;
    __h7skerBiometricCallback?: (callbackId: string, success: boolean, message: string) => void;
  }
}

const pendingNativeCallbacks = new Map<
  string,
  { resolve: (ok: boolean) => void; reject: (err: Error) => void }
>();

function ensureNativeCallbackDispatcher(): void {
  if (typeof window === 'undefined') return;
  window.__h7skerBiometricCallback = (callbackId, success, message) => {
    const entry = pendingNativeCallbacks.get(callbackId);
    if (!entry) return;
    pendingNativeCallbacks.delete(callbackId);
    if (success) {
      entry.resolve(true);
    } else {
      entry.reject(new Error(message || 'Fingerprint verification cancelled.'));
    }
  };
}

function hasNativeBiometricBridge(): boolean {
  try {
    return typeof window !== 'undefined' && Boolean(window.H7SKERBiometric?.authenticate);
  } catch {
    return false;
  }
}

function runNativeBiometricPrompt(title: string, subtitle: string): Promise<boolean> {
  ensureNativeCallbackDispatcher();
  return new Promise<boolean>((resolve, reject) => {
    const id = `bio_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const timeout = window.setTimeout(() => {
      if (pendingNativeCallbacks.has(id)) {
        pendingNativeCallbacks.delete(id);
        reject(new Error('Biometric prompt timed out. Try again or use PIN.'));
      }
    }, 65000);

    pendingNativeCallbacks.set(id, {
      resolve: (ok) => {
        window.clearTimeout(timeout);
        resolve(ok);
      },
      reject: (err) => {
        window.clearTimeout(timeout);
        reject(err);
      },
    });

    try {
      window.H7SKERBiometric!.authenticate(id, title, subtitle);
    } catch {
      window.clearTimeout(timeout);
      pendingNativeCallbacks.delete(id);
      reject(new Error('Could not open Android fingerprint prompt.'));
    }
  });
}

function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBuffer(b64url: string): ArrayBuffer {
  const padded = b64url
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(b64url.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function isBiometricAvailable(): Promise<boolean> {
  try {
    if (hasNativeBiometricBridge()) {
      return Boolean(window.H7SKERBiometric?.isAvailable());
    }
    if (
      typeof window === 'undefined' ||
      !window.PublicKeyCredential ||
      !navigator.credentials
    ) {
      return false;
    }
    if (typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
    return false;
  } catch {
    return false;
  }
}

export function getBiometricState(uid: string): { enabled: boolean; credentialId: string | null } {
  try {
    const credentialId = localStorage.getItem(`${BIOMETRIC_CRED_PREFIX}${uid}`);
    const enabled =
      localStorage.getItem(`${BIOMETRIC_ENABLED_PREFIX}${uid}`) === 'true' && Boolean(credentialId);
    return { enabled, credentialId };
  } catch {
    return { enabled: false, credentialId: null };
  }
}

export function disableBiometric(uid: string): void {
  try {
    localStorage.removeItem(`${BIOMETRIC_CRED_PREFIX}${uid}`);
    localStorage.removeItem(`${BIOMETRIC_ENABLED_PREFIX}${uid}`);
  } catch {
    // Ignore storage errors
  }
}

export async function registerBiometric(uid: string, username: string): Promise<string> {
  // 1) Native Android BiometricPrompt inside Capacitor APK
  if (hasNativeBiometricBridge()) {
    const nativeReady = Boolean(window.H7SKERBiometric?.isAvailable());
    if (!nativeReady) {
      throw new Error(
        'No fingerprint enrolled in Android Settings. Add a fingerprint on your phone or use the 4-digit PIN.'
      );
    }
    await runNativeBiometricPrompt(
      'Enable H7SKER Fingerprint',
      `Confirm your fingerprint for @${username}`
    );
    const credentialId = `native_biometric_${uid}`;
    localStorage.setItem(`${BIOMETRIC_CRED_PREFIX}${uid}`, credentialId);
    localStorage.setItem(`${BIOMETRIC_ENABLED_PREFIX}${uid}`, 'true');
    return credentialId;
  }

  // 2) WebAuthn platform biometric on HTTPS browsers / PWAs
  const available = await isBiometricAvailable();
  if (!available) {
    throw new Error(
      'Fingerprint sensor is unavailable in this browser view. Use the 4-digit PIN below, or open on a phone/APK with fingerprint enabled.'
    );
  }

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);
  const userIdBytes = new TextEncoder().encode(uid).slice(0, 64);

  const isLocalLike =
    window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

  const rpConfig: PublicKeyCredentialRpEntity = isLocalLike
    ? { name: 'H7SKER', id: window.location.hostname }
    : { name: 'H7SKER' };

  try {
    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: rpConfig,
        user: {
          id: userIdBytes,
          name: username || uid,
          displayName: `H7SKER (@${username})`,
        },
        pubKeyCredParams: [
          { alg: -7, type: 'public-key' },
          { alg: -257, type: 'public-key' },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!credential) {
      throw new Error('Fingerprint registration cancelled.');
    }

    const credentialId = bufferToBase64Url(credential.rawId);
    localStorage.setItem(`${BIOMETRIC_CRED_PREFIX}${uid}`, credentialId);
    localStorage.setItem(`${BIOMETRIC_ENABLED_PREFIX}${uid}`, 'true');
    return credentialId;
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'SecurityError' || name === 'NotAllowedError') {
      throw new Error(
        'Fingerprint registration was blocked or cancelled. If inside a preview frame, open in a full tab or use the 4-digit PIN.'
      );
    }
    throw err;
  }
}

export async function verifyBiometric(uid: string): Promise<boolean> {
  const { credentialId } = getBiometricState(uid);
  if (!credentialId) {
    throw new Error('No fingerprint registered.');
  }

  // Native Android BiometricPrompt verification
  if (credentialId.startsWith('native_biometric_')) {
    if (!hasNativeBiometricBridge()) {
      throw new Error('Use your 4-digit PIN on this browser.');
    }
    return runNativeBiometricPrompt('Unlock H7SKER', 'Touch the fingerprint sensor to unlock');
  }

  // WebAuthn verification
  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);

  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge,
      allowCredentials: [
        {
          id: base64UrlToBuffer(credentialId),
          type: 'public-key',
          transports: ['internal'],
        },
      ],
      userVerification: 'required',
      timeout: 60000,
    },
  });

  return Boolean(assertion);
}
