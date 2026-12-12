import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { parseServiceAccountFromEnv } from '../../lib/serviceAccountParser';

export interface CloudinaryCredentials {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  folder: string;
  uploadPreset: string;
  source: 'admin_settings' | 'env' | 'merged' | 'none';
}

export type CloudinaryUploadParams =
  | {
      mode: 'signed';
      cloudName: string;
      apiKey: string;
      timestamp: number;
      signature: string;
      folder: string;
    }
  | {
      mode: 'unsigned';
      cloudName: string;
      uploadPreset: string;
      folder: string;
    };

export function cleanCredentialValue(raw: unknown): string {
  if (raw === undefined || raw === null) return '';
  let s = String(raw)
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
    .trim();
  // Strip wrapping quotes copied from .env files or secret managers
  s = s.replace(/^["'`]+|["'`]+$/g, '').trim();
  if (!s || s === 'undefined' || s === 'null' || s.startsWith('YOUR_') || s.includes('replace_with_')) {
    return '';
  }
  return s;
}

export function parseCloudinaryUrl(rawUrl: unknown): { cloudName: string; apiKey: string; apiSecret: string } {
  const cleaned = cleanCredentialValue(rawUrl);
  if (!cleaned) return { cloudName: '', apiKey: '', apiSecret: '' };
  try {
    const normalized = cleaned.startsWith('cloudinary://') ? cleaned : '';
    if (!normalized) return { cloudName: '', apiKey: '', apiSecret: '' };
    const withoutScheme = normalized.slice('cloudinary://'.length);
    const atIdx = withoutScheme.lastIndexOf('@');
    if (atIdx <= 0) return { cloudName: '', apiKey: '', apiSecret: '' };
    const credsPart = withoutScheme.slice(0, atIdx);
    const cloudPart = withoutScheme.slice(atIdx + 1).split(/[/?#]/)[0].trim();
    const colonIdx = credsPart.indexOf(':');
    if (colonIdx <= 0) return { cloudName: '', apiKey: '', apiSecret: '' };
    const apiKey = decodeURIComponent(credsPart.slice(0, colonIdx).trim());
    const apiSecret = decodeURIComponent(credsPart.slice(colonIdx + 1).trim());
    return {
      cloudName: cleanCredentialValue(cloudPart),
      apiKey: cleanCredentialValue(apiKey),
      apiSecret: cleanCredentialValue(apiSecret),
    };
  } catch {
    return { cloudName: '', apiKey: '', apiSecret: '' };
  }
}

export function extractCloudinaryEnvCredentials(
  env: Record<string, string | undefined> = process.env
): Omit<CloudinaryCredentials, 'source'> {
  const fromUrl = parseCloudinaryUrl(env.CLOUDINARY_URL);

  const cloudName =
    cleanCredentialValue(env.CLOUDINARY_CLOUD_NAME) ||
    cleanCredentialValue(env.VITE_CLOUDINARY_CLOUD_NAME) ||
    fromUrl.cloudName;

  const apiKey =
    cleanCredentialValue(env.CLOUDINARY_API_KEY) ||
    cleanCredentialValue(env.VITE_CLOUDINARY_API_KEY) ||
    fromUrl.apiKey;

  const apiSecret =
    cleanCredentialValue(env.CLOUDINARY_API_SECRET) ||
    cleanCredentialValue(env.VITE_CLOUDINARY_API_SECRET) ||
    fromUrl.apiSecret;

  const folder =
    cleanCredentialValue(env.CLOUDINARY_UPLOAD_FOLDER) ||
    cleanCredentialValue(env.CLOUDINARY_FOLDER) ||
    cleanCredentialValue(env.VITE_CLOUDINARY_UPLOAD_FOLDER) ||
    'uploads';

  const uploadPreset =
    cleanCredentialValue(env.CLOUDINARY_UPLOAD_PRESET) ||
    cleanCredentialValue(env.VITE_CLOUDINARY_UPLOAD_PRESET);

  return { cloudName, apiKey, apiSecret, folder, uploadPreset };
}

export function extractCloudinarySettingsCredentials(
  settings: Record<string, any> | null | undefined
): Omit<CloudinaryCredentials, 'source'> {
  const s = settings && typeof settings === 'object' ? settings : {};
  return {
    cloudName: cleanCredentialValue(s.cloudinary_cloud_name),
    apiKey: cleanCredentialValue(s.cloudinary_api_key),
    apiSecret: cleanCredentialValue(s.cloudinary_api_secret),
    folder: cleanCredentialValue(s.cloudinary_upload_folder || s.cloudinary_folder) || 'uploads',
    uploadPreset: cleanCredentialValue(s.cloudinary_upload_preset),
  };
}

function hasUsableAuth(c: Omit<CloudinaryCredentials, 'source'>): boolean {
  return Boolean(c.cloudName && ((c.apiKey && c.apiSecret) || c.uploadPreset));
}

export function resolveCloudinaryCredentialsFromSources(
  envCreds: Omit<CloudinaryCredentials, 'source'>,
  settingsCreds: Omit<CloudinaryCredentials, 'source'>,
  overrideCreds?: Partial<Omit<CloudinaryCredentials, 'source'>> | null
): CloudinaryCredentials {
  if (overrideCreds) {
    const cleanOverride = {
      cloudName: cleanCredentialValue(overrideCreds.cloudName),
      apiKey: cleanCredentialValue(overrideCreds.apiKey),
      apiSecret: cleanCredentialValue(overrideCreds.apiSecret),
      folder: cleanCredentialValue(overrideCreds.folder) || settingsCreds.folder || envCreds.folder || 'uploads',
      uploadPreset: cleanCredentialValue(overrideCreds.uploadPreset),
    };
    if (hasUsableAuth(cleanOverride)) {
      return { ...cleanOverride, source: 'admin_settings' };
    }
  }

  // Prefer complete Admin/Firebase settings when configured (allows Admin Panel to override env cleanly)
  if (hasUsableAuth(settingsCreds)) {
    return {
      ...settingsCreds,
      folder: settingsCreds.folder || envCreds.folder || 'uploads',
      source: 'admin_settings',
    };
  }

  // Otherwise use Environment Variables if complete
  if (hasUsableAuth(envCreds)) {
    return {
      ...envCreds,
      folder: envCreds.folder || 'uploads',
      source: 'env',
    };
  }

  // Finally merge partial values (e.g. cloudName in Admin Settings + preset/key in env)
  const merged: CloudinaryCredentials = {
    cloudName: settingsCreds.cloudName || envCreds.cloudName,
    apiKey: settingsCreds.apiKey || envCreds.apiKey,
    apiSecret: settingsCreds.apiSecret || envCreds.apiSecret,
    folder: settingsCreds.folder || envCreds.folder || 'uploads',
    uploadPreset: settingsCreds.uploadPreset || envCreds.uploadPreset,
    source:
      settingsCreds.cloudName || settingsCreds.apiKey || settingsCreds.apiSecret || settingsCreds.uploadPreset
        ? 'merged'
        : 'none',
  };

  if (!hasUsableAuth(merged)) {
    return { ...merged, source: 'none' };
  }
  return merged;
}

export function buildCloudinaryUploadParams(
  creds: Pick<CloudinaryCredentials, 'cloudName' | 'apiKey' | 'apiSecret' | 'folder' | 'uploadPreset'>,
  timestampSec: number = Math.round(Date.now() / 1000)
): CloudinaryUploadParams | null {
  const cloudName = cleanCredentialValue(creds.cloudName);
  const apiKey = cleanCredentialValue(creds.apiKey);
  const apiSecret = cleanCredentialValue(creds.apiSecret);
  const folder = cleanCredentialValue(creds.folder);
  const uploadPreset = cleanCredentialValue(creds.uploadPreset);

  if (!cloudName) return null;

  if (apiKey && apiSecret) {
    const paramsToSign: Record<string, string> = {
      timestamp: String(timestampSec),
    };
    if (folder) {
      paramsToSign.folder = folder;
    }
    const sortedQuery = Object.keys(paramsToSign)
      .sort()
      .map((k) => `${k}=${paramsToSign[k]}`)
      .join('&');
    const signature = crypto
      .createHash('sha1')
      .update(`${sortedQuery}${apiSecret}`)
      .digest('hex');

    return {
      mode: 'signed',
      cloudName,
      apiKey,
      timestamp: timestampSec,
      signature,
      folder,
    };
  }

  if (uploadPreset) {
    return {
      mode: 'unsigned',
      cloudName,
      uploadPreset,
      folder,
    };
  }

  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Server-Side Firestore Settings Cache (read-only lookup for saved Admin keys)
// ─────────────────────────────────────────────────────────────────────────────
let cachedFirestoreSettings: Record<string, any> | null = null;
let cachedFirestoreSettingsAt = 0;
const SETTINGS_CACHE_TTL_MS = 60_000;

export function clearCloudinaryConfigCache(): void {
  cachedFirestoreSettings = null;
  cachedFirestoreSettingsAt = 0;
}

function readLocalAdminStoreSettings(): Record<string, any> {
  const candidates = [
    path.join(process.cwd(), '.data', 'adminStore.json'),
    path.join(process.cwd(), 'src', 'lib', 'staticData.json'),
  ];
  for (const filePath of candidates) {
    try {
      if (fs.existsSync(filePath)) {
        const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        const s = parsed?.settings || parsed?.mockSettings;
        if (s && typeof s === 'object') {
          return s;
        }
      }
    } catch (_) {}
  }
  return {};
}

function parseFirestoreScalar(field: any): any {
  if (!field || typeof field !== 'object') return undefined;
  if ('stringValue' in field) return field.stringValue;
  if ('integerValue' in field) return Number(field.integerValue);
  if ('doubleValue' in field) return Number(field.doubleValue);
  if ('booleanValue' in field) return Boolean(field.booleanValue);
  return undefined;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

async function getMasterFirestoreAccessToken(
  projectId: string,
  apiKey: string,
  serviceAccount: { client_email: string; private_key: string } | null
): Promise<string | null> {
  if (serviceAccount) {
    try {
      const nowSec = Math.floor(Date.now() / 1000);
      const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
      const claimSet = base64UrlEncode(
        JSON.stringify({
          iss: serviceAccount.client_email,
          scope: 'https://www.googleapis.com/auth/datastore',
          aud: 'https://oauth2.googleapis.com/token',
          exp: nowSec + 3600,
          iat: nowSec,
        })
      );
      const unsignedJwt = `${header}.${claimSet}`;
      const signer = crypto.createSign('RSA-SHA256');
      signer.update(unsignedJwt);
      signer.end();
      const signature = base64UrlEncode(signer.sign(serviceAccount.private_key));
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${encodeURIComponent(`${unsignedJwt}.${signature}`)}`,
          signal: controller.signal,
        });
        if (tokenRes.ok) {
          const json: any = await tokenRes.json().catch(() => null);
          if (json?.access_token) return json.access_token;
        }
      } finally {
        clearTimeout(timer);
      }
    } catch (_) {}
  }

  const adminEmail = cleanCredentialValue(process.env.ADMIN_EMAIL || process.env.VITE_ADMIN_EMAIL);
  const adminPassword = cleanCredentialValue(process.env.ADMIN_PASSWORD || process.env.VITE_ADMIN_PASSWORD);
  if (apiKey && adminEmail && adminPassword) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(
          `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: adminEmail, password: adminPassword, returnSecureToken: true }),
            signal: controller.signal,
          }
        );
        if (res.ok) {
          const data: any = await res.json().catch(() => null);
          if (data?.idToken) return data.idToken;
        }
      } finally {
        clearTimeout(timer);
      }
    } catch (_) {}
  }
  return null;
}

export async function readMasterFirestoreSettingsDoc(forceRefresh = false): Promise<Record<string, any>> {
  if (!forceRefresh && cachedFirestoreSettings && Date.now() - cachedFirestoreSettingsAt < SETTINGS_CACHE_TTL_MS) {
    return cachedFirestoreSettings;
  }

  const { serviceAccount } = parseServiceAccountFromEnv(process.env);
  const projectId =
    cleanCredentialValue(process.env.VITE_FIREBASE_PROJECT_ID || process.env.FIREBASE_PROJECT_ID) ||
    cleanCredentialValue(serviceAccount?.project_id);
  const apiKey = cleanCredentialValue(process.env.VITE_FIREBASE_API_KEY || process.env.FIREBASE_API_KEY);
  const rawDbId = cleanCredentialValue(process.env.VITE_FIREBASE_DATABASE_ID || process.env.FIREBASE_DATABASE_ID);
  const dbId = !rawDbId || rawDbId.toLowerCase() === 'default' || rawDbId === projectId ? '(default)' : rawDbId;

  if (!projectId || (!apiKey && !serviceAccount)) {
    return {};
  }

  try {
    const authToken = await getMasterFirestoreAccessToken(projectId, apiKey, serviceAccount);
    const url = new URL(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents/store_data/settings`
    );
    if (apiKey && !serviceAccount) {
      url.searchParams.set('key', apiKey);
    }
    const headers: Record<string, string> = {};
    if (authToken) {
      headers.Authorization = `Bearer ${authToken}`;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(url.toString(), { headers, signal: controller.signal });
      if (!res.ok) {
        return {};
      }
      const docJson: any = await res.json().catch(() => null);
      const fields = docJson?.fields;
      if (!fields || typeof fields !== 'object') {
        return {};
      }
      const parsed: Record<string, any> = {};
      for (const [k, v] of Object.entries(fields)) {
        const scalar = parseFirestoreScalar(v);
        if (scalar !== undefined) {
          parsed[k] = scalar;
        }
      }
      cachedFirestoreSettings = parsed;
      cachedFirestoreSettingsAt = Date.now();
      return parsed;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return {};
  }
}

export async function resolveServerCloudinaryCredentials(
  overrideCreds?: Partial<Omit<CloudinaryCredentials, 'source'>> | null
): Promise<CloudinaryCredentials> {
  const envCreds = extractCloudinaryEnvCredentials(process.env);
  const localSettings = readLocalAdminStoreSettings();
  let settingsCreds = extractCloudinarySettingsCredentials(localSettings);

  // If local store doesn't have usable auth yet (e.g., cold container or Firebase-only save), read Firestore store_data/settings
  if (!hasUsableAuth(settingsCreds)) {
    const remoteSettings = await readMasterFirestoreSettingsDoc(false);
    if (remoteSettings && Object.keys(remoteSettings).length > 0) {
      const remoteCreds = extractCloudinarySettingsCredentials(remoteSettings);
      settingsCreds = {
        cloudName: settingsCreds.cloudName || remoteCreds.cloudName,
        apiKey: settingsCreds.apiKey || remoteCreds.apiKey,
        apiSecret: settingsCreds.apiSecret || remoteCreds.apiSecret,
        folder: settingsCreds.folder || remoteCreds.folder || 'uploads',
        uploadPreset: settingsCreds.uploadPreset || remoteCreds.uploadPreset,
      };
    }
  }

  return resolveCloudinaryCredentialsFromSources(envCreds, settingsCreds, overrideCreds);
}
