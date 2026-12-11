import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  evaluateGateG1,
  handleSessionInit,
  handleSessionClearance,
  issueStatelessNonce,
  mintDidCookie,
  sha256HexServer,
} from '../security/gateCore.js';
import { isValidDestinationUrl } from '../services/linkService.js';
import { sanitizeAppForPublicClient, PUBLIC_APP_REDACTED_LINK_KEYS } from '../routes/publicApiRoutes.js';
import { resolveExpressClientIp } from '../routes/securityRoutes.js';
import { inspectClientMobileGate } from '../../lib/deviceProbe.js';
import { optimizeInitialDataForRoute } from '../../seo/initialDataOptimizer.js';
import { TOKEN_V, TURNSTILE_ACTION, TOUCH_MIN_MS } from '../../lib/gateConfig.js';

const MOBILE_ANDROID_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
const MOBILE_IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const IPAD_DESKTOP_MODE_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';

const TEST_ENV = {
  NODE_ENV: 'production',
  DID_HMAC_SECRET: 'unit-test-did-hmac-secret-32-bytes-minimum',
  NONCE_HMAC_SECRET: 'unit-test-nonce-hmac-secret-32-bytes-min',
  TURNSTILE_SECRET_KEY: '0x4AAAAAAFxgKfs1f0QEYWCXFLKX1pdDXWA',
  PUBLIC_DOMAIN: 'https://portal.example.org',
  ALLOWED_HOSTNAMES: 'portal.example.org,www.portal.example.org',
};

const VALID_HARD = JSON.stringify({
  arch: '',
  dm: 1,
  plat: 'Linux armv8l',
  sa: 0,
  ud: 1,
  udp: 'Android',
  vend: 'Google Inc.',
  wc: 1,
});

const VALID_SOFT = JSON.stringify({
  gl: 1,
  gpu: 'ANGLE (Qualcomm, Adreno (TM) 740, OpenGL ES 3.2)',
  mdl: 1,
  mp: [127, 127, 23],
  tp: [75, 224.5, 224.5, 240.1, 224.5, 240.1],
  tx: [1, 1],
});

async function makeAgedNonce(appId: string, secret: string, ageMs = 1500): Promise<{ nonce: string; nid: string }> {
  const fresh = await issueStatelessNonce(appId, { NONCE_HMAC_SECRET: secret }, secret);
  assert.ok(fresh, 'Expected nonce to be issued');
  const nid = fresh.split('.')[0];
  const issuedAtMs = String(Date.now() - ageMs);
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(`${nid}|${issuedAtMs}|${appId}`));
  const sigB64 = Buffer.from(new Uint8Array(sigBuf).slice(0, 16))
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
  return { nonce: `${nid}.${issuedAtMs}.${sigB64}`, nid };
}

