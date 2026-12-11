export interface ParsedServiceAccount {
  project_id?: string;
  client_email: string;
  private_key: string;
}

export type ServiceAccountParseStatus = 'ok' | 'missing' | 'parse_error';

export interface ServiceAccountParseResult {
  serviceAccount: ParsedServiceAccount | null;
  status: ServiceAccountParseStatus;
  sourceEnvKey?: string;
  error?: string;
}

const SERVICE_ACCOUNT_ENV_KEYS = [
  'FIREBASE_SERVICE_ACCOUNT',
  'FIREBASE_SERVICE_ACCOUNT_KEY',
  'FIREBASE_SERVICE_ACCOUNT_JSON',
  'GOOGLE_APPLICATION_CREDENTIALS_JSON',
  'GOOGLE_SERVICE_ACCOUNT_KEY',
  'GCP_SERVICE_ACCOUNT_KEY',
] as const;

/**
 * Normalizes a PEM private key string from any env/JSON representation
 * (outer quotes, double-escaped \\n, single-escaped \n, or CRLF newlines).
 */
export function normalizePrivateKeyPem(rawKey: string | undefined | null): string {
  if (!rawKey || typeof rawKey !== 'string') return '';
  let key = rawKey.trim();
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1).trim();
  }
  // Handle double-escaped \\n and single-escaped \n as well as Windows CRLF
  key = key.replace(/\\\\n/g, '\n').replace(/\\n/g, '\n').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  return key.trim();
}

/**
 * Extracts raw PKCS#8 base64 body from a PEM private key for WebCrypto importKey().
 */
export function extractPkcs8Base64(pemKey: string): string {
  const normalized = normalizePrivateKeyPem(pemKey);
  return normalized
    .replace(/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/g, '')
    .replace(/-----END [A-Z0-9 ]*PRIVATE KEY-----/g, '')
    .replace(/["'\s]+/g, '');
}

/**
 * Escapes raw unescaped newlines/tabs inside JSON string literals.
 * Cloudflare Pages / web dashboards often turn "\n" inside private_key into literal
 * line breaks when users paste a multi-line service account JSON file.
 */
function repairControlCharsInsideJsonStrings(input: string): string {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
      } else if (ch === '\\') {
        out += ch;
        escaped = true;
      } else if (ch === '"') {
        out += ch;
        inString = false;
      } else if (ch === '\n') {
        out += '\\n';
      } else if (ch === '\r') {
        // drop raw CR inside string
      } else if (ch === '\t') {
        out += '\\t';
      } else {
        out += ch;
      }
    } else {
      if (ch === '"') inString = true;
      out += ch;
    }
  }
  return out;
}

function decodeBase64Utf8(b64: string): string | null {
  const cleaned = b64.replace(/\s+/g, '');
  if (!cleaned || cleaned.length < 16) return null;
  try {
    if (typeof atob === 'function') {
      return atob(cleaned);
    }
  } catch {
    // fall through
  }
  try {
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(cleaned, 'base64').toString('utf8');
    }
  } catch {
    // ignore
  }
  return null;
}

function validateServiceAccountObject(obj: unknown): ParsedServiceAccount | null {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
  const rec = obj as Record<string, unknown>;
  const clientEmail = typeof rec.client_email === 'string' ? rec.client_email.trim() : '';
  const privateKey = normalizePrivateKeyPem(typeof rec.private_key === 'string' ? rec.private_key : '');
  const projectId = typeof rec.project_id === 'string' ? rec.project_id.trim() : undefined;
  if (!clientEmail || !clientEmail.includes('@') || !privateKey || !privateKey.includes('PRIVATE KEY')) {
    return null;
  }
  return {
    client_email: clientEmail,
    private_key: privateKey,
    ...(projectId ? { project_id: projectId } : {}),
  };
}

function tryParseJsonCandidate(candidate: string): ParsedServiceAccount | null {
  const trimmed = candidate.trim();
  if (!trimmed) return null;

  const attempts: string[] = [trimmed];

  // Strip outer single/double quotes if user wrapped the JSON in quotes
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    attempts.push(trimmed.slice(1, -1).trim());
  }

  for (const rawAttempt of attempts) {
    // 1. Direct JSON parse (also handles double-stringified JSON strings)
    try {
      const parsed = JSON.parse(rawAttempt);
      if (typeof parsed === 'string') {
        const inner = validateServiceAccountObject(JSON.parse(repairControlCharsInsideJsonStrings(parsed)));
        if (inner) return inner;
      } else {
        const valid = validateServiceAccountObject(parsed);
        if (valid) return valid;
      }
    } catch {
      // try repaired control characters next
    }

    // 2. Repair raw newlines inside JSON strings (common in Cloudflare dashboard pastes)
    if (rawAttempt.startsWith('{')) {
      try {
        const repaired = repairControlCharsInsideJsonStrings(rawAttempt);
        const valid = validateServiceAccountObject(JSON.parse(repaired));
        if (valid) return valid;
      } catch {
        // continue
      }
    }
  }

  // 3. Base64-encoded JSON
  const decoded = decodeBase64Utf8(trimmed);
  if (decoded && decoded.trim().startsWith('{')) {
    try {
      const repaired = repairControlCharsInsideJsonStrings(decoded.trim());
      const valid = validateServiceAccountObject(JSON.parse(repaired));
      if (valid) return valid;
    } catch {
      // ignore
    }
  }

  return null;
}

/**
 * Parses Firebase Service Account credentials from any Cloudflare Pages / Node.js env object.
 * Supports full JSON (raw, quoted, double-encoded, multiline, base64) and split
 * FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY env variables.
 */
