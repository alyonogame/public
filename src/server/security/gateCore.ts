import {
  TURNSTILE_ACTION,
  TOKEN_V,
  NONCE_TTL_MS,
  NONCE_BURN_TTL_S,
  DWELL_HARD_BELOW_MS,
  MIN_SERVER_DWELL_MS,
  DWELL_NV0_MIN_MS,
  TOUCH_MIN_MS,
  TOUCH_MAX_MS,
  INIT_RATE_DEVICE,
  INIT_RATE_NET,
  CLEARANCE_BURST,
  QUARANTINE_HARD_S,
  NET_FLOOD_HARD,
  NET_COOLDOWN_S,
  SOFT_STRIKES_DEVICE,
  SOFT_STRIKES_NET,
  SITEVERIFY_TIMEOUT_MS,
  REQUEST_BODY_MAX_BYTES,
  HARD_PAD_MS,
  APP_DAILY_ISSUE_CAP_DEFAULT,
  DID_COOKIE,
  DID_COOKIE_MAX_AGE_S,
  DEFAULT_ALLOWED_HOSTNAMES,
  HOSTING_ASNS,
  HOSTING_ORG_KEYWORDS,
  NEVER_BLOCK_ASNS,
  TEXT_PHYSICS_DENYLIST,
  DEFAULT_SIGNAL_MODES,
  HARD_RESPONSE_STATUS,
  HARD_RESPONSE_BODY,
  STRICT_FAMILIES,
  type BrowserFamily,
  type SignalMode,
  type TokenV12,
} from '../../lib/gateConfig.js';
import {
  resolveDestinationUrl,
  getCandidateTurnstileSecrets,
  getPublicTurnstileSiteKey,
  getCandidateTurnstileSiteKeys,
  getCandidateTurnstileSiteKeysAsync,
} from '../services/linkService.js';

export interface GateRequestContext {
  method: string;
  path: string;
  headers: Record<string, string | undefined>;
  rawBody: string;
  ip: string;
  cf?: {
    asn?: number;
    asOrganization?: string;
    httpProtocol?: string;
    tlsVersion?: string;
  };
  adapter: 'cloudflare' | 'express' | 'vercel';
  env: Record<string, string | undefined>;
}

export interface GateResponse {
  status: number;
  headers: Record<string, string>;
  body: string;
}

// ============================================================================
// Isolate / In-Memory Fast Caches & Local Dev Redis Fallback
// ============================================================================

const isolateQuarantineCache = new Map<string, number>(); // did -> expiresAtMs
let cachedSignalModes: { modes: Record<string, SignalMode>; expiresAt: number } | null = null;

interface LocalMemEntry {
  val: string;
  expiresAt: number;
}
const localMemRedis = new Map<string, LocalMemEntry>();

function cleanLocalKey(key: string): LocalMemEntry | undefined {
  const entry = localMemRedis.get(key);
  if (entry && entry.expiresAt > 0 && Date.now() > entry.expiresAt) {
    localMemRedis.delete(key);
    return undefined;
  }
  return entry;
}

function execLocalCommand(cmd: (string | number)[]): unknown {
  const op = String(cmd[0] || '').toUpperCase();
  const key = String(cmd[1] || '');
  const now = Date.now();

  if (op === 'GET') {
    const e = cleanLocalKey(key);
    return e ? e.val : null;
  }
  if (op === 'SET') {
    const val = String(cmd[2] ?? '');
    let ttlMs = 0;
    let nx = false;
    for (let i = 3; i < cmd.length; i++) {
      const token = String(cmd[i]).toUpperCase();
      if (token === 'EX' && cmd[i + 1] !== undefined) {
        ttlMs = Number(cmd[i + 1]) * 1000;
        i++;
      } else if (token === 'PX' && cmd[i + 1] !== undefined) {
        ttlMs = Number(cmd[i + 1]);
        i++;
      } else if (token === 'NX') {
        nx = true;
      }
    }
    const existing = cleanLocalKey(key);
    if (nx && existing) {
      return null;
    }
    localMemRedis.set(key, {
      val,
      expiresAt: ttlMs > 0 ? now + ttlMs : 0,
    });
    return 'OK';
  }
  if (op === 'INCR' || op === 'INCRBY') {
    const delta = op === 'INCRBY' ? Number(cmd[2] ?? 1) : 1;
    const existing = cleanLocalKey(key);
    const nextVal = (existing ? Number(existing.val) || 0 : 0) + delta;
    localMemRedis.set(key, {
      val: String(nextVal),
      expiresAt: existing ? existing.expiresAt : 0,
    });
    return nextVal;
  }
  if (op === 'EXPIRE') {
    const seconds = Number(cmd[2] ?? 0);
    const nxt = String(cmd[3] ?? '').toUpperCase();
    const existing = cleanLocalKey(key);
    if (!existing) return 0;
    if (nxt === 'NX' && existing.expiresAt > 0) return 0;
    existing.expiresAt = now + seconds * 1000;
    return 1;
  }
  if (op === 'PEXPIRE') {
    const ms = Number(cmd[2] ?? 0);
    const nxt = String(cmd[3] ?? '').toUpperCase();
    const existing = cleanLocalKey(key);
    if (!existing) return 0;
    if (nxt === 'NX' && existing.expiresAt > 0) return 0;
    existing.expiresAt = now + ms;
    return 1;
  }
  if (op === 'DEL') {
    let deleted = 0;
    for (let i = 1; i < cmd.length; i++) {
      if (localMemRedis.delete(String(cmd[i] || ''))) deleted++;
    }
    return deleted;
  }
  return null;
}

async function runRedisPipeline(
  commands: (string | number)[][],
  env: Record<string, string | undefined>
): Promise<{ ok: boolean; results: unknown[] }> {
  const url = (env.UPSTASH_REDIS_REST_URL || '').trim().replace(/^["'`]+|["'`]+$/g, '').trim();
  const token = (env.UPSTASH_REDIS_REST_TOKEN || '').trim().replace(/^["'`]+|["'`]+$/g, '').trim();

  if (!url || !token || !url.startsWith('http')) {
    const results = commands.map((c) => execLocalCommand(c));
    return { ok: true, results };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2500);
  try {
    const endpoint = url.endsWith('/') ? `${url}pipeline` : `${url}/pipeline`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(commands),
      signal: controller.signal,
    });
    if (!res.ok) {
      return { ok: false, results: [] };
    }
    const data = (await res.json()) as Array<{ result?: unknown; error?: string }>;
    if (!Array.isArray(data) || data.some((d) => d && typeof d.error === 'string')) {
      return { ok: false, results: [] };
    }
    return { ok: true, results: data.map((d) => d.result) };
  } catch {
    return { ok: false, results: [] };
  } finally {
    clearTimeout(timer);
  }
}

// ============================================================================
// Web Crypto Primitives (Zero Node-specific dependencies)
// ============================================================================

const textEncoder = new TextEncoder();

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToUtf8(input: string): string | null {
  try {
    const trimmed = input.trim();
    if (trimmed.startsWith('{')) return trimmed;
    const b64 = trimmed.replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    if (typeof atob === 'function') {
      const bin = atob(padded);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder().decode(bytes);
    }
    return Buffer.from(padded, 'base64').toString('utf-8');
  } catch {
    return null;
  }
}

export async function sha256HexServer(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', textEncoder.encode(input));
  return bytesToHex(new Uint8Array(buf));
}

async function hmacSha256Truncated16B64Url(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, textEncoder.encode(message));
  return bytesToBase64Url(new Uint8Array(sig).slice(0, 16));
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const aBytes = textEncoder.encode(a);
  const bBytes = textEncoder.encode(b);
  if (aBytes.length !== bBytes.length) return false;
  let diff = 0;
  for (let i = 0; i < aBytes.length; i++) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

function randomHex16Bytes(): string {
  const arr = new Uint8Array(16);
  crypto.getRandomValues(arr);
  return bytesToHex(arr);
}

// ============================================================================
// Standard Envelopes, Headers & Counter Helpers
// ============================================================================

function baseSecurityHeaders(setCookie?: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate, private, max-age=0',
    'CDN-Cache-Control': 'no-store, private',
    'Cloudflare-CDN-Cache-Control': 'no-store, private',
    Pragma: 'no-cache',
    Expires: '0',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet',
  };
  if (setCookie) {
    headers['Set-Cookie'] = setCookie;
  }
  return headers;
}

function hard404Response(): GateResponse {
  return {
    status: HARD_RESPONSE_STATUS,
    headers: baseSecurityHeaders(),
    body: HARD_RESPONSE_BODY,
  };
}

async function paddedHard404Response(): Promise<GateResponse> {
  const [minMs, maxMs] = HARD_PAD_MS;
  const delay = minMs + Math.floor(Math.random() * (maxMs - minMs + 1));
  await new Promise((r) => setTimeout(r, delay));
  return hard404Response();
}

function softRetryResponse(opts?: { reload?: 1; setCookie?: string }): GateResponse {
  const payload = opts?.reload === 1 ? { status: 'retry', reload: 1 } : { status: 'retry' };
  return {
    status: 200,
    headers: baseSecurityHeaders(opts?.setCookie),
    body: JSON.stringify(payload),
  };
}

function getUtcDateStamp(): string {
  const d = new Date();
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}${m}${day}`;
}

function emitGateCounter(
  env: Record<string, string | undefined>,
  gate: string,
  signal: string,
  outcome: 'pass' | 'fail',
  family: string
): void {
  // Sample pass counters 1-in-10 (increment by 10); always record fail counters (§5.7)
  if (outcome === 'pass' && Math.random() >= 0.1) return;
  const inc = outcome === 'pass' ? 10 : 1;
  const dateStr = getUtcDateStamp();
  const key = `gate:${gate}:${signal}:${outcome}:${dateStr}:${family || 'unknown'}`;
  const ttlS = 14 * 86400;
  void runRedisPipeline(
    [
      ['INCRBY', key, inc],
      ['EXPIRE', key, ttlS],
    ],
    env
  );
}

// ============================================================================
// Derived Keys & Cookie Helpers (§3.1 & §5.4)
// ============================================================================

export function computeIpKey(rawIp: string): string {
  const ip = (rawIp || '0.0.0.0').trim();
  if (ip.includes(':')) {
    const parts = ip.split(':');
    return parts.slice(0, 4).join(':') + '::/64';
  }
  return ip;
}

export async function computeNetKey(
  rawIp: string,
  ua: string,
  acceptLang: string
): Promise<string> {
  const ipKey = computeIpKey(rawIp);
  const h = await sha256HexServer(`${ipKey} ${ua} ${acceptLang}`);
  return h.slice(0, 32);
}

function cleanEnvVal(raw: unknown): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw.trim().replace(/^["'`]+|["'`]+$/g, '').trim();
}

