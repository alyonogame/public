import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface RuntimeSecretsResult {
  hydrated: string[];
  persisted: boolean;
  filePath: string;
}

interface StoredRuntimeSecrets {
  DID_HMAC_SECRET?: string;
  NONCE_HMAC_SECRET?: string;
  AES_KEY?: string;
  AES_SECRET?: string;
  createdAt?: string;
  updatedAt?: string;
}

function isStrongSecret(val: unknown): val is string {
  return typeof val === 'string' && val.trim().length >= 32;
}

function generateSecretHex(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Node-only startup secret hydrator for self-hosted Master Clone / Cloudflare Tunnel deployments.
 *
 * Ensures that DID_HMAC_SECRET, NONCE_HMAC_SECRET, AES_KEY, and AES_SECRET are always populated
 * with strong 256-bit persistent secrets stored in `.data/runtime_secrets.json` (mode 0600)
 * whenever explicit environment variables are not provided.
 *
 * Guarantees:
 * - Never overrides any explicit environment variable already present in `env`.
 * - Respects GATE_SIGNING_SECRET if explicitly configured (does not override DID/NONCE keys when set).
 * - Never affects unit tests that call `crypto.ts` or `gateCore.ts` directly with isolated empty env maps.
 */
export function ensureRuntimeSecrets(options?: {
  dataDir?: string;
  env?: Record<string, string | undefined>;
}): RuntimeSecretsResult {
  const targetEnv =
    options?.env || (process.env as Record<string, string | undefined>);
  const dataDir = options?.dataDir || path.join(process.cwd(), '.data');
  const filePath = path.join(dataDir, 'runtime_secrets.json');

  const hasExplicitGateMaster = isStrongSecret(targetEnv.GATE_SIGNING_SECRET);
  const needsDid = !isStrongSecret(targetEnv.DID_HMAC_SECRET) && !hasExplicitGateMaster;
  const needsNonce = !isStrongSecret(targetEnv.NONCE_HMAC_SECRET) && !hasExplicitGateMaster;
  const needsAesKey = !isStrongSecret(targetEnv.AES_KEY);
  const needsAesSecret = !isStrongSecret(targetEnv.AES_SECRET);

  if (!needsDid && !needsNonce && !needsAesKey && !needsAesSecret) {
    return { hydrated: [], persisted: false, filePath };
  }

  let stored: StoredRuntimeSecrets = {};
  try {
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        stored = parsed as StoredRuntimeSecrets;
      }
    }
  } catch {
    stored = {};
  }

  let dirty = false;
  const nowIso = new Date().toISOString();
  const hydrated: string[] = [];

  const ensureKey = (
    name: 'DID_HMAC_SECRET' | 'NONCE_HMAC_SECRET' | 'AES_KEY' | 'AES_SECRET',
    needed: boolean
  ) => {
    if (!needed) return;
    if (!isStrongSecret(stored[name])) {
      stored[name] = generateSecretHex();
      dirty = true;
    }
    targetEnv[name] = stored[name];
    hydrated.push(name);
  };

  ensureKey('DID_HMAC_SECRET', needsDid);
  ensureKey('NONCE_HMAC_SECRET', needsNonce);
  ensureKey('AES_KEY', needsAesKey);
  ensureKey('AES_SECRET', needsAesSecret);

  let persisted = false;
  if (dirty) {
    if (!stored.createdAt) stored.createdAt = nowIso;
    stored.updatedAt = nowIso;
    try {
      fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });
      const tmpPath = `${filePath}.${process.pid}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(stored, null, 2) + '\n', {
        encoding: 'utf8',
        mode: 0o600,
      });
      fs.renameSync(tmpPath, filePath);
      try {
        fs.chmodSync(filePath, 0o600);
      } catch {
        // Ignore chmod errors on non-POSIX filesystems
      }
      persisted = true;
    } catch (err) {
      console.warn('[SECURITY] Could not persist .data/runtime_secrets.json; using ephemeral process secrets:', err);
    }
  }

  return { hydrated, persisted, filePath };
}