function encodeToken(payload: Record<string, unknown>): string {
  return Buffer.from(JSON.stringify(payload), 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function makeBaseToken(appId: string, nonce: string, overrides: Record<string, unknown> = {}) {
  return {
    v: TOKEN_V,
    id: appId,
    nonce,
    nv: 1,
    hard: VALID_HARD,
    soft: VALID_SOFT,
    tap: {
      pt: 'touch',
      mtp: 5,
      coarse: 1,
      rx: 10.5,
      ry: 10.5,
      pr: 0.4,
      x: 180,
      y: 480,
      d: 58,
      gap: 12,
      ev: 'pd,ts,pu,te,ck',
    },
    f: { wb: 0, hl: 0, dk: 0, cb: 0, tr: 1 },
    ...overrides,
  };
}

test('Gate G1: enforces X-CF-Auth on non-localhost Express/Vercel when secret is configured', () => {
  const envWithSecret = { ...TEST_ENV, X_CF_AUTH_SECRET: 'shared-cf-origin-secret' };

  const missingHeader = evaluateGateG1({
    method: 'POST',
    path: '/api/v1/app/session-init',
    headers: { 'user-agent': MOBILE_ANDROID_UA, host: 'portal.example.org' },
    rawBody: '{}',
    ip: '49.36.10.1',
    adapter: 'express',
    env: envWithSecret,
  });
  assert.equal(missingHeader.pass, false);
  if (!missingHeader.pass) assert.equal(missingHeader.reason, 'origin_auth');

  const validHeader = evaluateGateG1({
    method: 'POST',
    path: '/api/v1/app/session-init',
    headers: {
      'user-agent': MOBILE_ANDROID_UA,
      host: 'portal.example.org',
      'x-cf-auth': 'shared-cf-origin-secret',
    },
    rawBody: '{}',
    ip: '49.36.10.1',
    adapter: 'express',
    env: envWithSecret,
  });
  assert.equal(validHeader.pass, true);
});

test('Gate G1: rejects cross-site Sec-Fetch-Site, bad Sec-Fetch-Mode, mismatched Origin, and iOS Sec-CH-UA spoofing', () => {
  const crossSite = evaluateGateG1({
    method: 'POST',
    path: '/api/v1/app/session-init',
    headers: {
      'user-agent': MOBILE_ANDROID_UA,
      host: 'portal.example.org',
      'sec-fetch-site': 'cross-site',
      'sec-fetch-mode': 'cors',
    },
    rawBody: '{}',
    ip: '49.36.10.2',
    adapter: 'cloudflare',
    env: TEST_ENV,
  });
  assert.equal(crossSite.pass, false);

  const badMode = evaluateGateG1({
    method: 'POST',
    path: '/api/v1/app/session-init',
    headers: {
      'user-agent': MOBILE_ANDROID_UA,
      host: 'portal.example.org',
      'sec-fetch-site': 'same-origin',
      'sec-fetch-mode': 'no-cors',
    },
    rawBody: '{}',
    ip: '49.36.10.2',
    adapter: 'cloudflare',
    env: TEST_ENV,
  });
  assert.equal(badMode.pass, false);

  const crossOrigin = evaluateGateG1({
    method: 'POST',
    path: '/api/v1/app/session-init',
    headers: {
      'user-agent': MOBILE_ANDROID_UA,
      host: 'portal.example.org',
      origin: 'https://evil-attacker.test',
    },
    rawBody: '{}',
    ip: '49.36.10.2',
    adapter: 'cloudflare',
    env: TEST_ENV,
  });
  assert.equal(crossOrigin.pass, false);
  if (!crossOrigin.pass) assert.equal(crossOrigin.reason, 'origin_mismatch');

  const spoofedIosCh = evaluateGateG1({
    method: 'POST',
    path: '/api/v1/app/session-init',
    headers: {
      'user-agent': MOBILE_IPHONE_UA,
      host: 'portal.example.org',
      'sec-ch-ua-mobile': '?1',
      'sec-ch-ua-platform': '"iOS"',
    },
    rawBody: '{}',
    ip: '49.36.10.3',
    adapter: 'cloudflare',
    env: TEST_ENV,
  });
  assert.equal(spoofedIosCh.pass, false);
  if (!spoofedIosCh.pass) assert.equal(spoofedIosCh.reason, 'ios_ch_contradiction');

  const legitIpad = evaluateGateG1({
    method: 'POST',
    path: '/api/v1/app/session-init',
    headers: {
      'user-agent': IPAD_DESKTOP_MODE_UA,
      host: 'portal.example.org',
      origin: 'https://portal.example.org',
      'sec-fetch-site': 'same-origin',
      'sec-fetch-mode': 'cors',
    },
    rawBody: '{}',
    ip: '49.36.10.4',
    adapter: 'cloudflare',
    env: TEST_ENV,
  });
  assert.equal(legitIpad.pass, true);
});

test('Gate G2: quarantine persists across session-init and blocks subsequent session-clearance (no self-wipe)', async () => {
  const init1 = await handleSessionInit({
    method: 'POST',
    path: '/api/v1/app/session-init',
    headers: { 'user-agent': MOBILE_ANDROID_UA, host: 'portal.example.org' },
    rawBody: JSON.stringify({ appId: 'quarantine-app' }),
    ip: '49.36.20.1',
    adapter: 'cloudflare',
    env: TEST_ENV,
  });
  assert.equal(init1.status, 200);
  const didCookie = (init1.headers['Set-Cookie'] || '').split(';')[0];
  assert.ok(didCookie.startsWith('__Host-rd_did='));

  // Trigger quarantine via wb=1 bot flag on clearance
  const { nonce } = await makeAgedNonce('quarantine-app', TEST_ENV.NONCE_HMAC_SECRET);
  const flaggedRes = await handleSessionClearance({
    method: 'POST',
    path: '/api/v1/app/session-clearance',
    headers: { 'user-agent': MOBILE_ANDROID_UA, host: 'portal.example.org', cookie: didCookie },
    rawBody: JSON.stringify({
      token: encodeToken(makeBaseToken('quarantine-app', nonce, { f: { wb: 1, hl: 0, dk: 0, cb: 0, tr: 1 } })),
      cf: 'mock-cf-token',
    }),
    ip: '49.36.20.1',
    adapter: 'cloudflare',
    env: TEST_ENV,
  });
  assert.equal(flaggedRes.status, 404);

  // Calling session-init again with the quarantined cookie MUST remain blocked (404), never self-wiping quarantine
  const initAfterBan = await handleSessionInit({
    method: 'POST',
    path: '/api/v1/app/session-init',
    headers: { 'user-agent': MOBILE_ANDROID_UA, host: 'portal.example.org', cookie: didCookie },
    rawBody: JSON.stringify({ appId: 'quarantine-app' }),
    ip: '49.36.20.1',
    adapter: 'cloudflare',
    env: TEST_ENV,
  });
  assert.equal(initAfterBan.status, 404);

  // Calling session-clearance with the same cookie MUST also remain blocked (404)
  const { nonce: nonce2 } = await makeAgedNonce('quarantine-app', TEST_ENV.NONCE_HMAC_SECRET);
  const clearanceAfterBan = await handleSessionClearance({
    method: 'POST',
    path: '/api/v1/app/session-clearance',
    headers: { 'user-agent': MOBILE_ANDROID_UA, host: 'portal.example.org', cookie: didCookie },
    rawBody: JSON.stringify({
      token: encodeToken(makeBaseToken('quarantine-app', nonce2)),
      cf: 'mock-cf-token',
    }),
    ip: '49.36.20.1',
    adapter: 'cloudflare',
    env: TEST_ENV,
  });
  assert.equal(clearanceAfterBan.status, 404);
});

test('Gate G4-A: enforces iOS dm/ud contradictions and desktop udp on Android, quarantining device', async () => {
  const { nonce: n1 } = await makeAgedNonce('g4-app', TEST_ENV.NONCE_HMAC_SECRET);
  const spoofedIosHard = JSON.stringify({
    arch: '',
    dm: 1, // WebKit on iOS never exposes navigator.deviceMemory
    plat: 'iPhone',
    sa: 1,
    ud: 0,
    udp: '',
    vend: 'Apple Computer, Inc.',
    wc: 0,
  });
  const iosRes = await handleSessionClearance({
    method: 'POST',
    path: '/api/v1/app/session-clearance',
    headers: { 'user-agent': MOBILE_IPHONE_UA, host: 'portal.example.org' },
    rawBody: JSON.stringify({
      token: encodeToken(makeBaseToken('g4-app', n1, { hard: spoofedIosHard })),
      cf: 'mock-cf-token',
    }),
    ip: '49.36.30.1',
    adapter: 'cloudflare',
    env: TEST_ENV,
  });
  assert.equal(iosRes.status, 404);

  const { nonce: n2 } = await makeAgedNonce('g4-app', TEST_ENV.NONCE_HMAC_SECRET);
  const desktopUdpHard = JSON.stringify({
    arch: '',
    dm: 1,
    plat: 'Linux armv8l',
    sa: 0,
    ud: 1,
    udp: 'Windows', // Contradicts Android Chrome
    vend: 'Google Inc.',
    wc: 1,
  });
  const androidRes = await handleSessionClearance({
    method: 'POST',
    path: '/api/v1/app/session-clearance',
    headers: { 'user-agent': MOBILE_ANDROID_UA, host: 'portal.example.org' },
    rawBody: JSON.stringify({
      token: encodeToken(makeBaseToken('g4-app', n2, { hard: desktopUdpHard })),
      cf: 'mock-cf-token',
    }),
    ip: '49.36.30.2',
    adapter: 'cloudflare',
    env: TEST_ENV,
  });
  assert.equal(androidRes.status, 404);
});

test('Gate G5: rejects synthetic el.click() (ck-only, 0,0) and sub-4ms taps with HARD 404', async () => {
  const { nonce: n1 } = await makeAgedNonce('g5-app', TEST_ENV.NONCE_HMAC_SECRET);
  const syntheticClick = await handleSessionClearance({
    method: 'POST',
    path: '/api/v1/app/session-clearance',
    headers: { 'user-agent': MOBILE_ANDROID_UA, host: 'portal.example.org' },
    rawBody: JSON.stringify({
      token: encodeToken(
        makeBaseToken('g5-app', n1, {
          tap: { pt: 'touch', mtp: 5, coarse: 1, rx: 0, ry: 0, pr: 0, x: 0, y: 0, d: 0, gap: 0, ev: 'ck' },
        })
      ),
      cf: 'mock-cf-token',
    }),
    ip: '49.36.40.1',
    adapter: 'cloudflare',
    env: TEST_ENV,
  });
  assert.equal(syntheticClick.status, 404);

  const { nonce: n2 } = await makeAgedNonce('g5-app', TEST_ENV.NONCE_HMAC_SECRET);
  const oneMsTap = await handleSessionClearance({
    method: 'POST',
    path: '/api/v1/app/session-clearance',
    headers: { 'user-agent': MOBILE_ANDROID_UA, host: 'portal.example.org' },
    rawBody: JSON.stringify({
      token: encodeToken(
        makeBaseToken('g5-app', n2, {
          tap: {
            pt: 'touch',
            mtp: 5,
            coarse: 1,
            rx: 10,
            ry: 10,
            pr: 0.5,
            x: 150,
            y: 420,
            d: TOUCH_MIN_MS - 2, // 2ms < 4ms
            gap: 10,
            ev: 'pd,ts,pu,te,ck',
          },
        })
      ),
      cf: 'mock-cf-token',
    }),
    ip: '49.36.40.2',
    adapter: 'cloudflare',
    env: TEST_ENV,
  });
  assert.equal(oneMsTap.status, 404);
});

test('Gate G6: strictly rejects missing cData, missing action, and missing hostname on production siteverify', async () => {
  const origFetch = globalThis.fetch;
  try {
    const mockSiteverify = async (svPayload: Record<string, unknown>, appId: string, ip: string) => {
      globalThis.fetch = (async () =>
        new Response(JSON.stringify(svPayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })) as typeof fetch;

      const { nonce } = await makeAgedNonce(appId, TEST_ENV.NONCE_HMAC_SECRET);
      return handleSessionClearance({
        method: 'POST',
        path: '/api/v1/app/session-clearance',
        headers: { 'user-agent': MOBILE_ANDROID_UA, host: 'portal.example.org' },
        rawBody: JSON.stringify({
          token: encodeToken(makeBaseToken(appId, nonce)),
          cf: 'valid-turnstile-token',
        }),
        ip,
        adapter: 'cloudflare',
        env: TEST_ENV,
      });
    };

    // Missing cdata -> HARD 404
    const missingCdata = await mockSiteverify(
      { success: true, action: TURNSTILE_ACTION, hostname: 'portal.example.org', cdata: '' },
      'g6-cdata-app',
      '49.36.50.1'
    );
    assert.equal(missingCdata.status, 404);

    // Missing action -> HARD 404
    const { nonce: n2, nid: nid2 } = await makeAgedNonce('g6-action-app', TEST_ENV.NONCE_HMAC_SECRET);
    const hw = (await sha256HexServer(VALID_HARD)).slice(0, 24);
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          success: true,
          action: '',
          hostname: 'portal.example.org',
          cdata: `g6-action-app_${nid2}_${hw}`,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;
    const missingAction = await handleSessionClearance({
      method: 'POST',
      path: '/api/v1/app/session-clearance',
      headers: { 'user-agent': MOBILE_ANDROID_UA, host: 'portal.example.org' },
      rawBody: JSON.stringify({
        token: encodeToken(makeBaseToken('g6-action-app', n2)),
        cf: 'valid-turnstile-token',
      }),
      ip: '49.36.50.2',
      adapter: 'cloudflare',
      env: TEST_ENV,
    });
    assert.equal(missingAction.status, 404);

    // Missing hostname -> HARD 404
    const { nonce: n3, nid: nid3 } = await makeAgedNonce('g6-host-app', TEST_ENV.NONCE_HMAC_SECRET);
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          success: true,
          action: TURNSTILE_ACTION,
          hostname: '',
          cdata: `g6-host-app_${nid3}_${hw}`,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;
    const missingHost = await handleSessionClearance({
      method: 'POST',
      path: '/api/v1/app/session-clearance',
      headers: { 'user-agent': MOBILE_ANDROID_UA, host: 'portal.example.org' },
      rawBody: JSON.stringify({
        token: encodeToken(makeBaseToken('g6-host-app', n3)),
        cf: 'valid-turnstile-token',
      }),
      ip: '49.36.50.3',
      adapter: 'cloudflare',
      env: TEST_ENV,
    });
    assert.equal(missingHost.status, 404);

    // Exact action + hostname + cData binding -> passes Gate G6 (reaches Gate G7 -> HTTP 200)
    const { nonce: n4, nid: nid4 } = await makeAgedNonce('g6-pass-app', TEST_ENV.NONCE_HMAC_SECRET);
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          success: true,
          action: TURNSTILE_ACTION,
          hostname: 'portal.example.org',
          cdata: `g6-pass-app_${nid4}_${hw}`,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;
    const fullMatch = await handleSessionClearance({
      method: 'POST',
      path: '/api/v1/app/session-clearance',
      headers: { 'user-agent': MOBILE_ANDROID_UA, host: 'portal.example.org' },
      rawBody: JSON.stringify({
        token: encodeToken(makeBaseToken('g6-pass-app', n4)),
        cf: 'valid-turnstile-token',
      }),
      ip: '49.36.50.4',
      adapter: 'cloudflare',
      env: TEST_ENV,
    });
    assert.equal(fullMatch.status, 200);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('Gate G6: configured Upstash Redis failure fails closed with soft retry (never falls open to local RAM)', async () => {
  const origFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () => new Response('Service Unavailable', { status: 503 })) as typeof fetch;
    const { nonce } = await makeAgedNonce('redis-down-app', TEST_ENV.NONCE_HMAC_SECRET);
    const res = await handleSessionClearance({
      method: 'POST',
      path: '/api/v1/app/session-clearance',
      headers: { 'user-agent': MOBILE_ANDROID_UA, host: 'portal.example.org' },
      rawBody: JSON.stringify({
        token: encodeToken(makeBaseToken('redis-down-app', nonce)),
        cf: 'valid-turnstile-token',
      }),
      ip: '49.36.60.1',
      adapter: 'cloudflare',
      env: {
        ...TEST_ENV,
        UPSTASH_REDIS_REST_URL: 'https://redis.upstash.test',
        UPSTASH_REDIS_REST_TOKEN: 'secret-token',
      },
    });
    assert.equal(res.status, 200);
    assert.deepEqual(JSON.parse(res.body), { status: 'retry' });
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('linkService.isValidDestinationUrl: enforces Cloudflare env PUBLIC_DOMAIN/ALLOWED_HOSTNAMES and blocks IPv6 private ranges', () => {
  const cfEnv = {
    PUBLIC_DOMAIN: 'https://myclone.example.org',
    ALLOWED_HOSTNAMES: 'mirror.example.org',
  };
  assert.equal(isValidDestinationUrl('https://myclone.example.org/app/demo', cfEnv), false);
  assert.equal(isValidDestinationUrl('https://mirror.example.org/download', cfEnv), false);
  assert.equal(isValidDestinationUrl('https://[fd12:3456:789a::1]/pkg.apk', cfEnv), false);
  assert.equal(isValidDestinationUrl('https://[fe80::1]/pkg.apk', cfEnv), false);
  assert.equal(isValidDestinationUrl('https://[::ffff:127.0.0.1]/pkg.apk', cfEnv), false);
  assert.equal(isValidDestinationUrl('https://[::ffff:7f00:1]/pkg.apk', cfEnv), false);
  assert.equal(isValidDestinationUrl('https://100.64.0.1/pkg.apk', cfEnv), false);
  assert.equal(isValidDestinationUrl('https://cdn.partner-downloads.net/app-v2.apk', cfEnv), true);
});

test('Client dispatch & edge static invariants: zero synthetic touch fabrication and full header parity', () => {
  const dispatchSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/hooks/useClearanceDispatch.ts'), 'utf8');
  assert.ok(!dispatchSrc.includes('hasRealTouchEvents ? 16'), 'Must not clamp touch duration to 16ms');
  assert.ok(!dispatchSrc.includes('? 42'), 'Must not fabricate 42ms touch duration');
  assert.ok(!dispatchSrc.includes('rect.left + rect.width / 2'), 'Must not fabricate button-center coordinates');
  assert.ok(dispatchSrc.includes('if (res.status === 404)'), 'Must honor server 404 unconditionally');
  assert.ok(dispatchSrc.includes("parsedDest.protocol === 'https:'"), 'Must validate http(s) redirect scheme client-side');

  const middlewareSrc = fs.readFileSync(path.resolve(process.cwd(), 'functions/_middleware.js'), 'utf8');
  assert.ok(middlewareSrc.includes('isIpadDesktopMode'), 'Edge middleware must preserve iPadOS 13+ exemption');
  assert.ok(middlewareSrc.includes('NEVER_BLOCK_EDGE_ASNS'), 'Edge middleware must respect NEVER_BLOCK_ASNS');
  assert.ok(middlewareSrc.includes("'X-Frame-Options', 'DENY'"), 'Edge middleware must enforce X-Frame-Options: DENY on /moreinfo');

  const headersFile = fs.readFileSync(path.resolve(process.cwd(), 'public/_headers'), 'utf8');
  const moreinfoBlock = headersFile.slice(
    headersFile.indexOf('/moreinfo/*'),
    headersFile.indexOf('/admin/*')
  );
  assert.ok(moreinfoBlock.includes('X-Frame-Options: DENY'), '/moreinfo/* in _headers must set X-Frame-Options: DENY');
  assert.ok(moreinfoBlock.includes('Referrer-Policy: no-referrer'), '/moreinfo/* in _headers must set Referrer-Policy: no-referrer');
  assert.ok(moreinfoBlock.includes('Cross-Origin-Resource-Policy: same-origin'), '/moreinfo/* in _headers must set CORP same-origin');

  const edgeApiSrc = fs.readFileSync(path.resolve(process.cwd(), 'functions/api/[[catchall]].js'), 'utf8');
  assert.ok(edgeApiSrc.includes('REDACTED_EDGE_LINK_KEYS'), 'Cloudflare Edge catchall must strip all link keys');
  assert.ok(edgeApiSrc.includes("'raw_link'") && edgeApiSrc.includes("'direct_url'"), 'Cloudflare Edge catchall must strip raw_link/direct_url');
});

test('Public API sanitization: strips every raw and encrypted destination link field while keeping has_secure_link', () => {
  const rawApp = {
    id: 'app-1',
    name: 'Test App',
    slug: 'test-app',
    description_html: '<p>Safe description</p>',
    more_information_url: 'https://cdn.partner-downloads.net/secret-1.apk',
    download_url: 'https://cdn.partner-downloads.net/secret-2.apk',
    encrypted_link: 'U2FsdGVkX1+abc',
    encrypted_download_url: 'U2FsdGVkX1+def',
    encrypted_links: 'U2FsdGVkX1+ghi',
    link: 'https://cdn.partner-downloads.net/secret-3.apk',
    url: 'https://cdn.partner-downloads.net/secret-4.apk',
    raw_link: 'https://cdn.partner-downloads.net/secret-5.apk',
    direct_url: 'https://cdn.partner-downloads.net/secret-6.apk',
    apk_url: 'https://cdn.partner-downloads.net/secret-7.apk',
    mirror_url: 'https://cdn.partner-downloads.net/secret-8.apk',
    secure_link: 'https://cdn.partner-downloads.net/secret-9.apk',
    download_link: 'https://cdn.partner-downloads.net/secret-10.apk',
  };

  const sanitizedRich = sanitizeAppForPublicClient(rawApp, true);
  assert.equal(sanitizedRich.has_secure_link, true);
  assert.equal(sanitizedRich.link_configured, true);
  assert.equal(sanitizedRich.description_html, '<p>Safe description</p>');
  for (const key of PUBLIC_APP_REDACTED_LINK_KEYS) {
    assert.equal(Object.prototype.hasOwnProperty.call(sanitizedRich, key), false, `Must strip ${key}`);
  }
});

test('IP resolution: ignores spoofed CF-Connecting-IP without valid X-CF-Auth or CF-Ray', () => {
  const fakeReq = { ip: '203.0.113.9', socket: { remoteAddress: '203.0.113.9' } } as any;

  // No X_CF_AUTH_SECRET, no CF-Ray -> ignore attacker's CF-Connecting-IP
  const spoofedNoRay = resolveExpressClientIp(
    fakeReq,
    { 'cf-connecting-ip': '198.51.100.44' },
    {}
  );
  assert.equal(spoofedNoRay, '203.0.113.9');

  // With X_CF_AUTH_SECRET set, wrong X-CF-Auth -> ignore CF-Connecting-IP even if CF-Ray is forged
  const spoofedBadAuth = resolveExpressClientIp(
    fakeReq,
    {
      'cf-connecting-ip': '198.51.100.44',
      'cf-ray': '8a1b2c3d4e5f6789-BOM',
      'x-cf-auth': 'wrong-secret',
    },
    { X_CF_AUTH_SECRET: 'real-edge-secret' }
  );
  assert.equal(spoofedBadAuth, '203.0.113.9');

  // With X_CF_AUTH_SECRET set and exact matching X-CF-Auth -> trust CF-Connecting-IP
  const validAuth = resolveExpressClientIp(
    fakeReq,
    {
      'cf-connecting-ip': '49.36.99.10',
      'x-cf-auth': 'real-edge-secret',
    },
    { X_CF_AUTH_SECRET: 'real-edge-secret' }
  );
  assert.equal(validAuth, '49.36.99.10');

  // Without X_CF_AUTH_SECRET, valid 16-hex CF-Ray -> trust CF-Connecting-IP
  const validRay = resolveExpressClientIp(
    fakeReq,
    {
      'cf-connecting-ip': '49.36.99.11',
      'cf-ray': '8a1b2c3d4e5f6789-DEL',
    },
    {}
  );
  assert.equal(validRay, '49.36.99.11');
});

test('Gate cookies & G4-A: __Host-rd_did uses SameSite=Strict and blocks Desktop ANGLE/Mesa/D3D11 GPUs while allowing Samsung Xclipse', async () => {
  const minted = await mintDidCookie(TEST_ENV);
  assert.ok(minted && minted.setCookie.includes('SameSite=Strict'), 'DID cookie must enforce SameSite=Strict');

  for (const [idx, badGpu] of [
    'ANGLE (NVIDIA, NVIDIA Quadro P5000 Direct3D11 vs_5_0)',
    'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)',
    'ANGLE (Intel, Intel Arc A770)',
    'Mesa DRI Intel(R) Xe Graphics',
    'Google SwiftShader',
  ].entries()) {
    const { nonce } = await makeAgedNonce(`gpu-${idx}`, TEST_ENV.NONCE_HMAC_SECRET);
    const badSoft = JSON.stringify({ gl: 1, gpu: badGpu, mdl: 1, mp: [15, 15, 10], tp: [10], tx: [1, 1] });
    const res = await handleSessionClearance({
      method: 'POST',
      path: '/api/v1/app/session-clearance',
      headers: { 'user-agent': MOBILE_ANDROID_UA, host: 'portal.example.org' },
      rawBody: JSON.stringify({
        token: encodeToken(makeBaseToken(`gpu-${idx}`, nonce, { soft: badSoft })),
        cf: 'mock-cf-token',
      }),
      ip: `49.36.70.${idx + 1}`,
      adapter: 'cloudflare',
      env: TEST_ENV,
    });
    assert.equal(res.status, 404, `Desktop/software GPU must be blocked: ${badGpu}`);
  }

  // Genuine Samsung Xclipse mobile GPU must pass G4-A (reaches G6 and succeeds with mocked siteverify)
  const origFetch = globalThis.fetch;
  try {
    const { nonce, nid } = await makeAgedNonce('xclipse-app', TEST_ENV.NONCE_HMAC_SECRET);
    const hw = (await sha256HexServer(VALID_HARD)).slice(0, 24);
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          success: true,
          action: TURNSTILE_ACTION,
          hostname: 'portal.example.org',
          cdata: `xclipse-app_${nid}_${hw}`,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;
    const xclipseSoft = JSON.stringify({
      gl: 1,
      gpu: 'ANGLE (Samsung, Samsung Xclipse 920, OpenGL ES 3.2)',
      mdl: 1,
      mp: [127, 127, 23],
      tp: [10],
      tx: [1, 1],
    });
    const okRes = await handleSessionClearance({
      method: 'POST',
      path: '/api/v1/app/session-clearance',
      headers: { 'user-agent': MOBILE_ANDROID_UA, host: 'portal.example.org' },
      rawBody: JSON.stringify({
        token: encodeToken(makeBaseToken('xclipse-app', nonce, { soft: xclipseSoft })),
        cf: 'valid-turnstile-token',
      }),
      ip: '49.36.70.99',
      adapter: 'cloudflare',
      env: TEST_ENV,
    });
    assert.equal(okRes.status, 200);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('Client probe: exempts genuine iPadOS 13+ Safari touch device and catches ChromeDriver cdc_ & Desktop ANGLE GPUs', () => {
  const origWindow = (globalThis as any).window;
  const origNav = (globalThis as any).navigator;
  const origDoc = (globalThis as any).document;
  try {
    const setupEnv = (overrides: {
      ua: string;
      platform: string;
      maxTouchPoints: number;
      coarse: boolean;
      innerWidth: number;
      innerHeight: number;
      extraWin?: Record<string, unknown>;
    }) => {
      const winObj: Record<string, unknown> = {
        innerWidth: overrides.innerWidth,
        innerHeight: overrides.innerHeight,
        screen: { width: overrides.innerWidth, height: overrides.innerHeight },
        ontouchstart: overrides.maxTouchPoints > 0 ? null : undefined,
        matchMedia: (q: string) => ({
          matches: q.includes('coarse') ? overrides.coarse : false,
        }),
        ...(overrides.extraWin || {}),
      };
      if (overrides.maxTouchPoints === 0) delete winObj.ontouchstart;
      Object.defineProperty(globalThis, 'window', { value: winObj, configurable: true, writable: true });
      Object.defineProperty(globalThis, 'navigator', {
        value: {
          userAgent: overrides.ua,
          platform: overrides.platform,
          maxTouchPoints: overrides.maxTouchPoints,
          webdriver: false,
        },
        configurable: true,
        writable: true,
      });
      Object.defineProperty(globalThis, 'document', { value: {}, configurable: true, writable: true });
    };

    // 1. Genuine iPadOS 13+ Safari (Macintosh UA, MacIntel platform, coarse touch, 820x1180)
    setupEnv({
      ua: IPAD_DESKTOP_MODE_UA,
      platform: 'MacIntel',
      maxTouchPoints: 5,
      coarse: true,
      innerWidth: 820,
      innerHeight: 1180,
    });
    const ipadGate = inspectClientMobileGate('Apple GPU');
    assert.equal(ipadGate.failed, false, 'Genuine iPadOS 13+ touch Safari must pass client probe');

    // 2. ChromeDriver cdc_ artifact on spoofed Android phone
    setupEnv({
      ua: MOBILE_ANDROID_UA,
      platform: 'Linux armv8l',
      maxTouchPoints: 5,
      coarse: true,
      innerWidth: 412,
      innerHeight: 915,
      extraWin: { cdc_adoQpoasnfa76pfcZLmcfl_Array: [] },
    });
    const cdcGate = inspectClientMobileGate('Adreno (TM) 740');
    assert.equal(cdcGate.failed, true);
    assert.equal(cdcGate.hl, 1);

    // 3. Windows Direct3D11 / Microsoft Basic Render Driver GPU on spoofed Android UA
    setupEnv({
      ua: MOBILE_ANDROID_UA,
      platform: 'Linux armv8l',
      maxTouchPoints: 5,
      coarse: true,
      innerWidth: 412,
      innerHeight: 915,
    });
    const d3dGate = inspectClientMobileGate('ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)');
    assert.equal(d3dGate.failed, true);
    assert.equal(d3dGate.hl, 1);
  } finally {
    if (origWindow === undefined) delete (globalThis as any).window;
    else Object.defineProperty(globalThis, 'window', { value: origWindow, configurable: true, writable: true });
    if (origNav === undefined) delete (globalThis as any).navigator;
    else Object.defineProperty(globalThis, 'navigator', { value: origNav, configurable: true, writable: true });
    if (origDoc === undefined) delete (globalThis as any).document;
    else Object.defineProperty(globalThis, 'document', { value: origDoc, configurable: true, writable: true });
  }
});

test('Hydration isolation: optimizeInitialDataForRoute never leaks turnstile_site_key or link URLs on /moreinfo', () => {
  const targetApp = {
    id: '1',
    slug: 'demo-app',
    name: 'Demo App',
    more_information_url: 'https://cdn.partner-downloads.net/demo.apk',
    link: 'https://cdn.partner-downloads.net/demo2.apk',
    url: 'https://cdn.partner-downloads.net/demo3.apk',
  };
  const result = optimizeInitialDataForRoute(
    {
      apps: [targetApp],
      settings: {
        site_title: 'Portal',
        turnstile_site_key: '0x4AAAAAA_STALE_DB_KEY_0000',
        turnstile_secret_key: '0x4AAAAAA_SECRET_LEAK_000000000000',
      },
      news: [],
      videos: [],
    },
    '/moreinfo/demo-app',
    targetApp,
    null,
    null
  );

  assert.equal(Object.prototype.hasOwnProperty.call(result.settings, 'turnstile_site_key'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(result.settings, 'turnstile_secret_key'), false);
  assert.equal(result.apps.length, 1);
  assert.equal(result.apps[0].more_information_url, undefined);
  assert.equal(result.apps[0].link, undefined);
  assert.equal(result.apps[0].url, undefined);
});

test('Gate G6 & G1: prevents spoofed Host/X-Forwarded-Host: localhost or *.run.app from disabling Turnstile hostname check on production', async () => {
  const origFetch = globalThis.fetch;
  try {
    const hw = (await sha256HexServer(VALID_HARD)).slice(0, 24);

    // 1. Spoofed X-Forwarded-Host: localhost alongside real Host: portal.example.org must still verify Turnstile hostname
    const { nonce: n1, nid: nid1 } = await makeAgedNonce('spoof-xfh-app', TEST_ENV.NONCE_HMAC_SECRET);
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          success: true,
          action: TURNSTILE_ACTION,
          hostname: 'evil-domain.com',
          cdata: `spoof-xfh-app_${nid1}_${hw}`,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )) as typeof fetch;

    const spoofedXfhRes = await handleSessionClearance({
      method: 'POST',
      path: '/api/v1/app/session-clearance',
      headers: {
        'user-agent': MOBILE_ANDROID_UA,
        host: 'portal.example.org',
        'x-forwarded-host': 'localhost',
      },
      rawBody: JSON.stringify({
        token: encodeToken(makeBaseToken('spoof-xfh-app', n1)),
        cf: 'DUMMY.TOKEN.TEST',
      }),
      ip: '49.36.80.1',
      adapter: 'express',
      env: TEST_ENV,
    });
    assert.equal(spoofedXfhRes.status, 404, 'Spoofed X-Forwarded-Host: localhost must never accept DUMMY.TOKEN or bypass hostname');

    // 2. Spoofed Host: evil.run.app on a production server with PUBLIC_DOMAIN configured must still reject DUMMY.TOKEN & mismatched hostname
    const { nonce: n2 } = await makeAgedNonce('spoof-runapp', TEST_ENV.NONCE_HMAC_SECRET);
    const spoofedRunAppRes = await handleSessionClearance({
      method: 'POST',
      path: '/api/v1/app/session-clearance',
      headers: {
        'user-agent': MOBILE_ANDROID_UA,
        host: 'evil.run.app',
      },
      rawBody: JSON.stringify({
        token: encodeToken(makeBaseToken('spoof-runapp', n2)),
        cf: 'DUMMY.TOKEN.BYPASS',
      }),
      ip: '49.36.80.2',
      adapter: 'cloudflare',
      env: TEST_ENV,
    });
    assert.equal(spoofedRunAppRes.status, 404, 'Spoofed *.run.app Host on prod domain must reject DUMMY.TOKEN');

    // 3. Spoofed Host: localhost from external non-loopback IP on production Express must still reject DUMMY.TOKEN
    const { nonce: n3 } = await makeAgedNonce('spoof-local', TEST_ENV.NONCE_HMAC_SECRET);
    const spoofedLocalRes = await handleSessionClearance({
      method: 'POST',
      path: '/api/v1/app/session-clearance',
      headers: {
        'user-agent': MOBILE_ANDROID_UA,
        host: 'localhost:3000',
      },
      rawBody: JSON.stringify({
        token: encodeToken(makeBaseToken('spoof-local', n3)),
        cf: 'DUMMY.TOKEN.BYPASS',
      }),
      ip: '49.36.80.3',
      adapter: 'express',
      env: TEST_ENV,
    });
    assert.equal(spoofedLocalRes.status, 404, 'External Host: localhost on prod Express must reject DUMMY.TOKEN');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('Gate G2: fails closed with soft retry in both handleSessionInit and handleSessionClearance when Upstash Redis returns 503', async () => {
  const origFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () => new Response('Redis Down', { status: 503 })) as typeof fetch;
    const redisDownEnv = {
      ...TEST_ENV,
      UPSTASH_REDIS_REST_URL: 'https://redis.upstash.test',
      UPSTASH_REDIS_REST_TOKEN: 'secret-token',
    };

    const initOut = await handleSessionInit({
      method: 'POST',
      path: '/api/v1/app/session-init',
      headers: { 'user-agent': MOBILE_ANDROID_UA, host: 'portal.example.org' },
      rawBody: JSON.stringify({ appId: 'redis-g2-app' }),
      ip: '49.36.81.1',
      adapter: 'cloudflare',
      env: redisDownEnv,
    });
    assert.equal(initOut.status, 200);
    assert.deepEqual(JSON.parse(initOut.body), { status: 'retry' });

    const { nonce } = await makeAgedNonce('redis-g2-clear', TEST_ENV.NONCE_HMAC_SECRET);
    const clearOut = await handleSessionClearance({
      method: 'POST',
      path: '/api/v1/app/session-clearance',
      headers: { 'user-agent': MOBILE_ANDROID_UA, host: 'portal.example.org' },
      rawBody: JSON.stringify({
        token: encodeToken(makeBaseToken('redis-g2-clear', nonce)),
        cf: 'valid-turnstile-token',
      }),
      ip: '49.36.81.2',
      adapter: 'cloudflare',
      env: redisDownEnv,
    });
    assert.equal(clearOut.status, 200);
    assert.deepEqual(JSON.parse(clearOut.body), { status: 'retry' });
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('Round-3 Edge, Dev Middleware & Link Validation invariants hold cleanly', () => {
  assert.equal(isValidDestinationUrl('https://224.0.0.1/pkg.apk'), false);
  assert.equal(isValidDestinationUrl('https://[0:0:0:0:0:0:0:0]/pkg.apk'), false);

  const edgeApiSrc = fs.readFileSync(path.resolve(process.cwd(), 'functions/api/[[catchall]].js'), 'utf8');
  assert.ok(!edgeApiSrc.includes('...staticData,'), 'Edge /api/v1/public/backup-data must not spread raw staticData');
  assert.ok(
    edgeApiSrc.includes("const isAdminStatusRoute = url.pathname === '/api/v1/admin/firebase-status'"),
    'Edge firebase-status must separate unauthenticated public probes from admin writes'
  );

  const communitySrc = fs.readFileSync(path.resolve(process.cwd(), 'src/server/routes/communityRoutes.ts'), 'utf8');
  assert.ok(
    communitySrc.includes("const isAdminHealthRoute = req.path === '/api/v1/admin/community/health/ping'"),
    'Community health ping must omit project/database IDs on public route'
  );

  const viteSrc = fs.readFileSync(path.resolve(process.cwd(), 'vite.config.ts'), 'utf8');
  assert.ok(viteSrc.includes('REDACTED_DEV_LINK_KEYS'), 'Vite dev middleware must strip all 13 link fields');

  const gatewaySrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/GatewayPage.tsx'), 'utf8');
  assert.ok(!gatewaySrc.includes('/api/v1/public/data'), 'GatewayPage must not call dead /api/v1/public/data route');
  assert.ok(!gatewaySrc.includes('mockSettings?.turnstile_site_key'), 'GatewayPage must not re-fetch settings for stripped turnstile_site_key');
});