let devEphemeralDidSecret: string | null = null;
let devEphemeralNonceSecret: string | null = null;
let warnedMissingGateSecrets = false;

function isProductionGateEnv(env: Record<string, string | undefined>): boolean {
  const mode = cleanEnvVal(env.NODE_ENV).toLowerCase();
  if (mode) return mode === 'production';
  const procMode =
    typeof process !== 'undefined' && process.env?.NODE_ENV
      ? cleanEnvVal(process.env.NODE_ENV).toLowerCase()
      : '';
  return procMode === 'production';
}

function getLazyDevEphemeralSecret(kind: 'did' | 'nonce'): string {
  if (kind === 'did') {
    if (!devEphemeralDidSecret) devEphemeralDidSecret = `${randomHex16Bytes()}${randomHex16Bytes()}`;
    return devEphemeralDidSecret;
  }
  if (!devEphemeralNonceSecret) devEphemeralNonceSecret = `${randomHex16Bytes()}${randomHex16Bytes()}`;
  return devEphemeralNonceSecret;
}

function getDidSecret(env: Record<string, string | undefined>): string {
  const s =
    cleanEnvVal(env.DID_HMAC_SECRET) ||
    cleanEnvVal(env.GATE_SIGNING_SECRET) ||
    cleanEnvVal(env.NONCE_HMAC_SECRET) ||
    cleanEnvVal(env.AES_KEY) ||
    cleanEnvVal(env.AES_SECRET);
  if (s) return s;
  if (isProductionGateEnv(env)) {
    if (!warnedMissingGateSecrets) {
      warnedMissingGateSecrets = true;
      console.error('[gateCore] Missing DID_HMAC_SECRET / NONCE_HMAC_SECRET in production. Failing closed.');
    }
    return '';
  }
  return getLazyDevEphemeralSecret('did');
}

function getNonceSecrets(env: Record<string, string | undefined>): string[] {
  const out: string[] = [];
  const add = (val: unknown) => {
    const c = cleanEnvVal(val);
    if (c && !out.includes(c)) out.push(c);
  };
  add(env.NONCE_HMAC_SECRET);
  add(env.GATE_SIGNING_SECRET);
  add(env.NONCE_HMAC_SECRET_PREVIOUS);
  add(env.DID_HMAC_SECRET);
  add(env.AES_KEY);
  if (out.length === 0) {
    if (isProductionGateEnv(env)) {
      if (!warnedMissingGateSecrets) {
        warnedMissingGateSecrets = true;
        console.error('[gateCore] Missing NONCE_HMAC_SECRET / GATE_SIGNING_SECRET in production. Failing closed.');
      }
      return [];
    }
    out.push(getLazyDevEphemeralSecret('nonce'));
  }
  return out;
}

function parseCookies(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const pair of cookieHeader.split(';')) {
    const idx = pair.indexOf('=');
    if (idx > 0) {
      const k = pair.slice(0, idx).trim();
      const v = pair.slice(idx + 1).trim();
      out[k] = v;
    }
  }
  return out;
}

export async function verifyDidCookie(
  cookieHeader: string | undefined,
  env: Record<string, string | undefined>
): Promise<string | null> {
  const secret = getDidSecret(env);
  if (!secret) return null;
  const cookies = parseCookies(cookieHeader);
  const raw = cookies[DID_COOKIE] || cookies['rd_did'];
  if (!raw) return null;
  const dotIdx = raw.indexOf('.');
  if (dotIdx !== 32) return null;
  const hex = raw.slice(0, 32);
  const sig = raw.slice(33);
  if (!/^[0-9a-f]{32}$/.test(hex) || !sig) return null;
  const expected = await hmacSha256Truncated16B64Url(secret, hex);
  if (!timingSafeEqualStr(sig, expected)) return null;
  return hex;
}

export async function mintDidCookie(
  env: Record<string, string | undefined>
): Promise<{ did: string; setCookie: string } | null> {
  const secret = getDidSecret(env);
  if (!secret) return null;
  const did = randomHex16Bytes();
  const sig = await hmacSha256Truncated16B64Url(secret, did);
  const val = `${did}.${sig}`;
  const setCookie = `${DID_COOKIE}=${val}; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=${DID_COOKIE_MAX_AGE_S}`;
  return { did, setCookie };
}

export async function issueStatelessNonce(
  appId: string,
  env: Record<string, string | undefined>,
  explicitSecret?: string
): Promise<string | null> {
  const secrets = explicitSecret ? [explicitSecret] : getNonceSecrets(env);
  const primary = secrets[0];
  if (!primary) return null;
  const nid = randomHex16Bytes();
  const issuedAtMs = String(Date.now());
  const sig = await hmacSha256Truncated16B64Url(primary, `${nid}|${issuedAtMs}|${appId}`);
  return `${nid}.${issuedAtMs}.${sig}`;
}

export async function verifyStatelessNonce(
  nonce: string,
  appId: string,
  env: Record<string, string | undefined>
): Promise<{ valid: true; nid: string; issuedAtMs: number } | { valid: false }> {
  if (!nonce || typeof nonce !== 'string') return { valid: false };
  const parts = nonce.split('.');
  if (parts.length !== 3) return { valid: false };
  const [nid, issuedStr, sig] = parts;
  if (!/^[0-9a-f]{32}$/.test(nid) || !/^\d{10,15}$/.test(issuedStr) || !sig) {
    return { valid: false };
  }
  const issuedAtMs = Number(issuedStr);
  if (!Number.isFinite(issuedAtMs) || issuedAtMs <= 0) return { valid: false };

  const secrets = getNonceSecrets(env);
  for (const secret of secrets) {
    const expected = await hmacSha256Truncated16B64Url(secret, `${nid}|${issuedStr}|${appId}`);
    if (timingSafeEqualStr(sig, expected)) {
      return { valid: true, nid, issuedAtMs };
    }
  }
  return { valid: false };
}

// ============================================================================
// Gate G1 — Edge, ASN, Transport, OS & Header Coherence (§5.7)
// ============================================================================

const UA_BLACKLIST_TOKENS = [
  'curl/',
  'wget/',
  'python',
  'urllib',
  'requests',
  'httpx',
  'aiohttp',
  'scrapy',
  'axios',
  'httpclient',
  'go-http-client',
  'okhttp',
  'guzzle',
  'node-fetch',
  'postman',
  'insomnia',
  'headlesschrome',
  'puppeteer',
  'playwright',
  'selenium',
  'phantomjs',
  'webdriver',
  'cypress',
  'crawler',
  'spider',
  'scraper',
  'ahrefsbot',
  'semrushbot',
  'dotbot',
  'mj12bot',
  'petalbot',
  'bytespider',
  'gptbot',
  'claudebot',
  'perplexitybot',
  'googlebot',
  'bingbot',
  'yandexbot',
  'baiduspider',
];

