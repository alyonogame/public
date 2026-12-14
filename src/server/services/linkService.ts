import { ENCRYPTED_LINKS, ENCRYPTED_TURNSTILE_SECRET } from '../../lib/secureVault.js';
import { decryptVaultValue } from '../crypto.js';
import bundledStaticData from '../../lib/staticData.json';

export interface LinkResolutionResult {
  url: string | null;
  tier: 'T0_RAM' | 'T1_VAULT' | 'T2_BACKUP' | 'T3_SEC_VAULT' | 'T4_STORE_DATA' | 'NONE';
}

const ramCache = new Map<string, string>();
let t1Loaded = false;
let t2Loaded = false;
let t3CircuitBrokenUntil = 0;
let cachedTurnstileSecretFromStore: { secret: string; expiresAt: number } | null = null;
let cachedTurnstileSiteKeyFromStore: { siteKey: string; expiresAt: number } | null = null;

function normalizeIdentifier(id: string): string {
  return String(id || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function sanitizeKey(raw: unknown): string {
  if (!raw || typeof raw !== 'string') return '';
  const cleaned = raw
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
    .trim()
    .replace(/^[A-Za-z0-9_]+\s*=\s*/, '')
    .replace(/^["'`]+|["'`]+$/g, '')
    .trim();
  const match0x = cleaned.match(/0x[1-9A-Za-z][A-Za-z0-9_-]{15,45}/);
  if (match0x) return match0x[0];
  const matchTest = cleaned.match(/[123]x00000000000000000000[A-Za-z0-9_-]+/);
  if (matchTest) return matchTest[0];
  return cleaned;
}

function isTestTurnstileKey(k: string): boolean {
  return (
    k.startsWith('1x00000000000000000000') ||
    k.startsWith('2x00000000000000000000') ||
    k.startsWith('3x00000000000000000000')
  );
}

function isRealTurnstileKeyValue(k: unknown): k is string {
  const trimmed = sanitizeKey(k);
  if (trimmed.length < 10) return false;
  if (
    trimmed.includes('<') ||
    trimmed.includes('>') ||
    trimmed.includes('REPLACE_') ||
    trimmed.includes('YOUR_') ||
    trimmed === 'PLACEHOLDER' ||
    trimmed === 'undefined' ||
    trimmed === 'null'
  ) {
    return false;
  }
  return true;
}

/**
 * Cloudflare Turnstile Site Keys start with `0x4` and are ~24 characters long (e.g. `0x4AAAAAAFxgKXeAuu3G5TRX`).
 * Secret Keys are 35 characters (`0x4...`) and Cloudflare API Tokens are 40 characters (not `0x4...`).
 * Strict format validation prevents 35-character Secret Keys or 40-character API Tokens from ever being rendered as a widget sitekey.
 */
export function isValidTurnstileSiteKey(k: unknown): k is string {
  const clean = sanitizeKey(k);
  if (!isRealTurnstileKeyValue(clean) || isTestTurnstileKey(clean)) return false;
  return /^0x4[A-Za-z0-9_-]{16,25}$/.test(clean);
}

/**
 * Cloudflare Turnstile Secret Keys start with `0x4` and are 35 characters long (e.g. `0x4AAAAAAFxgKfs1f0QEYWCXFLKX1pdDXWA`).
 */
export function isValidTurnstileSecretKey(k: unknown): k is string {
  const clean = sanitizeKey(k);
  if (!isRealTurnstileKeyValue(clean)) return false;
  if (isTestTurnstileKey(clean)) return true;
  return /^0x4[A-Za-z0-9_-]{27,42}$/.test(clean);
}

function isPrivateOrLocalHostname(host: string): boolean {
  const clean = host.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !clean ||
    clean === 'localhost' ||
    clean === '0.0.0.0' ||
    clean === '::' ||
    clean === '::1' ||
    /^(?:0+:)+0*$/.test(clean) ||
    clean.endsWith('.localhost') ||
    clean.endsWith('.local') ||
    clean.endsWith('.internal')
  ) {
    return true;
  }
  const checkIpv4 = (ipStr: string): boolean => {
    const ipv4Match = ipStr.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (!ipv4Match) return false;
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 127 || a === 10 || a === 0 || a >= 224) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  };
  if (checkIpv4(clean)) return true;

  // Block IPv6 ULA (fc00::/7), link-local (fe80::/10), and IPv4-mapped IPv6 (::ffff:...)
  if (clean.includes(':')) {
    if (/^f[cd][0-9a-f]{2}:/i.test(clean) || /^fe[89ab][0-9a-f]:/i.test(clean)) {
      return true;
    }
    const mappedDotted = clean.match(/^::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/i);
    if (mappedDotted) {
      return checkIpv4(mappedDotted[1]);
    }
    const mappedHex = clean.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
    if (mappedHex) {
      const hi = parseInt(mappedHex[1], 16);
      const lo = parseInt(mappedHex[2], 16);
      const a = (hi >> 8) & 0xff;
      const b = hi & 0xff;
      const c = (lo >> 8) & 0xff;
      const d = lo & 0xff;
      return checkIpv4(`${a}.${b}.${c}.${d}`);
    }
  }
  return false;
}

/**
 * Validates that a resolved URL is a safe external http(s) destination and never
 * points to private/loopback hosts, embedded credentials, the configured public domain,
 * /moreinfo, or /gateway (loop guard per §5.8).
 */
export function isValidDestinationUrl(
  rawUrl: unknown,
  env?: Record<string, string | undefined>
): rawUrl is string {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    if (parsed.username || parsed.password) {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (isPrivateOrLocalHostname(host)) {
      return false;
    }

    const procEnv =
      typeof process !== 'undefined' && process.env
        ? (process.env as Record<string, string | undefined>)
        : {};
    const domainCandidates = [
      env?.PUBLIC_DOMAIN,
      env?.VITE_PUBLIC_DOMAIN,
      procEnv.PUBLIC_DOMAIN,
      procEnv.VITE_PUBLIC_DOMAIN,
    ];
    const allowedRaw = String(env?.ALLOWED_HOSTNAMES || procEnv.ALLOWED_HOSTNAMES || '').trim();
    if (allowedRaw) {
      for (const h of allowedRaw.split(',')) {
        domainCandidates.push(h);
      }
    }

    for (const rawDom of domainCandidates) {
      const dom = String(rawDom || '').trim();
      if (!dom) continue;
      try {
        const cfgHost = new URL(dom.startsWith('http') ? dom : `https://${dom}`)
          .hostname.toLowerCase()
          .replace(/^www\./, '');
        if (cfgHost && (host === cfgHost || host === `www.${cfgHost}` || host.endsWith(`.${cfgHost}`))) {
          return false;
        }
      } catch {
        // ignore invalid domain config
      }
    }

    const pathname = parsed.pathname.toLowerCase();
    if (pathname.startsWith('/moreinfo') || pathname.startsWith('/gateway')) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function setRamVaultLink(
  key: string,
  url: string,
  env?: Record<string, string | undefined>
): void {
  if (!key || !isValidDestinationUrl(url, env)) return;
  const cleanUrl = url.trim();
  ramCache.set(String(key).trim(), cleanUrl);
  ramCache.set(String(key).trim().toLowerCase(), cleanUrl);
  const norm = normalizeIdentifier(key);
  if (norm) ramCache.set(norm, cleanUrl);
}

export function clearRamVaultLink(key: string): void {
  if (!key) return;
  const trimmed = String(key).trim();
  ramCache.delete(trimmed);
  ramCache.delete(trimmed.toLowerCase());
  const norm = normalizeIdentifier(trimmed);
  if (norm) ramCache.delete(norm);
}

export function clearAllRamVaultLinks(): void {
  ramCache.clear();
  t1Loaded = false;
  t2Loaded = false;
}

export function primeRamVaultMap(
  linksMap: Record<string, string>,
  env?: Record<string, string | undefined>
): void {
  if (!linksMap || typeof linksMap !== 'object') return;
  for (const [k, v] of Object.entries(linksMap)) {
    if (isValidDestinationUrl(v, env)) {
      setRamVaultLink(k, v, env);
    }
  }
}

function lookupInMap(
  map: Map<string, string>,
  identifier: string,
  env?: Record<string, string | undefined>
): string | null {
  const exact = map.get(identifier) || map.get(identifier.toLowerCase());
  if (exact && isValidDestinationUrl(exact, env)) return exact;
  const norm = normalizeIdentifier(identifier);
  if (norm) {
    const byNorm = map.get(norm);
    if (byNorm && isValidDestinationUrl(byNorm, env)) return byNorm;
  }
  return null;
}

function lookupInRecord(
  record: Record<string, unknown>,
  identifier: string,
  env?: Record<string, string | undefined>
): string | null {
  if (!record || typeof record !== 'object') return null;
  const direct = record[identifier] ?? record[identifier.toLowerCase()];
  if (isValidDestinationUrl(direct, env)) return direct.trim();

  const targetNorm = normalizeIdentifier(identifier);
  if (!targetNorm) return null;

  for (const [k, v] of Object.entries(record)) {
    if (normalizeIdentifier(k) === targetNorm && isValidDestinationUrl(v, env)) {
      return v.trim();
    }
  }
  return null;
}

async function decodeLinkField(
  rawVal: unknown,
  env?: Record<string, string | undefined>
): Promise<string | null> {
  if (!rawVal || typeof rawVal !== 'string') return null;
  const trimmed = rawVal.trim();
  if (!trimmed) return null;
  if (isValidDestinationUrl(trimmed, env)) return trimmed;

  const decrypted = await decryptVaultValue(trimmed, env);
  if (decrypted && isValidDestinationUrl(decrypted, env)) {
    return decrypted.trim();
  }
  return null;
}

async function normalizeVaultPayloadToMap(
  parsed: unknown,
  env?: Record<string, string | undefined>
): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  if (!parsed || typeof parsed !== 'object') return out;

  if (Array.isArray(parsed)) {
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const idStr = String(obj.id ?? '').trim();
      const slugStr = String(obj.slug ?? '').trim();
      const serialStr = String(obj.serial_number ?? '').trim();
      const nameStr = String(obj.name ?? '').trim();
      const candidates = [
        obj.more_information_url,
        obj.download_url,
        obj.link,
        obj.encrypted_link,
        obj.url,
      ];
      for (const c of candidates) {
        const resolved = await decodeLinkField(c, env);
        if (resolved) {
          if (idStr) out[idStr] = resolved;
          if (slugStr) out[slugStr] = resolved;
          if (serialStr) out[serialStr] = resolved;
          if (nameStr) out[nameStr] = resolved;
          break;
        }
      }
    }
    return out;
  }

  for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
    const resolved = await decodeLinkField(v, env);
    if (resolved) {
      out[k] = resolved;
    }
  }
  return out;
}

async function loadT1Vault(
  env?: Record<string, string | undefined>
): Promise<Record<string, string>> {
  const vaultCipher: string = String(ENCRYPTED_LINKS || '').trim();
  if (!vaultCipher) {
    return {};
  }
  const plain = await decryptVaultValue(vaultCipher, env);
  if (!plain) return {};
  try {
    const parsed = JSON.parse(plain);
    const mapObj = await normalizeVaultPayloadToMap(parsed, env);
    if (!t1Loaded && Object.keys(mapObj).length > 0) {
      t1Loaded = true;
      primeRamVaultMap(mapObj, env);
    }
    return mapObj;
  } catch {
    // Ignore malformed JSON
  }
  return {};
}

interface NodeFsModules {
  fs: typeof import('node:fs');
  path: typeof import('node:path');
}

let nodeFsPromise: Promise<NodeFsModules | null> | null = null;
const nodeDiskCache = new Map<string, { mtimeMs: number; map: Record<string, string> }>();

function isNodeRuntime(): boolean {
  return typeof process !== 'undefined' && Boolean(process.versions?.node);
}

async function getNodeFsModules(): Promise<NodeFsModules | null> {
  if (!isNodeRuntime()) return null;
  if (!nodeFsPromise) {
    nodeFsPromise = (async () => {
      try {
        const proc = process as NodeJS.Process & {
          getBuiltinModule?: (id: string) => unknown;
        };
        const fsSpec = ['node', 'fs'].join(':');
        const pathSpec = ['node', 'path'].join(':');
        if (typeof proc.getBuiltinModule === 'function') {
          const fsBuiltin = proc.getBuiltinModule(fsSpec) as typeof import('node:fs') | undefined;
          const pathBuiltin = proc.getBuiltinModule(pathSpec) as typeof import('node:path') | undefined;
          if (fsBuiltin && pathBuiltin) {
            return { fs: fsBuiltin, path: pathBuiltin };
          }
        }
        const [fsMod, pathMod] = (await Promise.all([
          import(/* @vite-ignore */ fsSpec),
          import(/* @vite-ignore */ pathSpec),
        ])) as [typeof import('node:fs'), typeof import('node:path')];
        return { fs: fsMod, path: pathMod };
      } catch {
        return null;
      }
    })();
  }
  return nodeFsPromise;
}

export function invalidateNodeDiskVaultCache(): void {
  nodeDiskCache.clear();
}

async function readNodeCachedMap(
  filePath: string,
  parser: (raw: string) => Promise<Record<string, string>>
): Promise<Record<string, string>> {
  const mods = await getNodeFsModules();
  if (!mods) return {};
  try {
    if (!mods.fs.existsSync(filePath)) {
      nodeDiskCache.delete(filePath);
      return {};
    }
    const stat = mods.fs.statSync(filePath);
    const cached = nodeDiskCache.get(filePath);
    if (cached && cached.mtimeMs === stat.mtimeMs) {
      return cached.map;
    }
    const raw = mods.fs.readFileSync(filePath, 'utf8');
    const parsedMap = await parser(raw);
    nodeDiskCache.set(filePath, { mtimeMs: stat.mtimeMs, map: parsedMap });
    return parsedMap;
  } catch {
    return {};
  }
}

async function resolveFromNodeRuntimeDisk(
  identifier: string,
  env?: Record<string, string | undefined>
): Promise<string | null> {
  const mods = await getNodeFsModules();
  if (!mods) return null;
  const cwd = env?.RUNTIME_VAULT_CWD || process.cwd();
  const runtimeVaultPath = mods.path.join(cwd, '.data', 'runtimeVault.json');
  const adminStorePath = mods.path.join(cwd, '.data', 'adminStore.json');
  const diskSecureVaultPath = mods.path.join(cwd, 'src', 'lib', 'secureVault.ts');
  const diskStaticDataPath = mods.path.join(cwd, 'src', 'lib', 'staticData.json');

  // 1. Live encrypted/sealed runtime vault written by Admin Dashboard (.data/runtimeVault.json)
  const runtimeVaultMap = await readNodeCachedMap(runtimeVaultPath, async (raw) => {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.ciphertext === 'string' && parsed.ciphertext.trim()) {
      const plain = await decryptVaultValue(parsed.ciphertext.trim(), env);
      if (plain) {
        return normalizeVaultPayloadToMap(JSON.parse(plain), env);
      }
    }
    if (parsed && parsed.links && typeof parsed.links === 'object') {
      return normalizeVaultPayloadToMap(parsed.links, env);
    }
    return normalizeVaultPayloadToMap(parsed, env);
  });
  const fromRuntimeVault = lookupInRecord(runtimeVaultMap, identifier, env);
  if (fromRuntimeVault) {
    setRamVaultLink(identifier, fromRuntimeVault, env);
    return fromRuntimeVault;
  }

  // 2. Complete unstripped admin dataset persisted on disk (.data/adminStore.json)
  const adminStoreMap = await readNodeCachedMap(adminStorePath, async (raw) => {
    const parsed = JSON.parse(raw);
    const apps = Array.isArray(parsed?.apps) ? parsed.apps : [];
    const publicApps = apps.filter(
      (a: Record<string, unknown>) => a && a.sync_to_public !== false
    );
    return normalizeVaultPayloadToMap(publicApps, env);
  });
  const fromAdminStore = lookupInRecord(adminStoreMap, identifier, env);
  if (fromAdminStore) {
    setRamVaultLink(identifier, fromAdminStore, env);
    return fromAdminStore;
  }

  // 3. Disk src/lib/secureVault.ts (catches live vault seals in compiled dist/server.cjs without rebuild)
  const diskVaultMap = await readNodeCachedMap(diskSecureVaultPath, async (raw) => {
    const match = raw.match(/export\s+const\s+ENCRYPTED_LINKS\s*(?::\s*string)?\s*=\s*(['"`])([\s\S]*?)\1/);
    const cipher = match?.[2]?.trim() || '';
    if (!cipher) return {};
    const plain = await decryptVaultValue(cipher, env);
    if (!plain) return {};
    return normalizeVaultPayloadToMap(JSON.parse(plain), env);
  });
  const fromDiskVault = lookupInRecord(diskVaultMap, identifier, env);
  if (fromDiskVault) {
    setRamVaultLink(identifier, fromDiskVault, env);
    return fromDiskVault;
  }

  // 4. Disk src/lib/staticData.json (catches live static updates in compiled dist/server.cjs)
  const diskStaticMap = await readNodeCachedMap(diskStaticDataPath, async (raw) => {
    const parsed = JSON.parse(raw);
    const out: Record<string, string> = {};
    if (parsed?.encrypted_links && typeof parsed.encrypted_links === 'string') {
      const dec = await decryptVaultValue(parsed.encrypted_links, env);
      if (dec) {
        Object.assign(out, await normalizeVaultPayloadToMap(JSON.parse(dec), env));
      }
    }
    if (Array.isArray(parsed?.apps)) {
      Object.assign(out, await normalizeVaultPayloadToMap(parsed.apps, env));
    }
    return out;
  });
  const fromDiskStatic = lookupInRecord(diskStaticMap, identifier, env);
  if (fromDiskStatic) {
    setRamVaultLink(identifier, fromDiskStatic, env);
    return fromDiskStatic;
  }

  return null;
}

async function loadStaticDataSnapshot(): Promise<Record<string, any> | null> {
  if (bundledStaticData && typeof bundledStaticData === 'object') {
    return bundledStaticData as Record<string, any>;
  }
  return null;
}

async function resolveFromT2Backup(
  identifier: string,
  env?: Record<string, string | undefined>
): Promise<string | null> {
  try {
    const data = await loadStaticDataSnapshot();
    if (!data) return null;

    // 1. Check encrypted_links inside staticData.json if present
    if (data?.encrypted_links && typeof data.encrypted_links === 'string') {
      const decMapStr = await decryptVaultValue(data.encrypted_links, env);
      if (decMapStr) {
        try {
          const parsed = JSON.parse(decMapStr);
          const mapObj = await normalizeVaultPayloadToMap(parsed, env);
          primeRamVaultMap(mapObj, env);
          const found = lookupInRecord(mapObj, identifier, env);
          if (found) {
            setRamVaultLink(identifier, found, env);
            return found;
          }
        } catch {
          // Continue to apps array
        }
      }
    }

    // 2. Check apps array inside staticData.json
    const apps: Record<string, unknown>[] = Array.isArray(data?.apps) ? data.apps : [];
    const targetNorm = normalizeIdentifier(identifier);

    for (const app of apps) {
      const idStr = String(app.id ?? '');
      const slugStr = String(app.slug ?? '');
      const nameStr = String(app.name ?? '');
      const matched =
        idStr === identifier ||
        slugStr.toLowerCase() === identifier.toLowerCase() ||
        (targetNorm &&
          (normalizeIdentifier(idStr) === targetNorm ||
            normalizeIdentifier(slugStr) === targetNorm ||
            normalizeIdentifier(nameStr) === targetNorm));

      if (matched) {
        const candidates = [
          app.more_information_url,
          app.download_url,
          app.link,
          app.direct_url,
          app.apk_url,
          app.mirror_url,
          app.secure_link,
          app.download_link,
          app.raw_link,
          app.encrypted_link,
          app.encrypted_download_url,
        ];
        for (const candidate of candidates) {
          const resolved = await decodeLinkField(candidate, env);
          if (resolved) {
            setRamVaultLink(identifier, resolved, env);
            if (idStr) setRamVaultLink(idStr, resolved, env);
            if (slugStr) setRamVaultLink(slugStr, resolved, env);
            return resolved;
          }
        }
      }
    }

    if (!t2Loaded && apps.length > 0) {
      t2Loaded = true;
    }
  } catch {
    // Ignore errors
  }
  return null;
}

function getFirestoreRestConfig(env?: Record<string, string | undefined>) {
  const procEnv =
    typeof process !== 'undefined' && process.env
      ? (process.env as Record<string, string | undefined>)
      : {};
  const projectId = String(
    env?.VITE_FIREBASE_PROJECT_ID ||
      env?.FIREBASE_PROJECT_ID ||
      procEnv.VITE_FIREBASE_PROJECT_ID ||
      procEnv.FIREBASE_PROJECT_ID ||
      ''
  )
    .replace(/^["']|["']$/g, '')
    .trim();
  const apiKey = String(
    env?.VITE_FIREBASE_API_KEY ||
      env?.FIREBASE_API_KEY ||
      procEnv.VITE_FIREBASE_API_KEY ||
      procEnv.FIREBASE_API_KEY ||
      ''
  )
    .replace(/^["']|["']$/g, '')
    .trim();
  const rawDbId = String(
    env?.VITE_FIREBASE_DATABASE_ID ||
      env?.FIREBASE_DATABASE_ID ||
      procEnv.VITE_FIREBASE_DATABASE_ID ||
      procEnv.FIREBASE_DATABASE_ID ||
      '(default)'
  )
    .replace(/^["']|["']$/g, '')
    .trim();
  const dbId =
    !rawDbId ||
    rawDbId.toLowerCase() === 'default' ||
    rawDbId.toLowerCase() === '(default)' ||
    rawDbId === 'undefined' ||
    rawDbId === 'null' ||
    rawDbId === projectId
      ? '(default)'
      : rawDbId;

  if (!projectId) return null;
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents/store_data`;
  const keyParam = apiKey ? `?key=${encodeURIComponent(apiKey)}` : '';
  return { baseUrl, keyParam };
}

function fromFirestoreRestVal(v: any): any {
  if (!v || typeof v !== 'object') return null;
  if ('stringValue' in v) return v.stringValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('booleanValue' in v) return Boolean(v.booleanValue);
  if ('nullValue' in v) return null;
  if ('arrayValue' in v) return (v.arrayValue?.values || []).map(fromFirestoreRestVal);
  if ('mapValue' in v) {
    const out: Record<string, any> = {};
    const fields = v.mapValue?.fields || {};
    for (const [k, fv] of Object.entries(fields)) out[k] = fromFirestoreRestVal(fv);
    return out;
  }
  return null;
}

/**
 * Optional opt-in T3 fallback for hybrid Admin/single-server deployments where an app was added
 * via Admin to Firestore before a full GitHub vault sync. Disabled by default on public deployments
 * (`ALLOW_T3_FIRESTORE_FALLBACK !== 'true'`) so stray Firebase env vars never trigger Database A reads.
 */
async function resolveFromT3FirestoreRest(
  identifier: string,
  env?: Record<string, string | undefined>
): Promise<string | null> {
  const procEnv =
    typeof process !== 'undefined' && process.env
      ? (process.env as Record<string, string | undefined>)
      : {};
  const allowT3 = String(
    env?.ALLOW_T3_FIRESTORE_FALLBACK ?? procEnv.ALLOW_T3_FIRESTORE_FALLBACK ?? 'false'
  )
    .trim()
    .toLowerCase();
  if (allowT3 !== 'true' && allowT3 !== '1') {
    return null;
  }
  if (Date.now() < t3CircuitBrokenUntil) return null;
  const cfg = getFirestoreRestConfig(env);
  if (!cfg) return null;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    try {
      const [secRes, chunk0Res, chunk1Res, chunk2Res] = await Promise.all([
        fetch(`${cfg.baseUrl}/secure_links${cfg.keyParam}`, { signal: controller.signal }).catch(() => null),
        fetch(`${cfg.baseUrl}/apps_chunk_0${cfg.keyParam}`, { signal: controller.signal }).catch(() => null),
        fetch(`${cfg.baseUrl}/apps_chunk_1${cfg.keyParam}`, { signal: controller.signal }).catch(() => null),
        fetch(`${cfg.baseUrl}/apps_chunk_2${cfg.keyParam}`, { signal: controller.signal }).catch(() => null),
      ]);

      // 1. Parse store_data/secure_links if present
      if (secRes && secRes.ok) {
        const secJson = await secRes.json().catch(() => null);
        if (secJson?.fields) {
          const secData = fromFirestoreRestVal({ mapValue: { fields: secJson.fields } }) || {};
          const items = Array.isArray(secData.items) ? secData.items : [];
          const mapObj = await normalizeVaultPayloadToMap(items.length > 0 ? items : secData.links || secData, env);
          primeRamVaultMap(mapObj, env);
        }
      }

      // 2. Parse store_data/apps_chunk_0..2 and cross-index id <-> slug <-> serial_number <-> name
      const allApps: Record<string, unknown>[] = [];
      for (const cRes of [chunk0Res, chunk1Res, chunk2Res]) {
        if (cRes && cRes.ok) {
          const cJson = await cRes.json().catch(() => null);
          if (cJson?.fields) {
            const cData = fromFirestoreRestVal({ mapValue: { fields: cJson.fields } }) || {};
            const apps = Array.isArray(cData.items) ? cData.items : [];
            for (const a of apps) {
              if (a && typeof a === 'object') allApps.push(a as Record<string, unknown>);
            }
            const mapObj = await normalizeVaultPayloadToMap(apps, env);
            primeRamVaultMap(mapObj, env);
          }
        }
      }

      // 3. Cross-bind any link already in ramCache by app.id to app.slug / serial_number / name (and vice versa)
      for (const app of allApps) {
        const idStr = String(app.id ?? '').trim();
        const slugStr = String(app.slug ?? '').trim();
        const serialStr = String(app.serial_number ?? '').trim();
        const nameStr = String(app.name ?? '').trim();
        const existingUrl =
          (idStr && lookupInMap(ramCache, idStr, env)) ||
          (slugStr && lookupInMap(ramCache, slugStr, env)) ||
          (serialStr && lookupInMap(ramCache, serialStr, env)) ||
          (nameStr && lookupInMap(ramCache, nameStr, env));
        if (existingUrl) {
          if (idStr) setRamVaultLink(idStr, existingUrl, env);
          if (slugStr) setRamVaultLink(slugStr, existingUrl, env);
          if (serialStr) setRamVaultLink(serialStr, existingUrl, env);
          if (nameStr) setRamVaultLink(nameStr, existingUrl, env);
        }
      }

      const resolved = lookupInMap(ramCache, identifier, env);
      if (resolved) return resolved;

      // If Firestore returned 403/429 on chunk0, engage 60s circuit breaker
      if (chunk0Res && (chunk0Res.status === 403 || chunk0Res.status === 429 || chunk0Res.status >= 500)) {
        t3CircuitBrokenUntil = Date.now() + 60_000;
      }
    } finally {
      clearTimeout(timer);
    }
  } catch {
    t3CircuitBrokenUntil = Date.now() + 60_000;
  }
  return null;
}

function collectAllTurnstileEnvValues(
  env?: Record<string, string | undefined>
): unknown[] {
  const procEnv =
    typeof process !== 'undefined' && process.env
      ? (process.env as Record<string, string | undefined>)
      : {};
  const explicit: unknown[] = [
    env?.VITE_TURNSTILE_SITE_KEY,
    env?.TURNSTILE_SITE_KEY,
    env?.CF_TURNSTILE_SITE_KEY,
    env?.CLOUDFLARE_TURNSTILE_SITE_KEY,
    env?.PUBLIC_TURNSTILE_SITE_KEY,
    env?.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    env?.VITE_TURNSTILE_KEY,
    env?.TURNSTILE_KEY,
    env?.CLOUDFLARE_TURNSTILE_KEY,
    env?.TURNSTILE_SECRET_KEY,
    env?.VITE_TURNSTILE_SECRET_KEY,
    env?.CF_TURNSTILE_SECRET_KEY,
    env?.CLOUDFLARE_TURNSTILE_SECRET_KEY,
    env?.TURNSTILE_SECRET,
    env?.VITE_TURNSTILE_SECRET,
    env?.CF_TURNSTILE_SECRET,
    env?.CLOUDFLARE_TURNSTILE_SECRET,
    env?.TURNSTILE_TOKEN,
    env?.VITE_TURNSTILE_TOKEN,
    env?.CF_TURNSTILE_TOKEN,
    env?.CLOUDFLARE_TURNSTILE_TOKEN,
    procEnv.VITE_TURNSTILE_SITE_KEY,
    procEnv.TURNSTILE_SITE_KEY,
    procEnv.CF_TURNSTILE_SITE_KEY,
    procEnv.CLOUDFLARE_TURNSTILE_SITE_KEY,
    procEnv.PUBLIC_TURNSTILE_SITE_KEY,
    procEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    procEnv.VITE_TURNSTILE_KEY,
    procEnv.TURNSTILE_KEY,
    procEnv.CLOUDFLARE_TURNSTILE_KEY,
    procEnv.TURNSTILE_SECRET_KEY,
    procEnv.VITE_TURNSTILE_SECRET_KEY,
    procEnv.CF_TURNSTILE_SECRET_KEY,
    procEnv.CLOUDFLARE_TURNSTILE_SECRET_KEY,
    procEnv.TURNSTILE_SECRET,
    procEnv.VITE_TURNSTILE_SECRET,
    procEnv.CF_TURNSTILE_SECRET,
    procEnv.CLOUDFLARE_TURNSTILE_SECRET,
    procEnv.TURNSTILE_TOKEN,
    procEnv.VITE_TURNSTILE_TOKEN,
    procEnv.CF_TURNSTILE_TOKEN,
    procEnv.CLOUDFLARE_TURNSTILE_TOKEN,
  ];
  if (env && typeof env === 'object') {
    for (const v of Object.values(env)) {
      if (typeof v === 'string' && sanitizeKey(v).startsWith('0x4')) {
        explicit.push(v);
      }
    }
  }
  if (procEnv && typeof procEnv === 'object') {
    for (const v of Object.values(procEnv)) {
      if (typeof v === 'string' && sanitizeKey(v).startsWith('0x4')) {
        explicit.push(v);
      }
    }
  }
  return explicit;
}

/**
 * Resolves the primary public Turnstile site key strictly from environment variables (ignoring Firestore and staticData.json).
 * Guarantees that deleted/stale keys in shared Firestore or staticData.json never leak into a deployment.
 */
export function getEnvOnlyTurnstileSiteKey(
  env?: Record<string, string | undefined>
): string {
  for (const c of collectAllTurnstileEnvValues(env)) {
    const clean = sanitizeKey(c);
    if (isValidTurnstileSiteKey(clean)) {
      return clean;
    }
  }
  return '';
}

/**
 * Resolves all candidate public Turnstile site keys strictly from deployment Environment Variables.
 * Never reads Firestore `store_data/settings` or `staticData.json` so deleted/other-domain keys cannot contaminate the widget.
 */
export function getCandidateTurnstileSiteKeys(
  env?: Record<string, string | undefined>
): string[] {
  const realKeys: string[] = [];
  for (const c of collectAllTurnstileEnvValues(env)) {
    const clean = sanitizeKey(c);
    if (isValidTurnstileSiteKey(clean) && !realKeys.includes(clean)) {
      realKeys.push(clean);
    }
  }
  return realKeys;
}

/**
 * Async variant that resolves Turnstile site keys strictly from deployment Environment Variables.
 */
export async function getCandidateTurnstileSiteKeysAsync(
  env?: Record<string, string | undefined>
): Promise<string[]> {
  return getCandidateTurnstileSiteKeys(env);
}

/**
 * Resolves the primary public Turnstile site key strictly from runtime environment variables.
 */
export function getPublicTurnstileSiteKey(
  env?: Record<string, string | undefined>
): string {
  const keys = getCandidateTurnstileSiteKeys(env);
  return keys[0] || '';
}

/**
 * Resolves all candidate Cloudflare Turnstile secret keys strictly from Environment Variables
 * (with sealed ENCRYPTED_TURNSTILE_SECRET as fallback only if no environment variable secret is configured).
 */
export async function getCandidateTurnstileSecrets(
  env?: Record<string, string | undefined>
): Promise<string[]> {
  const realSecrets: string[] = [];
  const testSecrets: string[] = [];

  const addSecret = (s: unknown) => {
    const clean = sanitizeKey(s);
    if (!isValidTurnstileSecretKey(clean)) return;
    if (isTestTurnstileKey(clean)) {
      if (!testSecrets.includes(clean)) testSecrets.push(clean);
    } else {
      if (!realSecrets.includes(clean)) realSecrets.push(clean);
    }
  };

  // 1. Strictly check runtime environment variables FIRST
  for (const c of collectAllTurnstileEnvValues(env)) {
    addSecret(c);
  }

  // If environment variables provided a real secret key, return immediately so stale vault/Firestore secrets are never used
  if (realSecrets.length > 0) {
    return [...realSecrets, ...testSecrets];
  }

  // 2. Fallback to sealed ENCRYPTED_TURNSTILE_SECRET only when env var is not set
  try {
    if (ENCRYPTED_TURNSTILE_SECRET && typeof ENCRYPTED_TURNSTILE_SECRET === 'string') {
      const decSecret = await decryptVaultValue(ENCRYPTED_TURNSTILE_SECRET, env);
      const cleanDec = sanitizeKey(decSecret);
      if (cleanDec && isValidTurnstileSecretKey(cleanDec) && !isTestTurnstileKey(cleanDec)) {
        addSecret(cleanDec);
      }
    }
  } catch {
    // Ignore decryption error
  }

  return [...realSecrets, ...testSecrets];
}

/**
 * Resolves an app identifier (ID or slug) across:
 * T0 (RAM Cache) -> T1 (ENCRYPTED_LINKS in src/lib/secureVault.ts) -> T2 (staticData.json) -> T3 (Edge REST cache-on-miss).
 */
export async function resolveDestinationUrl(
  appId: string,
  env?: Record<string, string | undefined>
): Promise<LinkResolutionResult> {
  const cleanId = String(appId || '').trim();
  if (!cleanId) return { url: null, tier: 'NONE' };

  // T0: RAM Cache
  const t0 = lookupInMap(ramCache, cleanId, env);
  if (t0) {
    return { url: t0, tier: 'T0_RAM' };
  }

  // T0.5 (Node runtime only): Live persisted runtime vault & adminStore on disk (survives restarts without rebuild)
  const tDisk = await resolveFromNodeRuntimeDisk(cleanId, env);
  if (tDisk) {
    return { url: tDisk, tier: 'T1_VAULT' };
  }

  // T1: ENCRYPTED_LINKS from bundled src/lib/secureVault.ts
  const t1Map = await loadT1Vault(env);
  const t1 = lookupInRecord(t1Map, cleanId, env);
  if (t1) {
    setRamVaultLink(cleanId, t1, env);
    return { url: t1, tier: 'T1_VAULT' };
  }

  // T2: src/lib/staticData.json (Node disk or Edge bundle)
  const t2 = await resolveFromT2Backup(cleanId, env);
  if (t2) {
    return { url: t2, tier: 'T2_BACKUP' };
  }

  // T3: Last-resort Edge REST lookup (strictly opt-in via ALLOW_T3_FIRESTORE_FALLBACK=true)
  const t3 = await resolveFromT3FirestoreRest(cleanId, env);
  if (t3) {
    return { url: t3, tier: 'T4_STORE_DATA' };
  }

  return { url: null, tier: 'NONE' };
}
