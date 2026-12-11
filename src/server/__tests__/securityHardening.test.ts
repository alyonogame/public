import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  getCandidateAesKeys,
  encryptAesGcmV2,
  decryptAesGcmV2,
  decryptVaultValue,
} from '../crypto';
import { encryptData, decryptData, getEnvSecretKeys } from '../../lib/cryptoUtils';
import {
  mintDidCookie,
  verifyDidCookie,
  issueStatelessNonce,
  verifyStatelessNonce,
  handleSessionInit,
} from '../security/gateCore';
import { isValidDestinationUrl, resolveDestinationUrl } from '../services/linkService';

const savedEnvKeys = [
  'NODE_ENV',
  'AES_KEY',
  'AES_KEY_PREVIOUS',
  'AES_SECRET',
  'VAULT_SECRET_KEY',
  'VITE_VAULT_SECRET_KEY',
  'VITE_AES_SECRET',
  'PUBLIC_DOMAIN',
  'VITE_PUBLIC_DOMAIN',
  'ALLOW_T3_FIRESTORE_FALLBACK',
];

function withCleanEnv(overrides: Record<string, string | undefined>, fn: () => Promise<void> | void) {
  const backup: Record<string, string | undefined> = {};
  for (const k of savedEnvKeys) {
    backup[k] = process.env[k];
    delete process.env[k];
  }
  for (const [k, v] of Object.entries(overrides)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  const restore = () => {
    for (const k of savedEnvKeys) {
      if (backup[k] === undefined) delete process.env[k];
      else process.env[k] = backup[k];
    }
  };
  try {
    const res = fn();
    if (res && typeof (res as Promise<void>).then === 'function') {
      return (res as Promise<void>).finally(restore);
    }
    restore();
  } catch (err) {
    restore();
    throw err;
  }
}

test('server crypto fails closed in production when no AES env key is configured', async () => {
  await withCleanEnv({ NODE_ENV: 'production' }, async () => {
    const keys = getCandidateAesKeys({ NODE_ENV: 'production' });
    assert.deepEqual(keys, []);
    await assert.rejects(
      () => encryptAesGcmV2('https://cdn.example.org/app.apk', { NODE_ENV: 'production' }),
      /AES_KEY is not configured/
    );
  });
});

test('server crypto encrypts, decrypts, and supports zero-downtime key rotation via AES_KEY_PREVIOUS', async () => {
  await withCleanEnv({ NODE_ENV: 'production' }, async () => {
    const oldKey = 'unit-test-old-aes-vault-secret-key-v1';
    const newKey = 'unit-test-new-aes-vault-secret-key-v2';
    const plaintext = 'https://downloads.example.org/releases/app-v2.apk';

    const envelope = await encryptAesGcmV2(plaintext, { NODE_ENV: 'production', AES_KEY: oldKey });
    assert.ok(envelope.startsWith('v2.'));

    // Wrong key alone fails to decrypt
    const wrongDecrypt = await decryptAesGcmV2(envelope, { NODE_ENV: 'production', AES_KEY: newKey });
    assert.equal(wrongDecrypt, '');

    // New key + AES_KEY_PREVIOUS decrypts smoothly
    const rotatedDecrypt = await decryptVaultValue(envelope, {
      NODE_ENV: 'production',
      AES_KEY: newKey,
      AES_KEY_PREVIOUS: oldKey,
    });
    assert.equal(rotatedDecrypt, plaintext);
  });
});

test('server crypto uses lazy ephemeral per-process key in local development without hardcoded repo secrets', async () => {
  await withCleanEnv({ NODE_ENV: 'development' }, async () => {
    const keys = getCandidateAesKeys({ NODE_ENV: 'development' });
    assert.equal(keys.length, 1);
    assert.ok(!keys[0].includes('default-v12'));
    assert.ok(!keys[0].includes('yono_secure'));

    const env = { NODE_ENV: 'development' };
    const cipher = await encryptAesGcmV2('https://cdn.example.org/dev.apk', env);
    const plain = await decryptVaultValue(cipher, env);
    assert.equal(plain, 'https://cdn.example.org/dev.apk');
  });
});

test('cryptoUtils does not leak plaintext when no key is configured and round-trips with explicit key', () => {
  withCleanEnv({ NODE_ENV: 'production' }, () => {
    assert.deepEqual(getEnvSecretKeys(), []);
    assert.equal(encryptData('https://cdn.example.org/secret.apk'), '');

    const key = 'unit-test-client-crypto-secret-key';
    const encrypted = encryptData('https://cdn.example.org/secret.apk', key);
    assert.ok(encrypted.startsWith('U2FsdGVkX1'));
    assert.equal(decryptData(encrypted, key), 'https://cdn.example.org/secret.apk');
  });
});

test('gateCore fails closed in production when HMAC signing secrets are omitted', async () => {
  const prodEmptyEnv = { NODE_ENV: 'production' };
  const minted = await mintDidCookie(prodEmptyEnv);
  assert.equal(minted, null);

  const nonce = await issueStatelessNonce('sample-app', prodEmptyEnv);
  assert.equal(nonce, null);

  const initRes = await handleSessionInit({
    method: 'POST',
    path: '/api/v1/app/session-init',
    headers: {
      'user-agent': 'Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
      host: 'example.org',
      'accept-language': 'en-IN,en;q=0.9',
    },
    rawBody: JSON.stringify({ appId: 'sample-app' }),
    ip: '49.36.100.20',
    adapter: 'express',
    env: prodEmptyEnv,
  });
  const initBody = JSON.parse(initRes.body);
  assert.equal(initBody.nonce, undefined);
  assert.equal(initBody.status, 'retry');

  const verifyForged = await verifyStatelessNonce(
    `0123456789abcdef0123456789abcdef.${Date.now()}.forgedSignature`,
    'sample-app',
    prodEmptyEnv
  );
  assert.equal(verifyForged.valid, false);
});

test('gateCore signs, verifies, rejects tampering, and supports NONCE_HMAC_SECRET_PREVIOUS rotation', async () => {
  const oldNonceSecret = 'unit-test-nonce-secret-v1-32bytes';
  const newNonceSecret = 'unit-test-nonce-secret-v2-32bytes';
  const didSecret = 'unit-test-did-secret-v1-32bytes';

  const v1Env = {
    NODE_ENV: 'production',
    DID_HMAC_SECRET: didSecret,
    NONCE_HMAC_SECRET: oldNonceSecret,
  };
  const v2Env = {
    NODE_ENV: 'production',
    DID_HMAC_SECRET: didSecret,
    NONCE_HMAC_SECRET: newNonceSecret,
    NONCE_HMAC_SECRET_PREVIOUS: oldNonceSecret,
  };

  const minted = await mintDidCookie(v1Env);
  assert.ok(minted && minted.did.length === 32);
  const cookiePair = minted.setCookie.split(';')[0];
  assert.equal(await verifyDidCookie(cookiePair, v1Env), minted.did);
  assert.equal(await verifyDidCookie(`${cookiePair}x`, v1Env), null);

  const nonce = await issueStatelessNonce('demo-slug', v1Env);
  assert.ok(nonce);

  const verifiedV2 = await verifyStatelessNonce(nonce, 'demo-slug', v2Env);
  assert.equal(verifiedV2.valid, true);

  const wrongApp = await verifyStatelessNonce(nonce, 'other-slug', v2Env);
  assert.equal(wrongApp.valid, false);
});

test('isValidDestinationUrl blocks unsafe schemes, credentials, private/metadata IPs, and gateway/self loops', () => {
  withCleanEnv({ PUBLIC_DOMAIN: 'https://store.example.com' }, () => {
    assert.equal(isValidDestinationUrl('https://downloads.vendor.org/release/app.apk'), true);

    // Unsafe schemes & embedded credentials
    assert.equal(isValidDestinationUrl('javascript:alert(1)'), false);
    assert.equal(isValidDestinationUrl('data:text/html,<script>alert(1)</script>'), false);
    assert.equal(isValidDestinationUrl('https://admin:secret@vendor.org/app.apk'), false);

    // Loopback, RFC1918 & cloud metadata endpoints
    assert.equal(isValidDestinationUrl('http://127.0.0.1:3000/secret'), false);
    assert.equal(isValidDestinationUrl('http://localhost/admin'), false);
    assert.equal(isValidDestinationUrl('http://169.254.169.254/latest/meta-data/'), false);
    assert.equal(isValidDestinationUrl('http://10.0.0.1/internal'), false);
    assert.equal(isValidDestinationUrl('http://192.168.1.5/internal'), false);
    assert.equal(isValidDestinationUrl('http://172.16.0.9/internal'), false);

    // Self-domain & gateway loops
    assert.equal(isValidDestinationUrl('https://store.example.com/app/test'), false);
    assert.equal(isValidDestinationUrl('https://www.store.example.com/app/test'), false);
    assert.equal(isValidDestinationUrl('https://vendor.org/moreinfo/test-app'), false);
    assert.equal(isValidDestinationUrl('https://vendor.org/gateway/test-app'), false);
  });
});

test('linkService does not call Database A Firestore REST when ALLOW_T3_FIRESTORE_FALLBACK is not enabled', async () => {
  const originalFetch = globalThis.fetch;
  let fetchCalled = false;
  globalThis.fetch = (async () => {
    fetchCalled = true;
    throw new Error('Unexpected outbound Firestore fetch during public link resolution');
  }) as typeof fetch;

  try {
    const result = await resolveDestinationUrl('non-existent-app-slug-xyz-999', {
      NODE_ENV: 'production',
      AES_KEY: 'unit-test-aes-key-32-bytes-long',
      VITE_FIREBASE_PROJECT_ID: 'should-not-be-queried',
      VITE_FIREBASE_API_KEY: 'AIzaFakeTestKeyForIsolationCheck',
    });
    assert.equal(result.url, null);
    assert.equal(result.tier, 'NONE');
    assert.equal(fetchCalled, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('firestore.rules enforces white-label admin isolation with zero write bypasses or hardcoded personal emails', () => {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const rulesSrc = fs.readFileSync(rulesPath, 'utf8');

  assert.ok(!rulesSrc.includes('_rest_admin_bypass'), 'firestore.rules must not contain _rest_admin_bypass');
  assert.ok(!rulesSrc.includes('aistudio_preview_bypass_key'), 'firestore.rules must not contain preview bypass key');
  assert.ok(!rulesSrc.includes('defentechscholar@gmail.com'), 'firestore.rules must not hardcode personal emails');
  assert.ok(!rulesSrc.includes('abdulkalamlaskar75@gmail.com'), 'firestore.rules must not hardcode personal emails');
  assert.ok(rulesSrc.includes('isPrivateStoreDoc'), 'firestore.rules must guard private store_data documents');
  assert.ok(rulesSrc.includes("docId == 'settings' || docId == 'secure_links'"));
  assert.ok(rulesSrc.includes('match /sec_git/{docId}'));
  assert.ok(rulesSrc.includes('isValidReport'));
  assert.ok(rulesSrc.includes('request.auth.token.email_verified == true'));
});