export function classifyUA(ua: string): BrowserFamily {
  const isIpadDesktopMode = /Macintosh/.test(ua) && /Mobile\//.test(ua) && /Safari\//.test(ua);
  if (/iPhone|iPad|iPod/.test(ua) || isIpadDesktopMode) {
    if (/CriOS\//.test(ua)) return 'ios-chrome';
    if (/FxiOS\//.test(ua)) return 'ios-firefox';
    if ((/Version\//.test(ua) || isIpadDesktopMode) && /Safari\//.test(ua) && !/EdgiOS\/|OPiOS\//.test(ua)) {
      return 'ios-safari';
    }
    return 'ios-inapp';
  }
  if (/; wv\)/.test(ua)) return 'android-webview';
  if (/SamsungBrowser\//.test(ua)) return 'android-samsung';
  if (/EdgA\//.test(ua)) return 'android-edge';
  if (/Firefox\//.test(ua)) return 'android-firefox';
  if (
    /Chrome\//.test(ua) &&
    !/SamsungBrowser|EdgA|OPR\/|OPT\/|UCBrowser|MiuiBrowser|HeyTapBrowser|Vivaldi|YaBrowser|; wv\)/.test(
      ua
    )
  ) {
    return 'android-chrome';
  }
  return 'android-other';
}

function getAllowedHostnames(env: Record<string, string | undefined>): Set<string> {
  const raw = env.ALLOWED_HOSTNAMES || DEFAULT_ALLOWED_HOSTNAMES.join(',');
  const set = new Set<string>(
    raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean)
  );
  const pubDomain = (env.PUBLIC_DOMAIN || env.VITE_PUBLIC_DOMAIN || '').trim();
  if (pubDomain) {
    try {
      const parsedHost = new URL(pubDomain.startsWith('http') ? pubDomain : `https://${pubDomain}`).hostname.toLowerCase();
      const bare = parsedHost.replace(/^www\./, '');
      if (bare && bare !== 'localhost' && bare !== '127.0.0.1') {
        set.add(bare);
        set.add(`www.${bare}`);
      }
    } catch {
      // ignore invalid URL
    }
  }
  return set;
}

function isIosBelow16_4(ua: string): boolean {
  const m = ua.match(/OS (\d+)_(\d+)/);
  if (!m) return false;
  const major = Number(m[1]);
  const minor = Number(m[2]);
  return major < 16 || (major === 16 && minor < 4);
}

function extractHostname(raw: string | undefined): string {
  const first = String(raw || '').split(',')[0].trim().toLowerCase();
  if (!first) return '';
  const bracketed = first.match(/^\[([^\]]+)\](?::\d+)?$/);
  if (bracketed) return bracketed[1];
  const colonCount = (first.match(/:/g) || []).length;
  if (colonCount === 1) {
    return first.slice(0, first.indexOf(':'));
  }
  return first;
}

function isLoopbackOrInternalHost(hostname: string): boolean {
  const clean = extractHostname(hostname);
  if (!clean) return true;
  if (
    clean === 'localhost' ||
    clean === '127.0.0.1' ||
    clean === '::1' ||
    clean === '0.0.0.0' ||
    clean.endsWith('.localhost') ||
    clean.endsWith('.local') ||
    clean.endsWith('.internal')
  ) {
    return true;
  }
  // Single-label internal Docker/container service hostnames (e.g. `app`, `web`, `server`)
  if (/^[a-z0-9-]+$/.test(clean)) {
    return true;
  }
  const ipv4 = clean.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const a = Number(ipv4[1]);
    const b = Number(ipv4[2]);
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 169 && b === 254) return true;
  }
  return false;
}

function isDevOrPreviewHost(hostname: string): boolean {
  const clean = extractHostname(hostname);
  return (
    clean === 'localhost' ||
    clean === '127.0.0.1' ||
    clean === '::1' ||
    clean.endsWith('.run.app')
  );
}

function hasConfiguredProductionDomain(env: Record<string, string | undefined>): boolean {
  const candidates: string[] = [];
  if (env.PUBLIC_DOMAIN) candidates.push(env.PUBLIC_DOMAIN);
  if (env.VITE_PUBLIC_DOMAIN) candidates.push(env.VITE_PUBLIC_DOMAIN);
  if (env.ALLOWED_HOSTNAMES) {
    for (const part of env.ALLOWED_HOSTNAMES.split(',')) {
      if (part.trim()) candidates.push(part);
    }
  }
  for (const raw of candidates) {
    const val = raw.trim();
    if (!val) continue;
    try {
      const host = new URL(val.startsWith('http') ? val : `https://${val}`)
        .hostname.toLowerCase()
        .replace(/^www\./, '');
      if (
        host &&
        !isDevOrPreviewHost(host) &&
        !host.endsWith('.pages.dev') &&
        !host.endsWith('.vercel.app')
      ) {
        return true;
      }
    } catch {
      // ignore invalid domain config
    }
  }
  return false;
}

function resolveRequestHostname(
  ctx: GateRequestContext,
  trustedForwardedCf: boolean
): string {
  const h = ctx.headers;
  const hostHdr = extractHostname(h['host']);
  const xfhHdr = extractHostname(h['x-forwarded-host']);

  if (trustedForwardedCf) {
    return xfhHdr || hostHdr;
  }
  if (ctx.adapter === 'cloudflare') {
    return hostHdr || xfhHdr;
  }
  // Without verified X-CF-Auth on Express/Vercel, never let spoofed X-Forwarded-Host: localhost or *.run.app
  // downgrade a real public Host header. Only promote X-Forwarded-Host when Host is missing or loopback/internal
  // (e.g. cloudflared tunnel / local reverse proxy forwarding to 127.0.0.1, [::1], 0.0.0.0, Docker service name, or RFC1918 IP).
  if (
    (!hostHdr || isLoopbackOrInternalHost(hostHdr)) &&
    xfhHdr &&
    !isDevOrPreviewHost(xfhHdr)
  ) {
    return xfhHdr;
  }
  return hostHdr || xfhHdr;
}

function isNonProdGateHost(
  ctx: GateRequestContext,
  trustedForwardedCf: boolean
): { hostname: string; isNonProdHost: boolean } {
  const hostname = resolveRequestHostname(ctx, trustedForwardedCf);
  if (!isDevOrPreviewHost(hostname)) {
    return { hostname, isNonProdHost: false };
  }
  const prodLocked =
    isProductionGateEnv(ctx.env) && hasConfiguredProductionDomain(ctx.env);
  if (!prodLocked) {
    return { hostname, isNonProdHost: true };
  }
  if (ctx.adapter !== 'express' || hostname.endsWith('.run.app')) {
    return { hostname, isNonProdHost: false };
  }
  const cleanIp = String(ctx.ip || '').trim().toLowerCase();
  const isLoopbackIp =
    cleanIp === '127.0.0.1' ||
    cleanIp === '::1' ||
    cleanIp === '::ffff:127.0.0.1';
  return { hostname, isNonProdHost: isLoopbackIp };
}

