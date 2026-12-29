/** Real WebAuthn platform biometric (fingerprint / Face ID) helper for H7SKER. */

const BIOMETRIC_CRED_PREFIX = 'h7sker_bio_cred_';
const BIOMETRIC_ENABLED_PREFIX = 'h7sker_bio_on_';

function bufferToBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBuffer(b64url: string): ArrayBuffer {
  const padded = b64url.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(b64url.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export async function isBiometricAvailable(): Promise<boolean> {
  try {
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
    const enabled = localStorage.getItem(`${BIOMETRIC_ENABLED_PREFIX}${uid}`) === 'true' && Boolean(credentialId);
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
  const available = await isBiometricAvailable();
  if (!available) {
    throw new Error('Fingerprint / platform biometric sensor unavailable on this device.');
  }

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);
  const userIdBytes = new TextEncoder().encode(uid).slice(0, 64);

  const credential = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: 'H7SKER' },
      user: {
        id: userIdBytes,
        name: username || uid,
        displayName: `H7SKER (@${username})`,
      },
      pubKeyCredParams: [
        { alg: -7, type: 'public-key' }, // ES256
        { alg: -257, type: 'public-key' }, // RS256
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
}

export async function verifyBiometric(uid: string): Promise<boolean> {
  const { credentialId } = getBiometricState(uid);
  if (!credentialId) {
    throw new Error('No fingerprint registered.');
  }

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