export function parseServiceAccountFromEnv(
  env: Record<string, string | undefined> | undefined | null
): ServiceAccountParseResult {
  if (!env || typeof env !== 'object') {
    return { serviceAccount: null, status: 'missing' };
  }

  let firstInvalidKey: string | undefined;

  for (const key of SERVICE_ACCOUNT_ENV_KEYS) {
    const raw = env[key];
    if (typeof raw === 'string' && raw.trim().length > 0) {
      const parsed = tryParseJsonCandidate(raw);
      if (parsed) {
        return { serviceAccount: parsed, status: 'ok', sourceEnvKey: key };
      }
      if (!firstInvalidKey) firstInvalidKey = key;
    }
  }

  // Fallback: split client_email + private_key env vars
  const clientEmail = String(env.FIREBASE_CLIENT_EMAIL || '').replace(/^["']|["']$/g, '').trim();
  const privateKey = normalizePrivateKeyPem(env.FIREBASE_PRIVATE_KEY);
  const projectId = String(env.FIREBASE_PROJECT_ID || env.VITE_FIREBASE_PROJECT_ID || '')
    .replace(/^["']|["']$/g, '')
    .trim();

  if (clientEmail && privateKey) {
    const valid = validateServiceAccountObject({
      project_id: projectId || undefined,
      client_email: clientEmail,
      private_key: privateKey,
    });
    if (valid) {
      return {
        serviceAccount: valid,
        status: 'ok',
        sourceEnvKey: 'FIREBASE_CLIENT_EMAIL+FIREBASE_PRIVATE_KEY',
      };
    }
    return {
      serviceAccount: null,
      status: 'parse_error',
      sourceEnvKey: 'FIREBASE_CLIENT_EMAIL+FIREBASE_PRIVATE_KEY',
      error: 'FIREBASE_CLIENT_EMAIL or FIREBASE_PRIVATE_KEY is malformed (must be a valid email and PEM private key).',
    };
  }

  if (firstInvalidKey) {
    return {
      serviceAccount: null,
      status: 'parse_error',
      sourceEnvKey: firstInvalidKey,
      error: `${firstInvalidKey} is set but could not be parsed as a valid Firebase Service Account JSON (requires client_email and private_key).`,
    };
  }

  if (clientEmail || env.FIREBASE_PRIVATE_KEY) {
    return {
      serviceAccount: null,
      status: 'parse_error',
      sourceEnvKey: clientEmail ? 'FIREBASE_CLIENT_EMAIL' : 'FIREBASE_PRIVATE_KEY',
      error: 'Both FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY must be set together (or set full FIREBASE_SERVICE_ACCOUNT_KEY JSON).',
    };
  }

  return { serviceAccount: null, status: 'missing' };
}

export interface FirestorePermissionDiagnosticInput {
  targetProjectId: string;
  saStatus: ServiceAccountParseStatus;
  saSourceEnvKey?: string;
  saParseError?: string;
  saProjectId?: string;
  saClientEmail?: string;
  authSource: 'service_account' | 'firebase_header' | 'idkit_email' | 'none';
  oauthError?: string;
  idkitUid?: string;
}

/**
 * Produces a concise, non-secret, actionable diagnostic hint explaining WHY Firestore returned 403.
 */
export function buildFirestore403Hint(input: FirestorePermissionDiagnosticInput): string {
  const {
    targetProjectId,
    saStatus,
    saParseError,
    saProjectId,
    saClientEmail,
    authSource,
    oauthError,
    idkitUid,
  } = input;

  if (saStatus === 'parse_error') {
    return `Cause: ${saParseError || 'FIREBASE_SERVICE_ACCOUNT_KEY is invalid JSON.'} Paste the complete raw JSON from Firebase Console -> Project Settings -> Service Accounts -> Generate new private key, then redeploy.`;
  }

  if (saProjectId && targetProjectId && saProjectId !== targetProjectId) {
    return `Cause: Service Account belongs to project "${saProjectId}", but this site targets "${targetProjectId}". Generate a Service Account key from "${targetProjectId}" and update FIREBASE_SERVICE_ACCOUNT_KEY, then redeploy.`;
  }

  if (oauthError) {
    return `Cause: Service Account OAuth2 signing failed (${oauthError}). Re-paste a fresh FIREBASE_SERVICE_ACCOUNT_KEY from "${targetProjectId}" and redeploy.`;
  }

  if (authSource === 'service_account') {
    return `Cause: Service Account "${saClientEmail || 'configured'}" was rejected by IAM on "${targetProjectId}". Grant it the "Cloud Datastore User" role in Google Cloud IAM.`;
  }

  if (saStatus === 'missing') {
    if (authSource === 'idkit_email' && idkitUid) {
      return `Cause: FIREBASE_SERVICE_ACCOUNT_KEY is not set in Cloudflare Pages env (and email/password Firebase UID "${idkitUid}" is not listed in Firestore /admins/${idkitUid}). Add FIREBASE_SERVICE_ACCOUNT_KEY in Cloudflare Pages -> Settings -> Environment Variables and redeploy.`;
    }
    return `Cause: FIREBASE_SERVICE_ACCOUNT_KEY is not set in Cloudflare Pages env (or you need to redeploy after adding it). Add FIREBASE_SERVICE_ACCOUNT_KEY from Firebase Console -> Project Settings -> Service Accounts for "${targetProjectId}", then redeploy.`;
  }

  return `Cause: Missing Firestore admin authorization on "${targetProjectId}". Set FIREBASE_SERVICE_ACCOUNT_KEY in Cloudflare Pages env and redeploy.`;
}