export function evaluateGateG1(
  ctx: GateRequestContext
): { pass: true; family: BrowserFamily } | { pass: false; reason: string; family: string } {
  const h = ctx.headers;
  const env = ctx.env;

  // 1. Origin Auth (X-CF-Auth on Express/Vercel adapters) — verified before trusting forwarded headers
  const expectedCfAuth = (env.X_CF_AUTH_SECRET || '').trim();
  const providedCfAuth = h['x-cf-auth'];
  const hostCandidate = extractHostname(h['host']);
  const cleanIp = String(ctx.ip || '').trim().toLowerCase();
  const isLoopbackIp =
    cleanIp === '127.0.0.1' ||
    cleanIp === '::1' ||
    cleanIp === '::ffff:127.0.0.1';
  const isLocalHostOrigin =
    (hostCandidate === 'localhost' || hostCandidate === '127.0.0.1' || hostCandidate === '::1') &&
    (!isProductionGateEnv(env) || isLoopbackIp);
  let trustedForwardedCf = false;

  if (ctx.adapter !== 'cloudflare') {
    if (expectedCfAuth) {
      if (!isLocalHostOrigin || providedCfAuth !== undefined || env.STRICT_ORIGIN_AUTH === '1') {
        if (!providedCfAuth || !timingSafeEqualStr(providedCfAuth, expectedCfAuth)) {
          return { pass: false, reason: 'origin_auth', family: 'unknown' };
        }
        trustedForwardedCf = true;
      }
    } else if (providedCfAuth !== undefined) {
      // Explicit X-CF-Auth test probe without valid secret
      return { pass: false, reason: 'origin_auth', family: 'unknown' };
    }
  } else {
    trustedForwardedCf = true;
  }

  // 2. Host Allowlist & Custom/Clone Domain Support
  const hostname = resolveRequestHostname(ctx, trustedForwardedCf);
  if (!hostname || !/^[a-z0-9.\[\]:-]+$/.test(hostname)) {
    return { pass: false, reason: 'bad_host', family: 'unknown' };
  }
  if (
    env.STRICT_HOST_CHECK === '1' &&
    (hostname.endsWith('.pages.dev') || hostname.endsWith('.vercel.app'))
  ) {
    return { pass: false, reason: 'bad_host', family: 'unknown' };
  }
  const allowedHosts = getAllowedHostnames(env);
  const isStrictHostMode = env.STRICT_HOST_CHECK === '1' && allowedHosts.size > 0;
  if (isStrictHostMode && !allowedHosts.has(hostname)) {
    return { pass: false, reason: 'bad_host', family: 'unknown' };
  }

  // 3. UA Blacklist & Floor
  const ua = (h['user-agent'] || '').trim();
  if (ua.length < 10) {
    return { pass: false, reason: 'ua_short', family: 'unknown' };
  }
  const uaLower = ua.toLowerCase();
  for (const token of UA_BLACKLIST_TOKENS) {
    if (uaLower.includes(token)) {
      return { pass: false, reason: 'ua_blacklist', family: 'unknown' };
    }
  }

  // 4. Mobile OS & Client-Hints Desktop Contradiction (strictly blocks Desktop mode, desktop computers & cloud servers)
  const isIpadDesktopMode = /Macintosh/.test(ua) && /Mobile\//.test(ua) && /Safari\//.test(ua);
  if (!/Android|iPhone|iPad|iPod/i.test(ua) && !isIpadDesktopMode) {
    return { pass: false, reason: 'non_mobile_ua', family: 'unknown' };
  }
  if (
    /Windows|CrOS|X11|Linux\s+(x86_64|i[3-6]86)/i.test(ua) ||
    (/Macintosh/.test(ua) && !isIpadDesktopMode)
  ) {
    return { pass: false, reason: 'desktop_ua_token', family: 'unknown' };
  }

  const chMobile = (h['sec-ch-ua-mobile'] || '').trim();
  const chPlatRaw = (h['sec-ch-ua-platform'] || '').trim().replace(/^"|"$/g, '');
  const chUaRaw = (h['sec-ch-ua'] || '').trim();

  if (chMobile === '?0') {
    return { pass: false, reason: 'ch_mobile_0', family: 'unknown' };
  }
  if (
    /^(Windows|Chrome OS|Chromium OS|Linux)$/i.test(chPlatRaw) ||
    (chPlatRaw.toLowerCase() === 'macos' && !isIpadDesktopMode)
  ) {
    return { pass: false, reason: 'ch_desktop_platform', family: 'unknown' };
  }

  // 5. Browser Family & iOS WebKit Client-Hints Contradiction
  const family = classifyUA(ua);
  if (family.startsWith('ios-') && (chMobile || chPlatRaw || chUaRaw)) {
    return { pass: false, reason: 'ios_ch_contradiction', family };
  }

  // 6. ASN & Hosting Organization (Strictly block Cloud Servers & Datacenters with 404; NEVER_BLOCK_ASNS protects Indian mobile carriers)
  const asn =
    ctx.cf?.asn ??
    (trustedForwardedCf && h['x-cf-asn'] ? Number(h['x-cf-asn']) : undefined);
  const asOrg = (
    ctx.cf?.asOrganization ||
    (trustedForwardedCf ? h['x-cf-as-org'] : '') ||
    ''
  ).toLowerCase();

  if (asn && Number.isFinite(asn) && !NEVER_BLOCK_ASNS.has(asn)) {
    if (HOSTING_ASNS.has(asn) || (asOrg && HOSTING_ORG_KEYWORDS.some((kw) => asOrg.includes(kw)))) {
      return { pass: false, reason: 'hosting_asn', family };
    }
  }

  // 7. Header Coherence per Family (Same-Origin Fetch Metadata & Origin Guard)
  const secFetchSite = (h['sec-fetch-site'] || '').trim().toLowerCase();
  const secFetchMode = (h['sec-fetch-mode'] || '').trim().toLowerCase();

  if (secFetchSite && !['same-origin', 'same-site', 'none'].includes(secFetchSite)) {
    return { pass: false, reason: 'sec_fetch_mismatch', family };
  }
  if (secFetchMode && !['cors', 'same-origin'].includes(secFetchMode)) {
    return { pass: false, reason: 'sec_fetch_mismatch', family };
  }

  const originHeader = (h['origin'] || '').trim();
  if (originHeader) {
    try {
      const originHost = new URL(originHeader).hostname.toLowerCase();
      const bareOrigin = originHost.replace(/^www\./, '');
      const bareReqHost = hostname.replace(/^www\./, '');
      const originMatches =
        originHost === hostname ||
        bareOrigin === bareReqHost ||
        allowedHosts.has(originHost) ||
        allowedHosts.has(bareOrigin);
      if (!originMatches) {
        return { pass: false, reason: 'origin_mismatch', family };
      }
    } catch {
      return { pass: false, reason: 'origin_mismatch', family };
    }
  }

  // 8. Transport Floor (Allow HTTP/1.1, HTTP/2, HTTP/3 for Indian cellular tower handovers)
  const httpProto =
    ctx.cf?.httpProtocol || (trustedForwardedCf ? h['x-cf-http-proto'] : undefined);
  if (httpProto && !/^(HTTP\/1\.1|HTTP\/2|HTTP\/3|h2|h3)$/i.test(httpProto.trim())) {
    return { pass: false, reason: 'http_proto_floor', family };
  }

  const tlsVer = ctx.cf?.tlsVersion || (trustedForwardedCf ? h['x-cf-tls'] : undefined);
  if (tlsVer && !/^(TLSv1\.2|TLSv1\.3)$/i.test(tlsVer.trim())) {
    return { pass: false, reason: 'tls_floor', family };
  }

  return { pass: true, family };
}

// ============================================================================
// Quarantine, Net Flood & Soft Strikes Helpers (G2 & Failure Recording)
// ============================================================================

async function recordHardFailure(
  did: string | null,
  netKey: string,
  env: Record<string, string | undefined>,
  quarantineDevice: boolean
): Promise<void> {
  const cmds: (string | number)[][] = [];
  if (quarantineDevice && did) {
    isolateQuarantineCache.set(did, Date.now() + QUARANTINE_HARD_S * 1000);
    cmds.push(['SET', `quarantine:${did}`, '1', 'EX', QUARANTINE_HARD_S, 'NX']);
  }
  if (!did) {
    // Only cookie-less requests count toward NET_FLOOD_HARD (§3.1)
    cmds.push(['INCR', `netflood:${netKey}`]);
    cmds.push(['EXPIRE', `netflood:${netKey}`, NET_FLOOD_HARD.windowS]);
  }
  if (cmds.length === 0) return;

  const pipe = await runRedisPipeline(cmds, env);
  if (!did && pipe.ok) {
    const floodCount = Number(pipe.results[pipe.results.length - 2] ?? 0);
    if (floodCount >= NET_FLOOD_HARD.limit) {
      await runRedisPipeline(
        [['SET', `netcool:${netKey}`, '1', 'EX', NET_COOLDOWN_S, 'NX']],
        env
      );
    }
  }
}

async function recordSoftStrike(
  did: string | null,
  netKey: string,
  env: Record<string, string | undefined>
): Promise<void> {
  if (did) {
    const pipe = await runRedisPipeline(
      [
        ['INCR', `softstrike:did:${did}`],
        ['EXPIRE', `softstrike:did:${did}`, SOFT_STRIKES_DEVICE.windowS],
      ],
      env
    );
    if (pipe.ok && Number(pipe.results[0] ?? 0) >= SOFT_STRIKES_DEVICE.limit) {
      await runRedisPipeline(
        [['SET', `softcool:did:${did}`, '1', 'EX', SOFT_STRIKES_DEVICE.cooldownS, 'NX']],
        env
      );
    }
  } else {
    const pipe = await runRedisPipeline(
      [
        ['INCR', `softstrike:net:${netKey}`],
        ['EXPIRE', `softstrike:net:${netKey}`, SOFT_STRIKES_NET.windowS],
      ],
      env
    );
    if (pipe.ok && Number(pipe.results[0] ?? 0) >= SOFT_STRIKES_NET.limit) {
      await runRedisPipeline(
        [['SET', `netcool:${netKey}`, '1', 'EX', SOFT_STRIKES_NET.cooldownS, 'NX']],
        env
      );
    }
  }
}

function parseSignalModesJson(raw: unknown): Record<string, SignalMode> {
  const modes = { ...DEFAULT_SIGNAL_MODES };
  if (typeof raw === 'string' && raw) {
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (v === 'enforce' || v === 'shadow') {
            modes[k] = v;
          }
        }
      }
    } catch {
      // Keep default signal modes
    }
  }
  return modes;
}

async function getSignalModes(
  env: Record<string, string | undefined>
): Promise<Record<string, SignalMode>> {
  const now = Date.now();
  if (cachedSignalModes && now < cachedSignalModes.expiresAt) {
    return cachedSignalModes.modes;
  }
  const pipe = await runRedisPipeline([['GET', 'cfg:signal_modes']], env);
  const modes = parseSignalModesJson(pipe.ok ? pipe.results[0] : null);
  cachedSignalModes = { modes, expiresAt: now + 30000 };
  return modes;
}

// ============================================================================
// Step 5.4 — POST /api/v1/app/session-init (G1 + G2 -> Nonce + Cookie)
// ============================================================================

