import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseServiceAccountFromEnv,
  normalizePrivateKeyPem,
  extractPkcs8Base64,
  buildFirestore403Hint,
} from '../../lib/serviceAccountParser';

const SAMPLE_KEY_BODY = 'MIIEvgIBADANBgkqhkiG9w0BAQEFAASCBKgwggSkAgEAAoIBAQCtestkeydata123456';
const SAMPLE_PEM = `-----BEGIN PRIVATE KEY-----\n${SAMPLE_KEY_BODY}\n-----END PRIVATE KEY-----\n`;

const SAMPLE_SA_OBJ = {
  type: 'service_account',
  project_id: 'demo-project-123',
  private_key_id: 'key123',
  private_key: SAMPLE_PEM,
  client_email: 'firebase-adminsdk-abc@demo-project-123.iam.gserviceaccount.com',
};

test('parseServiceAccountFromEnv handles standard raw JSON', () => {
  const res = parseServiceAccountFromEnv({
    FIREBASE_SERVICE_ACCOUNT_KEY: JSON.stringify(SAMPLE_SA_OBJ),
  });
  assert.equal(res.status, 'ok');
  assert.equal(res.serviceAccount?.project_id, 'demo-project-123');
  assert.equal(res.serviceAccount?.client_email, SAMPLE_SA_OBJ.client_email);
  assert.equal(extractPkcs8Base64(res.serviceAccount!.private_key), SAMPLE_KEY_BODY);
});

test('parseServiceAccountFromEnv handles outer quotes and double-stringified JSON', () => {
  const quoted = `'${JSON.stringify(SAMPLE_SA_OBJ)}'`;
  const res1 = parseServiceAccountFromEnv({ FIREBASE_SERVICE_ACCOUNT: quoted });
  assert.equal(res1.status, 'ok');
  assert.equal(res1.serviceAccount?.client_email, SAMPLE_SA_OBJ.client_email);

  const doubleEncoded = JSON.stringify(JSON.stringify(SAMPLE_SA_OBJ));
  const res2 = parseServiceAccountFromEnv({ FIREBASE_SERVICE_ACCOUNT_JSON: doubleEncoded });
  assert.equal(res2.status, 'ok');
  assert.equal(res2.serviceAccount?.client_email, SAMPLE_SA_OBJ.client_email);
});

test('parseServiceAccountFromEnv repairs raw unescaped newlines inside private_key from dashboard paste', () => {
  const rawDashboardPaste = `{
  "type": "service_account",
  "project_id": "demo-project-123",
  "client_email": "firebase-adminsdk-abc@demo-project-123.iam.gserviceaccount.com",
  "private_key": "-----BEGIN PRIVATE KEY-----
${SAMPLE_KEY_BODY}
-----END PRIVATE KEY-----
"
}`;
  const res = parseServiceAccountFromEnv({
    FIREBASE_SERVICE_ACCOUNT_KEY: rawDashboardPaste,
  });
  assert.equal(res.status, 'ok');
  assert.equal(res.serviceAccount?.project_id, 'demo-project-123');
  assert.equal(extractPkcs8Base64(res.serviceAccount!.private_key), SAMPLE_KEY_BODY);
});

test('parseServiceAccountFromEnv handles base64-encoded JSON', () => {
  const b64 = Buffer.from(JSON.stringify(SAMPLE_SA_OBJ), 'utf8').toString('base64');
  const res = parseServiceAccountFromEnv({
    GOOGLE_APPLICATION_CREDENTIALS_JSON: b64,
  });
  assert.equal(res.status, 'ok');
  assert.equal(res.serviceAccount?.client_email, SAMPLE_SA_OBJ.client_email);
});

test('parseServiceAccountFromEnv handles split FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY with quotes and escaped newlines', () => {
  const res = parseServiceAccountFromEnv({
    FIREBASE_PROJECT_ID: 'demo-project-123',
    FIREBASE_CLIENT_EMAIL: '"firebase-adminsdk-abc@demo-project-123.iam.gserviceaccount.com"',
    FIREBASE_PRIVATE_KEY: `"-----BEGIN PRIVATE KEY-----\\\\n${SAMPLE_KEY_BODY}\\\\n-----END PRIVATE KEY-----\\\\n"`,
  });
  assert.equal(res.status, 'ok');
  assert.equal(res.serviceAccount?.client_email, SAMPLE_SA_OBJ.client_email);
  assert.equal(extractPkcs8Base64(res.serviceAccount!.private_key), SAMPLE_KEY_BODY);
});

test('parseServiceAccountFromEnv reports missing vs parse_error distinctly', () => {
  const missing = parseServiceAccountFromEnv({});
  assert.equal(missing.status, 'missing');
  assert.equal(missing.serviceAccount, null);

  const malformed = parseServiceAccountFromEnv({
    FIREBASE_SERVICE_ACCOUNT_KEY: '{not valid json',
  });
  assert.equal(malformed.status, 'parse_error');
  assert.equal(malformed.sourceEnvKey, 'FIREBASE_SERVICE_ACCOUNT_KEY');
  assert.ok(malformed.error && malformed.error.includes('FIREBASE_SERVICE_ACCOUNT_KEY'));
});

test('normalizePrivateKeyPem strips quotes and normalizes escaped newlines', () => {
  const normalized = normalizePrivateKeyPem(`"-----BEGIN PRIVATE KEY-----\\nABC\\n-----END PRIVATE KEY-----"`);
  assert.equal(normalized, '-----BEGIN PRIVATE KEY-----\nABC\n-----END PRIVATE KEY-----');
});

test('buildFirestore403Hint pinpoints exact root cause without exposing secrets', () => {
  const missingHint = buildFirestore403Hint({
    targetProjectId: 'demo-project-123',
    saStatus: 'missing',
    authSource: 'none',
  });
  assert.ok(missingHint.includes('FIREBASE_SERVICE_ACCOUNT_KEY is not set'));
  assert.ok(missingHint.includes('redeploy'));

  const mismatchHint = buildFirestore403Hint({
    targetProjectId: 'target-proj',
    saStatus: 'ok',
    saProjectId: 'other-proj',
    authSource: 'service_account',
  });
  assert.ok(mismatchHint.includes('other-proj'));
  assert.ok(mismatchHint.includes('target-proj'));

  const parseHint = buildFirestore403Hint({
    targetProjectId: 'demo-project-123',
    saStatus: 'parse_error',
    saParseError: 'FIREBASE_SERVICE_ACCOUNT_KEY is set but could not be parsed',
    authSource: 'none',
  });
  assert.ok(parseHint.includes('could not be parsed'));

  const idkitHint = buildFirestore403Hint({
    targetProjectId: 'demo-project-123',
    saStatus: 'missing',
    authSource: 'idkit_email',
    idkitUid: 'uid_abc_123',
  });
  assert.ok(idkitHint.includes('/admins/uid_abc_123'));
});
