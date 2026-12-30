import assert from 'node:assert/strict';
import test from 'node:test';
import { parseReadableError } from './firebase.ts';

test('parseReadableError explains missing Firebase Google provider setup', () => {
  assert.match(
    parseReadableError({ code: 'auth/operation-not-allowed', message: 'provider disabled' }),
    /Enable Google in Firebase Authentication/
  );
  assert.match(
    parseReadableError(new Error('The requested action is invalid')),
    /Android OAuth app is configured/
  );
});

test('parseReadableError explains Android OAuth credential setup failures', () => {
  assert.match(
    parseReadableError({ code: 'auth/invalid-credential', message: 'rejected' }),
    /SHA-1\/SHA-256/
  );
});