export async function handleSessionInit(ctx: GateRequestContext): Promise<GateResponse> {
  if (ctx.method.toUpperCase() !== 'POST') {
    return hard404Response();
  }

  const ua = (ctx.headers['user-agent'] || '').trim();
  const acceptLang = (ctx.headers['accept-language'] || '').trim();
  const netKey = await computeNetKey(ctx.ip, ua, acceptLang);

  // Gate G1
  const g1 = evaluateGateG1(ctx);
  if (g1.pass === false) {
    emitGateCounter(ctx.env, 'G1', g1.reason, 'fail', g1.family);
    await recordHardFailure(null, netKey, ctx.env, false);
    return hard404Response();
  }
  const family = g1.family;
  emitGateCounter(ctx.env, 'G1', 'edge', 'pass', family);

  // Body size & appId schema check
  if (textEncoder.encode(ctx.rawBody || '').byteLength > REQUEST_BODY_MAX_BYTES) {
    await recordHardFailure(null, netKey, ctx.env, false);
    return hard404Response();
  }

  let appId = '';
  try {
    const parsed = JSON.parse(ctx.rawBody || '{}');
    appId = typeof parsed?.appId === 'string' ? parsed.appId.trim() : '';
  } catch {
    await recordHardFailure(null, netKey, ctx.env, false);
    return hard404Response();
  }

  if (!/^[a-zA-Z0-9\-_]{1,64}$/.test(appId)) {
    await recordHardFailure(null, netKey, ctx.env, false);
    return hard404Response();
  }

  // Gate G2 — Read or mint __Host-rd_did and strictly enforce per-device quarantine, soft cooldown, and init rate limits
  const existingDid = await verifyDidCookie(ctx.headers['cookie'], ctx.env);
  let did = existingDid;
  let setCookieHeader: string | undefined;

  if (existingDid) {
    const cachedUntil = isolateQuarantineCache.get(existingDid) ?? 0;
    if (cachedUntil > Date.now()) {
      emitGateCounter(ctx.env, 'G2', 'quarantine_isolate', 'fail', family);
      return paddedHard404Response();
    }
    if (cachedUntil > 0) {
      isolateQuarantineCache.delete(existingDid);
    }

    const g2Pipe = await runRedisPipeline(
      [
        ['GET', `quarantine:${existingDid}`],
        ['GET', `softcool:did:${existingDid}`],
        ['INCR', `init:did:${existingDid}`],
        ['EXPIRE', `init:did:${existingDid}`, INIT_RATE_DEVICE.windowS],
        ['INCR', `init:net:${netKey}`],
        ['EXPIRE', `init:net:${netKey}`, INIT_RATE_NET.windowS],
      ],
      ctx.env
    );
    if (!g2Pipe.ok) {
      emitGateCounter(ctx.env, 'G2', 'redis_error', 'fail', family);
      return softRetryResponse();
    } else {
      const [quarantineVal, softCoolVal, didInitCount, , netInitCount] = g2Pipe.results;
      if (quarantineVal === '1') {
        isolateQuarantineCache.set(existingDid, Date.now() + 60_000);
        emitGateCounter(ctx.env, 'G2', 'quarantine_did', 'fail', family);
        return paddedHard404Response();
      }
      if (softCoolVal === '1') {
        emitGateCounter(ctx.env, 'G2', 'softcool_did', 'fail', family);
        return softRetryResponse();
      }
      if (
        Number(didInitCount ?? 0) > INIT_RATE_DEVICE.limit ||
        Number(netInitCount ?? 0) > INIT_RATE_NET.limit
      ) {
        emitGateCounter(ctx.env, 'G2', 'init_rate', 'fail', family);
        return softRetryResponse();
      }
    }
  } else {
    const minted = await mintDidCookie(ctx.env);
    if (minted) {
      did = minted.did;
      setCookieHeader = minted.setCookie;
    }

    const g2Pipe = await runRedisPipeline(
      [
        ['GET', `netcool:${netKey}`],
        ['INCR', `init:net:${netKey}`],
        ['EXPIRE', `init:net:${netKey}`, INIT_RATE_NET.windowS],
      ],
      ctx.env
    );
    if (!g2Pipe.ok) {
      emitGateCounter(ctx.env, 'G2', 'redis_error', 'fail', family);
      return softRetryResponse({ setCookie: setCookieHeader });
    } else {
      const [netCoolVal, netInitCount] = g2Pipe.results;
      if (netCoolVal === '1') {
        emitGateCounter(ctx.env, 'G2', 'netcool', 'fail', family);
        return softRetryResponse({ setCookie: setCookieHeader });
      }
      if (Number(netInitCount ?? 0) > INIT_RATE_NET.limit) {
        emitGateCounter(ctx.env, 'G2', 'init_rate', 'fail', family);
        return softRetryResponse({ setCookie: setCookieHeader });
      }
    }
  }

  const nonce = await issueStatelessNonce(appId, ctx.env);
  if (!nonce) {
    emitGateCounter(ctx.env, 'G3', 'nonce_secret_missing', 'fail', family);
    return softRetryResponse({ setCookie: setCookieHeader });
  }

  emitGateCounter(ctx.env, 'G2', 'init', 'pass', family);
  const siteKeys = await getCandidateTurnstileSiteKeysAsync(ctx.env);
  const siteKey = siteKeys[0] || getPublicTurnstileSiteKey(ctx.env);
  return {
    status: 200,
    headers: baseSecurityHeaders(setCookieHeader),
    body: JSON.stringify(
      siteKey
        ? { nonce, siteKey, siteKeys }
        : { nonce }
    ),
  };
}

// ============================================================================
// Step 5.7 — POST /api/v1/app/session-clearance (7 Sequential Gates)
// ============================================================================

export async function handleSessionClearance(ctx: GateRequestContext): Promise<GateResponse> {
  if (ctx.method.toUpperCase() !== 'POST') {
    return hard404Response();
  }

  const ua = (ctx.headers['user-agent'] || '').trim();
  const acceptLang = (ctx.headers['accept-language'] || '').trim();
  const netKey = await computeNetKey(ctx.ip, ua, acceptLang);

  // --------------------------------------------------------------------------
  // Gate G1 — Edge, ASN, Transport, OS & Header Coherence (< 0.1 ms, HARD)
  // --------------------------------------------------------------------------
  const g1 = evaluateGateG1(ctx);
  if (g1.pass === false) {
    emitGateCounter(ctx.env, 'G1', g1.reason, 'fail', g1.family);
    await recordHardFailure(null, netKey, ctx.env, false);
    return hard404Response();
  }
  const family = g1.family;
  emitGateCounter(ctx.env, 'G1', 'edge', 'pass', family);

  // --------------------------------------------------------------------------
  // Gate G2 — Per-Device Quarantine, Soft Cooldown & Burst Protection (< 1 ms)
  // --------------------------------------------------------------------------
  const did = await verifyDidCookie(ctx.headers['cookie'], ctx.env);
  const setCookieHeader: string | undefined = undefined;

  const needSignalModesFetch = !cachedSignalModes || Date.now() >= cachedSignalModes.expiresAt;

  if (did) {
    const cachedUntil = isolateQuarantineCache.get(did) ?? 0;
    if (cachedUntil > Date.now()) {
      emitGateCounter(ctx.env, 'G2', 'quarantine_isolate', 'fail', family);
      return paddedHard404Response();
    }
    if (cachedUntil > 0) {
      isolateQuarantineCache.delete(did);
    }

    const g2Commands: (string | number)[][] = [
      ['GET', `quarantine:${did}`],
      ['GET', `softcool:did:${did}`],
      ['INCR', `burst2s:did:${did}`],
      ['PEXPIRE', `burst2s:did:${did}`, CLEARANCE_BURST.hardWindowMs],
      ['INCR', `burst10s:did:${did}`],
      ['EXPIRE', `burst10s:did:${did}`, CLEARANCE_BURST.softWindowS],
    ];
    if (needSignalModesFetch) {
      g2Commands.push(['GET', 'cfg:signal_modes']);
    }

    const g2Pipe = await runRedisPipeline(g2Commands, ctx.env);
    if (!g2Pipe.ok) {
      emitGateCounter(ctx.env, 'G2', 'redis_error', 'fail', family);
      return softRetryResponse();
    } else {
      const [quarantineVal, softCoolVal, burst2s, , burst10s] = g2Pipe.results;
      if (needSignalModesFetch) {
        cachedSignalModes = {
          modes: parseSignalModesJson(g2Pipe.results[6]),
          expiresAt: Date.now() + 30000,
        };
      }
      if (quarantineVal === '1') {
        isolateQuarantineCache.set(did, Date.now() + 60_000);
        emitGateCounter(ctx.env, 'G2', 'quarantine_did', 'fail', family);
        return paddedHard404Response();
      }
      if (softCoolVal === '1') {
        emitGateCounter(ctx.env, 'G2', 'softcool_did', 'fail', family);
        return softRetryResponse();
      }
      if (Number(burst2s ?? 0) >= CLEARANCE_BURST.hardCount) {
        emitGateCounter(ctx.env, 'G2', 'burst_hard', 'fail', family);
        await recordHardFailure(did, netKey, ctx.env, true);
        return paddedHard404Response();
      }
      if (Number(burst10s ?? 0) > CLEARANCE_BURST.softCount) {
        emitGateCounter(ctx.env, 'G2', 'burst_soft', 'fail', family);
        await recordSoftStrike(did, netKey, ctx.env);
        return softRetryResponse();
      }
    }
  } else {
    const g2Commands: (string | number)[][] = [
      ['GET', `netcool:${netKey}`],
      ['INCR', `burst2s:net:${netKey}`],
      ['PEXPIRE', `burst2s:net:${netKey}`, CLEARANCE_BURST.hardWindowMs],
      ['INCR', `burst10s:net:${netKey}`],
      ['EXPIRE', `burst10s:net:${netKey}`, CLEARANCE_BURST.softWindowS],
    ];
    if (needSignalModesFetch) {
      g2Commands.push(['GET', 'cfg:signal_modes']);
    }

    const g2Pipe = await runRedisPipeline(g2Commands, ctx.env);
    if (!g2Pipe.ok) {
      emitGateCounter(ctx.env, 'G2', 'redis_error', 'fail', family);
      return softRetryResponse();
    } else {
      const [netCoolVal, burst2s, , burst10s] = g2Pipe.results;
      if (needSignalModesFetch) {
        cachedSignalModes = {
          modes: parseSignalModesJson(g2Pipe.results[5]),
          expiresAt: Date.now() + 30000,
        };
      }
      if (netCoolVal === '1') {
        emitGateCounter(ctx.env, 'G2', 'netcool', 'fail', family);
        return softRetryResponse();
      }
      if (Number(burst2s ?? 0) >= CLEARANCE_BURST.hardCount * 2) {
        emitGateCounter(ctx.env, 'G2', 'burst_net_hard', 'fail', family);
        await recordHardFailure(null, netKey, ctx.env, false);
        return paddedHard404Response();
      }
      if (Number(burst10s ?? 0) > CLEARANCE_BURST.softCount * 2) {
        emitGateCounter(ctx.env, 'G2', 'burst_net_soft', 'fail', family);
        await recordSoftStrike(null, netKey, ctx.env);
        return softRetryResponse();
      }
    }
  }
  emitGateCounter(ctx.env, 'G2', 'burst', 'pass', family);

  // --------------------------------------------------------------------------
  // Gate G3 — Token, Nonce & Server Dwell (< 1 ms)
  // --------------------------------------------------------------------------
  if (
    !ctx.rawBody ||
    textEncoder.encode(ctx.rawBody).byteLength > REQUEST_BODY_MAX_BYTES
  ) {
    emitGateCounter(ctx.env, 'G3', 'body_size', 'fail', family);
    await recordHardFailure(did, netKey, ctx.env, false);
    return paddedHard404Response();
  }

  let bodyObj: { token?: unknown; cf?: unknown };
  try {
    bodyObj = JSON.parse(ctx.rawBody);
  } catch {
    emitGateCounter(ctx.env, 'G3', 'body_json', 'fail', family);
    await recordHardFailure(did, netKey, ctx.env, false);
    return paddedHard404Response();
  }

  if (
    !bodyObj ||
    typeof bodyObj.token !== 'string' ||
    !bodyObj.token.trim() ||
    typeof bodyObj.cf !== 'string' ||
    !bodyObj.cf.trim()
  ) {
    emitGateCounter(ctx.env, 'G3', 'missing_fields', 'fail', family);
    await recordHardFailure(did, netKey, ctx.env, false);
    return paddedHard404Response();
  }

  const cfToken = bodyObj.cf.trim();
  const decodedTokenStr = base64UrlToUtf8(bodyObj.token);
  if (!decodedTokenStr) {
    emitGateCounter(ctx.env, 'G3', 'token_b64', 'fail', family);
    await recordHardFailure(did, netKey, ctx.env, false);
    return paddedHard404Response();
  }

  let token: Partial<TokenV12> & Record<string, any>;
  try {
    token = JSON.parse(decodedTokenStr);
  } catch {
    emitGateCounter(ctx.env, 'G3', 'token_json', 'fail', family);
    await recordHardFailure(did, netKey, ctx.env, false);
    return paddedHard404Response();
  }

  if (!token || typeof token !== 'object' || typeof token.v !== 'number') {
    emitGateCounter(ctx.env, 'G3', 'token_schema', 'fail', family);
    await recordHardFailure(did, netKey, ctx.env, false);
    return paddedHard404Response();
  }

  // 2. Version check: v !== TOKEN_V => SOFT with reload: 1 (no quarantine)
  if (token.v !== TOKEN_V) {
    emitGateCounter(ctx.env, 'G3', 'token_version', 'fail', family);
    await recordSoftStrike(did, netKey, ctx.env);
    return softRetryResponse({ reload: 1 });
  }

  // Strict schema check on all TokenV12 fields
  const appId = typeof token.id === 'string' ? token.id.trim() : '';
  const nonceStr = typeof token.nonce === 'string' ? token.nonce.trim() : '';
  const nv = token.nv;
  const hardRaw = token.hard;
  const softRaw = token.soft;
  const tap = token.tap;
  const flags = token.f;

  if (
    !/^[a-zA-Z0-9\-_]{1,64}$/.test(appId) ||
    !nonceStr ||
    (nv !== 0 && nv !== 1) ||
    typeof hardRaw !== 'string' ||
    !hardRaw ||
    typeof softRaw !== 'string' ||
    !softRaw ||
    !tap ||
    typeof tap !== 'object' ||
    !flags ||
    typeof flags !== 'object'
  ) {
    emitGateCounter(ctx.env, 'G3', 'token_schema_fields', 'fail', family);
    await recordHardFailure(did, netKey, ctx.env, false);
    return paddedHard404Response();
  }

  // 3. Verify nonce HMAC in constant time (supports rotation via NONCE_HMAC_SECRET_PREVIOUS)
  const nonceCheck = await verifyStatelessNonce(nonceStr, appId, ctx.env);
  if (!nonceCheck.valid) {
    emitGateCounter(ctx.env, 'G3', 'nonce_hmac', 'fail', family);
    await recordHardFailure(did, netKey, ctx.env, false);
    return paddedHard404Response();
  }
  const { nid, issuedAtMs } = nonceCheck;

  // 4. Server-measured dwell time
  const dwell = Date.now() - issuedAtMs;
  if (dwell < 0 || dwell < DWELL_HARD_BELOW_MS) {
    emitGateCounter(ctx.env, 'G3', 'dwell_hard', 'fail', family);
    await recordHardFailure(did, netKey, ctx.env, false);
    return paddedHard404Response();
  }
  if (dwell > NONCE_TTL_MS) {
    emitGateCounter(ctx.env, 'G3', 'nonce_expired', 'fail', family);
    await recordSoftStrike(did, netKey, ctx.env);
    return softRetryResponse({ setCookie: setCookieHeader });
  }
  if (dwell < MIN_SERVER_DWELL_MS) {
    emitGateCounter(ctx.env, 'G3', 'dwell_soft', 'fail', family);
    await recordSoftStrike(did, netKey, ctx.env);
    return softRetryResponse({ setCookie: setCookieHeader });
  }
  if (nv === 0 && dwell < DWELL_NV0_MIN_MS) {
    emitGateCounter(ctx.env, 'G3', 'dwell_nv0', 'fail', family);
    await recordSoftStrike(did, netKey, ctx.env);
    return softRetryResponse({ setCookie: setCookieHeader });
  }

  // 5. Flags check: wb=0, hl=0, dk=0, cb=0, tr=1
  if (
    flags.wb !== 0 ||
    flags.hl !== 0 ||
    flags.dk !== 0 ||
    flags.cb !== 0 ||
    flags.tr !== 1
  ) {
    emitGateCounter(ctx.env, 'G3', 'flags', 'fail', family);
    // Genuine bot/headless/desktop flags strictly quarantine that specific device
    await recordHardFailure(did, netKey, ctx.env, true);
    return paddedHard404Response();
  }
  emitGateCounter(ctx.env, 'G3', 'token', 'pass', family);

  // --------------------------------------------------------------------------
  // Gate G4 — Device Truth (< 1 ms)
  // --------------------------------------------------------------------------
  let hardObj: Record<string, any>;
  let softObj: Record<string, any>;
  try {
    hardObj = JSON.parse(hardRaw);
    softObj = JSON.parse(softRaw);
  } catch {
    emitGateCounter(ctx.env, 'G4', 'env_json', 'fail', family);
    await recordHardFailure(did, netKey, ctx.env, false);
    return paddedHard404Response();
  }

  const expectedHardKeys = ['arch', 'dm', 'plat', 'sa', 'ud', 'udp', 'vend', 'wc'];
  const expectedSoftKeys = ['gl', 'gpu', 'mdl', 'mp', 'tp', 'tx'];
  if (
    !hardObj ||
    typeof hardObj !== 'object' ||
    Array.isArray(hardObj) ||
    !expectedHardKeys.every((k) => Object.prototype.hasOwnProperty.call(hardObj, k)) ||
    !softObj ||
    typeof softObj !== 'object' ||
    Array.isArray(softObj) ||
    !expectedSoftKeys.every((k) => Object.prototype.hasOwnProperty.call(softObj, k))
  ) {
    emitGateCounter(ctx.env, 'G4', 'env_keys', 'fail', family);
    await recordHardFailure(did, netKey, ctx.env, false);
    return paddedHard404Response();
  }

  const signalModes = await getSignalModes(ctx.env);

  // G4-A Base Rule (All families, always enforce against Desktop & Headless Software GPUs)
  const plat = String(hardObj.plat ?? '');
  const arch = String(hardObj.arch ?? '');
  const gpu = String(softObj.gpu ?? '');
  const hasVerifiedMobileTouch =
    tap.pt === 'touch' && Number(tap.mtp) >= 1 && tap.coarse === 1;

  // Samsung Galaxy S22 (Exynos 2200) and S24 (Exynos 2400) use Samsung Xclipse (powered by AMD RDNA/Radeon).
  // Qualcomm Adreno, ARM Mali/Immortalis, Imagination PowerVR, and Apple GPUs are genuine mobile silicon.
  const isMobileGpu =
    /Xclipse|Samsung|Adreno|Mali|Immortalis|Apple|PowerVR|RDNA|Qualcomm|Exynos|MediaTek|Vivante|Tegra/i.test(
      gpu
    );
  const isDesktopRadeon = !isMobileGpu && /Radeon|Mesa/i.test(gpu);
  const isDesktopAppleM =
    /Apple M[1-9]/i.test(gpu) &&
    (!family.startsWith('ios-') || (/iPhone/i.test(ua) && !/iPad/i.test(ua)));
  const isDesktopIntel = /Intel\(R\) (UHD|Iris|HD Graphics)/i.test(gpu);
  const isDesktopDedicatedGpu =
    /GeForce|RTX|GTX|Quadro|Tesla|Direct3D11|D3D11|Direct3D9|ANGLE \((NVIDIA|AMD|Intel)/i.test(
      gpu
    );
  const isSoftwareRenderer =
    /SwiftShader|llvmpipe|softpipe|VirtualBox|VMware|Microsoft Basic Render Driver|ANGLE \(Microsoft/i.test(
      gpu
    );
  const isDesktopLinuxPlat = /^Linux (x86|i[3-6]86)/i.test(plat);
  const isDesktopX86Arch = /^x86/i.test(arch);

  if (
    /^(Win|CrOS)/i.test(plat) ||
    isDesktopLinuxPlat ||
    (/^Mac/i.test(plat) && !family.startsWith('ios-')) ||
    isDesktopX86Arch ||
    isSoftwareRenderer ||
    isDesktopDedicatedGpu ||
    isDesktopRadeon ||
    isDesktopAppleM ||
    isDesktopIntel
  ) {
    emitGateCounter(ctx.env, 'G4', 'G4-A-base', 'fail', family);
    await recordHardFailure(did, netKey, ctx.env, true);
    return paddedHard404Response();
  }

  // G4-A Family-Specific Rules (Enforce deterministic cross-engine/OS contradictions; shadow soft variants)
  if (family.startsWith('ios-')) {
    const isIpadDesktopMode = /Macintosh/.test(ua) && /Mobile\//.test(ua) && /Safari\//.test(ua);
    const isApplePlat =
      plat === '' ||
      plat === 'iPhone' ||
      plat === 'iPad' ||
      plat === 'iPod' ||
      (plat === 'MacIntel' && (ua.includes('iPad') || ua.includes('iPhone') || isIpadDesktopMode || hasVerifiedMobileTouch));
    const isAppleVend =
      hardObj.vend === 'Apple Computer, Inc.' ||
      hardObj.vend === 'Google Inc.' ||
      hardObj.vend === '';
    const iosCoreOk = isApplePlat && isAppleVend && hardObj.dm === 0 && hardObj.ud === 0;
    emitGateCounter(ctx.env, 'G4', 'G4-A-ios', iosCoreOk ? 'pass' : 'fail', family);
    if (!isApplePlat || hardObj.dm !== 0 || hardObj.ud !== 0) {
      await recordHardFailure(did, netKey, ctx.env, true);
      return paddedHard404Response();
    }
  } else if (
    family === 'android-chrome' ||
    family === 'android-samsung' ||
    family === 'android-edge'
  ) {
    const udpStr = String(hardObj.udp ?? '').trim();
    const isExplicitDesktopUdp = /^(Windows|macOS|Chrome OS|Chromium OS)$/i.test(udpStr);
    const isAndroidPlat = plat === '' || /^(Linux|Android)/i.test(plat) || isMobileGpu || hasVerifiedMobileTouch;
    const isAndroidUdp =
      !isExplicitDesktopUdp &&
      (!udpStr || /^(Android|Linux|Unknown)$/i.test(udpStr) || isMobileGpu || hasVerifiedMobileTouch);
    const androidStrictOk = isAndroidPlat && isAndroidUdp;
    emitGateCounter(ctx.env, 'G4', 'G4-A-android-strict', androidStrictOk ? 'pass' : 'fail', family);
    if (isExplicitDesktopUdp) {
      await recordHardFailure(did, netKey, ctx.env, true);
      return paddedHard404Response();
    }
  } else if (family === 'android-firefox') {
    const isFirefoxPlatOk = plat === '' || /^(Linux|Android)/i.test(plat) || isMobileGpu || hasVerifiedMobileTouch;
    emitGateCounter(ctx.env, 'G4', 'G4-A-android-ff', isFirefoxPlatOk ? 'pass' : 'fail', family);
  } else {
    const toleratedArmOk = plat === '' || /^(Linux|Android)/i.test(plat) || isMobileGpu || hasVerifiedMobileTouch;
    emitGateCounter(
      ctx.env,
      'G4',
      'G4-A-tolerated',
      toleratedArmOk ? 'pass' : 'fail',
      family
    );
  }

  // G4-B & G4-C (Skipped when soft.gl === 0, e.g., iOS Lockdown Mode)
  if (softObj.gl === 0) {
    emitGateCounter(ctx.env, 'G4', 'nogl', 'pass', family);
  } else {
    const mp = softObj.mp;
    const g4bOk =
      Array.isArray(mp) &&
      mp.length === 3 &&
      typeof mp[2] === 'number' &&
      mp[2] > 0 &&
      mp[2] <= 23;
    emitGateCounter(ctx.env, 'G4', 'G4-B', g4bOk ? 'pass' : 'fail', family);
    if (!g4bOk && signalModes['G4-B'] === 'enforce') {
      await recordHardFailure(did, netKey, ctx.env, false);
      return paddedHard404Response();
    }

    const tx = softObj.tx;
    const g4cOk = Array.isArray(tx) && tx.length === 2 && (tx[0] === 1 || tx[1] === 1);
    emitGateCounter(ctx.env, 'G4', 'G4-C', g4cOk ? 'pass' : 'fail', family);
    if (!g4cOk && signalModes['G4-C'] === 'enforce') {
      await recordHardFailure(did, netKey, ctx.env, false);
      return paddedHard404Response();
    }
  }

  // G4-D: Text physics (denylist form only)
  const tpSerialized = JSON.stringify(softObj.tp ?? []);
  const g4dOk = !TEXT_PHYSICS_DENYLIST.has(tpSerialized);
  emitGateCounter(ctx.env, 'G4', 'G4-D', g4dOk ? 'pass' : 'fail', family);
  if (!g4dOk && signalModes['G4-D'] === 'enforce') {
    await recordHardFailure(did, netKey, ctx.env, false);
    return paddedHard404Response();
  }

  // G4-E: Hardware commitment hash computed on raw hard string as received
  const hw = (await sha256HexServer(hardRaw)).slice(0, 24);
  emitGateCounter(ctx.env, 'G4', 'device_truth', 'pass', family);

  // --------------------------------------------------------------------------
  // Gate G5 — Touch Invariants (Enforce core; shadow extras)
  // --------------------------------------------------------------------------
  const evList = typeof tap.ev === 'string' ? tap.ev.split(',').map((s: string) => s.trim()) : [];
  const idxTs = evList.indexOf('ts');
  const idxTe = evList.indexOf('te');
  const idxCk = evList.indexOf('ck');
  const hasTsTeCk = idxTs !== -1 && idxTe !== -1 && idxCk !== -1 && idxTs < idxTe && idxTe < idxCk;

  const duration = Number(tap.d);
  const coordX = Number(tap.x);
  const coordY = Number(tap.y);
  const mtpCount = Number(tap.mtp);

  if (tap.pt !== 'touch' || mtpCount < 1 || tap.coarse !== 1) {
    emitGateCounter(ctx.env, 'G5', 'touch_core', 'fail', family);
    await recordHardFailure(did, netKey, ctx.env, false);
    return paddedHard404Response();
  }

  if (
    !hasTsTeCk ||
    !Number.isFinite(coordX) ||
    coordX <= 0 ||
    !Number.isFinite(coordY) ||
    coordY <= 0
  ) {
    emitGateCounter(ctx.env, 'G5', 'touch_sequence', 'fail', family);
    await recordHardFailure(did, netKey, ctx.env, false);
    return paddedHard404Response();
  }

  if (!Number.isFinite(duration) || duration < TOUCH_MIN_MS) {
    emitGateCounter(ctx.env, 'G5', 'touch_duration_low', 'fail', family);
    await recordHardFailure(did, netKey, ctx.env, false);
    return paddedHard404Response();
  }

  if (duration > TOUCH_MAX_MS) {
    emitGateCounter(ctx.env, 'G5', 'touch_long_press_retry', 'fail', family);
    return softRetryResponse();
  }

  // G5 Shadow extras (counters only)
  const g5ExtrasOk =
    (Number(tap.rx) > 0 || Number(tap.ry) > 0) &&
    Number(tap.gap) >= 0 &&
    Number(tap.gap) <= 250 &&
    evList.includes('pd') &&
    evList.includes('pu');
  emitGateCounter(ctx.env, 'G5', 'touch_extras', g5ExtrasOk ? 'pass' : 'fail', family);
  emitGateCounter(ctx.env, 'G5', 'touch_core', 'pass', family);

  // --------------------------------------------------------------------------
  // Gate G6 — Nonce Burn FIRST, Then Turnstile siteverify
  // --------------------------------------------------------------------------
  // 1. Burn nonce in Upstash Redis: SET nonce:<nid> 1 EX 150 NX
  //    Batch read-only G7 pause/daily-cap GETs in the exact same pipeline to eliminate
  //    one full sequential Redis HTTP round-trip while preserving strict G6->G7 ordering.
  const dateStamp = getUtcDateStamp();
  const burnPipe = await runRedisPipeline(
    [
      ['SET', `nonce:${nid}`, '1', 'EX', NONCE_BURN_TTL_S, 'NX'],
      ['GET', `paused:${appId}`],
      ['GET', `issued:${appId}:${dateStamp}`],
    ],
    ctx.env
  );
  if (!burnPipe.ok) {
    emitGateCounter(ctx.env, 'G6', 'redis_burn_error', 'fail', family);
    return softRetryResponse();
  }
  if (burnPipe.results[0] !== 'OK') {
    // Nonce already burned => Replay (§8 Test #5: second replay must return 404)
    emitGateCounter(ctx.env, 'G6', 'nonce_replay', 'fail', family);
    await recordHardFailure(did, netKey, ctx.env, false);
    return paddedHard404Response();
  }
  const [, prefetchedPaused, prefetchedIssuedToday] = burnPipe.results;

  // 2. Turnstile siteverify (§5.7 G6 — Mandatory server-side verification with Cloudflare)
  const expectedCfAuthSecret = (ctx.env.X_CF_AUTH_SECRET || '').trim();
  const providedCfAuthHdr = (ctx.headers['x-cf-auth'] || '').trim();
  const trustedCfProxy =
    ctx.adapter === 'cloudflare' ||
    Boolean(expectedCfAuthSecret && providedCfAuthHdr && timingSafeEqualStr(providedCfAuthHdr, expectedCfAuthSecret));
  const { hostname: rawHost, isNonProdHost } = isNonProdGateHost(ctx, trustedCfProxy);

  // Reject synthetic/dummy tokens on production domains
  if (
    cfToken.startsWith('HW_VERIFIED_MOBILE.') ||
    (!isNonProdHost && cfToken.includes('DUMMY.TOKEN'))
  ) {
    emitGateCounter(ctx.env, 'G6', 'synthetic_token_rejected', 'fail', family);
    await recordHardFailure(did, netKey, ctx.env, false);
    return paddedHard404Response();
  }

  const rawSecrets = await getCandidateTurnstileSecrets(ctx.env);
  const secretsToTry = isNonProdHost
    ? rawSecrets
    : rawSecrets.filter((s) => s && !s.startsWith('1x00000000000000000000'));

  // Secret missing/empty => fail closed (SOFT + alert counter per §5.7 G6.3; never skip siteverify)
  if (secretsToTry.length === 0) {
    emitGateCounter(ctx.env, 'G6', 'secret_missing', 'fail', family);
    return softRetryResponse({ setCookie: setCookieHeader });
  }

  const svEndpoint =
    ctx.env.TURNSTILE_SITEVERIFY_URL ||
    'https://challenges.cloudflare.com/turnstile/v0/siteverify';

  let svData: {
    success?: boolean;
    action?: string;
    hostname?: string;
    cdata?: string;
    'error-codes'?: string[];
  } | null = null;
  let sawSoftTokenError = false;
  let sawNetworkOr5xxError = false;
  let sawSecretConfigError = false;
  let usedTestSecret = false;

  for (let i = 0; i < secretsToTry.length; i++) {
    const candidateSecret = secretsToTry[i];
    const svController = new AbortController();
    const svTimer = setTimeout(() => svController.abort(), SITEVERIFY_TIMEOUT_MS);
    try {
      const svRes = await fetch(svEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          secret: candidateSecret,
          response: cfToken,
          remoteip: ctx.ip,
        }),
        signal: svController.signal,
      });
      if (svRes.status >= 500) {
        sawNetworkOr5xxError = true;
        continue;
      }
      svData = (await svRes.json()) as typeof svData;
      if (svData?.success === true) {
        usedTestSecret = candidateSecret.startsWith('1x00000000000000000000');
        break;
      }
      const codes = Array.isArray(svData?.['error-codes']) ? svData!['error-codes']! : [];
      if (
        codes.includes('timeout-or-duplicate') ||
        codes.includes('internal-error')
      ) {
        sawSoftTokenError = true;
      }
      if (
        codes.includes('invalid-input-secret') ||
        codes.includes('missing-input-secret')
      ) {
        sawSecretConfigError = true;
      }
    } catch {
      sawNetworkOr5xxError = true;
    } finally {
      clearTimeout(svTimer);
    }
  }

  if (!svData || svData.success !== true) {
    if (sawSoftTokenError || sawNetworkOr5xxError || sawSecretConfigError) {
      emitGateCounter(ctx.env, 'G6', 'siteverify_soft_err', 'fail', family);
      await recordSoftStrike(did, netKey, ctx.env);
      return softRetryResponse({ setCookie: setCookieHeader });
    }
    emitGateCounter(ctx.env, 'G6', 'siteverify_hard_reject', 'fail', family);
    await recordHardFailure(did, netKey, ctx.env, false);
    return paddedHard404Response();
  }

  // On production (and whenever a non-test secret is used), action, hostname, and cData binding are strictly mandatory.
  const requireStrictTurnstileBinding = !isNonProdHost || !usedTestSecret;

  // Verify Turnstile action
  const svAction = typeof svData.action === 'string' ? svData.action.trim() : '';
  if (
    (requireStrictTurnstileBinding && svAction !== TURNSTILE_ACTION) ||
    (svAction && svAction !== TURNSTILE_ACTION)
  ) {
    emitGateCounter(ctx.env, 'G6', 'action_mismatch', 'fail', family);
    await recordHardFailure(did, netKey, ctx.env, false);
    return paddedHard404Response();
  }

  // Verify Turnstile hostname on production domains (mandatory non-empty match)
  if (!isNonProdHost) {
    const svHost = String(svData.hostname || '').trim().toLowerCase().replace(/^www\./, '');
    const reqHost = rawHost.replace(/^www\./, '');
    const allowedHosts = getAllowedHostnames(ctx.env);
    const hostOk =
      Boolean(svHost) &&
      (svHost === reqHost ||
        allowedHosts.has(svHost) ||
        allowedHosts.has(`www.${svHost}`));
    if (!hostOk) {
      emitGateCounter(ctx.env, 'G6', 'hostname_mismatch', 'fail', family);
      await recordHardFailure(did, netKey, ctx.env, false);
      return paddedHard404Response();
    }
  }

  // Verify Turnstile cData hardware + nonce + appId commitment (`${appId}_${nid}_${hw}`)
  const svCdata = typeof svData.cdata === 'string' ? svData.cdata.trim() : '';
  if (requireStrictTurnstileBinding && !svCdata) {
    emitGateCounter(ctx.env, 'G6', 'cdata_missing', 'fail', family);
    await recordHardFailure(did, netKey, ctx.env, false);
    return paddedHard404Response();
  }
  if (svCdata) {
    if (svCdata.length < 58) {
      emitGateCounter(ctx.env, 'G6', 'cdata_short', 'fail', family);
      await recordHardFailure(did, netKey, ctx.env, false);
      return paddedHard404Response();
    }
    const cdataHw = svCdata.slice(-24);
    const sep2 = svCdata.slice(-25, -24);
    const cdataNid = svCdata.slice(-57, -25);
    const sep1 = svCdata.slice(-58, -57);
    const cdataAppId = svCdata.slice(0, -58);
    if (
      sep1 !== '_' ||
      sep2 !== '_' ||
      cdataAppId !== appId ||
      !timingSafeEqualStr(cdataNid, nid) ||
      !timingSafeEqualStr(cdataHw, hw)
    ) {
      emitGateCounter(ctx.env, 'G6', 'cdata_binding', 'fail', family);
      await recordHardFailure(did, netKey, ctx.env, false);
      return paddedHard404Response();
    }
  }
  emitGateCounter(ctx.env, 'G6', 'turnstile', 'pass', family);

  // --------------------------------------------------------------------------
  // Gate G7 — Late Decrypt & Dispatch (< 0.5 ms)
  // --------------------------------------------------------------------------
  const dailyCap = Number(ctx.env.APP_DAILY_ISSUE_CAP ?? APP_DAILY_ISSUE_CAP_DEFAULT);

  if (
    prefetchedPaused === '1' ||
    prefetchedPaused === 'true' ||
    (dailyCap > 0 && Number(prefetchedIssuedToday ?? 0) >= dailyCap)
  ) {
    emitGateCounter(ctx.env, 'G7', 'paused_or_capped', 'fail', family);
    return {
      status: 200,
      headers: baseSecurityHeaders(setCookieHeader),
      body: JSON.stringify({
        status: 'unavailable',
        message:
          'The package link is currently not available. It will be updated soon by the admin.',
      }),
    };
  }

  const resolved = await resolveDestinationUrl(appId, ctx.env);
  if (!resolved.url) {
    emitGateCounter(ctx.env, 'G7', 'unavailable', 'fail', family);
    return {
      status: 200,
      headers: baseSecurityHeaders(setCookieHeader),
      body: JSON.stringify({
        status: 'unavailable',
        message:
          'The package link is currently not available. It will be updated soon by the admin.',
      }),
    };
  }

  void runRedisPipeline(
    [
      ['INCR', `issued:${appId}:${dateStamp}`],
      ['EXPIRE', `issued:${appId}:${dateStamp}`, 172800],
    ],
    ctx.env
  );
  emitGateCounter(ctx.env, 'G7', 'issued', 'pass', family);

  return {
    status: 200,
    headers: baseSecurityHeaders(setCookieHeader),
    body: JSON.stringify({
      status: 'available',
      url: resolved.url,
    }),
  };
}
