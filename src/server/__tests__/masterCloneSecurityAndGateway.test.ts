import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { ensureRuntimeSecrets } from '../security/runtimeSecrets';
import { evaluateGateG1, type GateRequestContext } from '../security/gateCore';
import { encryptAesGcmV2 } from '../crypto';
import {
  clearAllRamVaultLinks,
  invalidateNodeDiskVaultCache,
  resolveDestinationUrl,
} from '../services/linkService';
import { optimizeInitialDataForRoute } from '../../seo/initialDataOptimizer';
import { safeHtml, structureHtmlFragment } from '../../lib/safeHtmlPublic';
import { sanitizeHtml } from '../../seo/renderers/common';
import { secureStorage } from '../../lib/secureStorage';

function makeMobileTunnelCtx(
  overrides: Partial<GateRequestContext> & { headers?: Record<string, string | undefined> } = {}
): GateRequestContext {
  return {
    adapter: 'express',
    method: 'POST',
    path: '/api/v1/app/session-init',
    ip: '127.0.0.1',
    rawBody: '',
    env: {
      NODE_ENV: 'production',
      PUBLIC_DOMAIN: 'https://allyonogame.com',
      DID_HMAC_SECRET: 'a'.repeat(64),
      NONCE_HMAC_SECRET: 'b'.repeat(64),
    },
    headers: {
      host: '127.0.0.1:3000',
      'x-forwarded-host': 'allyonogame.com',
      origin: 'https://allyonogame.com',
      'sec-fetch-site': 'same-origin',
      'sec-fetch-mode': 'cors',
      'user-agent':
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.6478.122 Mobile Safari/537.36',
      'sec-ch-ua': '"Chromium";v="126", "Google Chrome";v="126"',
      'sec-ch-ua-mobile': '?1',
      'sec-ch-ua-platform': '"Android"',
      'accept-language': 'en-IN,en;q=0.9',
      ...(overrides.headers || {}),
    },
    ...(overrides.adapter ? { adapter: overrides.adapter } : {}),
    ...(overrides.ip ? { ip: overrides.ip } : {}),
    ...(overrides.env ? { env: overrides.env } : {}),
  };
}

test('ensureRuntimeSecrets generates persistent 256-bit secrets without overriding explicit env vars', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'master-clone-secrets-'));
  try {
    const firstEnv: Record<string, string | undefined> = { NODE_ENV: 'production' };
    const r1 = ensureRuntimeSecrets({ dataDir: tmpDir, env: firstEnv });
    assert.equal(r1.persisted, true);
    assert.equal(r1.hydrated.length, 4);
    assert.ok((firstEnv.DID_HMAC_SECRET || '').length === 64);
    assert.ok((firstEnv.NONCE_HMAC_SECRET || '').length === 64);
    assert.ok((firstEnv.AES_KEY || '').length === 64);
    assert.ok((firstEnv.AES_SECRET || '').length === 64);

    // File permissions should be 0600 on POSIX
    const mode = fs.statSync(r1.filePath).mode & 0o777;
    assert.equal(mode, 0o600);

    // Reloading on restart recovers the exact same secrets without rewriting
    const secondEnv: Record<string, string | undefined> = { NODE_ENV: 'production' };
    const r2 = ensureRuntimeSecrets({ dataDir: tmpDir, env: secondEnv });
    assert.equal(r2.persisted, false);
    assert.equal(secondEnv.DID_HMAC_SECRET, firstEnv.DID_HMAC_SECRET);
    assert.equal(secondEnv.NONCE_HMAC_SECRET, firstEnv.NONCE_HMAC_SECRET);
    assert.equal(secondEnv.AES_KEY, firstEnv.AES_KEY);
    assert.equal(secondEnv.AES_SECRET, firstEnv.AES_SECRET);

    // Explicit env vars & GATE_SIGNING_SECRET are NEVER overridden
    const explicitEnv: Record<string, string | undefined> = {
      GATE_SIGNING_SECRET: 'g'.repeat(48),
      AES_KEY: 'k'.repeat(48),
    };
    const r3 = ensureRuntimeSecrets({ dataDir: tmpDir, env: explicitEnv });
    assert.equal(explicitEnv.GATE_SIGNING_SECRET, 'g'.repeat(48));
    assert.equal(explicitEnv.DID_HMAC_SECRET, undefined);
    assert.equal(explicitEnv.NONCE_HMAC_SECRET, undefined);
    assert.equal(explicitEnv.AES_KEY, 'k'.repeat(48));
    assert.equal(explicitEnv.AES_SECRET, firstEnv.AES_SECRET);
    assert.deepEqual(r3.hydrated, ['AES_SECRET']);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Gate G1 handles Cloudflare Tunnel loopback/IPv6/container hosts while blocking X-Forwarded-Host downgrade spoofing', () => {
  // 1. IPv4 loopback Host behind cloudflared tunnel
  const ipv4Tunnel = evaluateGateG1(makeMobileTunnelCtx({ headers: { host: '127.0.0.1:3000' } }));
  assert.equal(ipv4Tunnel.pass, true);

  // 2. IPv6 [::1]:3000 Host behind cloudflared tunnel (previously broke on .split(":")[0])
  const ipv6Tunnel = evaluateGateG1(makeMobileTunnelCtx({ headers: { host: '[::1]:3000' } }));
  assert.equal(ipv6Tunnel.pass, true);

  // 3. Single-label Docker container Host (app:3000) behind cloudflared tunnel
  const dockerTunnel = evaluateGateG1(makeMobileTunnelCtx({ headers: { host: 'app:3000' } }));
  assert.equal(dockerTunnel.pass, true);

  // 4. Spoofed X-Forwarded-Host: localhost on real public Host must NEVER downgrade Host
  const spoofedDowngrade = evaluateGateG1(
    makeMobileTunnelCtx({
      ip: '203.0.113.42',
      headers: {
        host: 'allyonogame.com',
        'x-forwarded-host': 'localhost',
        origin: 'https://localhost',
      },
    })
  );
  assert.equal(spoofedDowngrade.pass, false);
  if (!spoofedDowngrade.pass) {
    assert.equal(spoofedDowngrade.reason, 'origin_mismatch');
  }
});

test('linkService resolves live encrypted .data/runtimeVault.json and .data/adminStore.json across restarts without Firestore reads', async () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'master-clone-vault-'));
  const dataDir = path.join(tmpRoot, '.data');
  fs.mkdirSync(dataDir, { recursive: true });

  const aesKey = 'v'.repeat(64);
  const testEnv: Record<string, string | undefined> = {
    NODE_ENV: 'production',
    AES_KEY: aesKey,
    RUNTIME_VAULT_CWD: tmpRoot,
    PUBLIC_DOMAIN: 'https://allyonogame.com',
  };

  try {
    clearAllRamVaultLinks();
    invalidateNodeDiskVaultCache();

    // 1. Encrypted runtimeVault.json resolution
    const cipher = await encryptAesGcmV2(
      JSON.stringify({ 'spin-dost': 'https://cdn.partner-downloads.example/spin-dost.apk' }),
      testEnv
    );
    assert.ok(cipher && cipher.startsWith('v2.'));
    fs.writeFileSync(
      path.join(dataDir, 'runtimeVault.json'),
      JSON.stringify({ ciphertext: cipher, count: 1 }),
      'utf8'
    );

    const res1 = await resolveDestinationUrl('spin-dost', testEnv);
    assert.equal(res1.url, 'https://cdn.partner-downloads.example/spin-dost.apk');
    assert.equal(res1.tier, 'T1_VAULT');

    // 2. adminStore.json fallback (public app resolves; sync_to_public:false draft is excluded)
    clearAllRamVaultLinks();
    invalidateNodeDiskVaultCache();
    fs.unlinkSync(path.join(dataDir, 'runtimeVault.json'));
    fs.writeFileSync(
      path.join(dataDir, 'adminStore.json'),
      JSON.stringify({
        apps: [
          {
            id: 'app-live-1',
            slug: 'live-game',
            sync_to_public: true,
            more_information_url: 'https://cdn.partner-downloads.example/live-game.apk',
          },
          {
            id: 'app-draft-2',
            slug: 'secret-draft',
            sync_to_public: false,
            more_information_url: 'https://cdn.partner-downloads.example/draft.apk',
          },
        ],
      }),
      'utf8'
    );

    const resLive = await resolveDestinationUrl('live-game', testEnv);
    assert.equal(resLive.url, 'https://cdn.partner-downloads.example/live-game.apk');

    const resDraft = await resolveDestinationUrl('secret-draft', testEnv);
    assert.equal(resDraft.url, null);
  } finally {
    clearAllRamVaultLinks();
    invalidateNodeDiskVaultCache();
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test('optimizeInitialDataForRoute never leaks drafts, download URLs, or secrets on unauthenticated admin/login SSR paths', () => {
  const sensitiveDataset = {
    apps: [
      {
        id: '1',
        slug: 'draft-app',
        name: 'Internal Draft',
        sync_to_public: false,
        more_information_url: 'https://secret.example/internal.apk',
      },
    ],
    settings: {
      site_title: 'Test Site',
      turnstile_secret_key: '0x4SECRET_KEY_VALUE_1234567890123456',
      cloudinary_api_secret: 'cloud_secret_value',
      gemini_api_key: 'AIzaSyFakeKey12345678901234567890',
    },
    news: [{ id: 'n1', title: 'Draft News', sync_to_public: false }],
    videos: [{ id: 'v1', title: 'Draft Video', sync_to_public: false }],
    developers: [{ name: 'Internal Dev' }],
  };

  for (const adminPath of ['/admin', '/admin/dashboard', '/masterworld', '/login']) {
    const out = optimizeInitialDataForRoute(sensitiveDataset, adminPath, null, null, null);
    assert.deepEqual(out, {
      apps: [],
      settings: {},
      news: [],
      videos: [],
      developers: [],
    });
    const serialized = JSON.stringify(out);
    assert.equal(serialized.includes('turnstile_secret_key'), false);
    assert.equal(serialized.includes('cloudinary_api_secret'), false);
    assert.equal(serialized.includes('more_information_url'), false);
    assert.equal(serialized.includes('Internal Draft'), false);
  }
});

test('HTML sanitizers strip style/use/base/xlink:href and obfuscated dangerous URL schemes while enforcing rel=noopener noreferrer', () => {
  const maliciousPayload = `
    <style>body { background: url(https://evil.example/leak); }</style>
    <svg><use xlink:href="https://evil.example/xss.svg#payload"></use></svg>
    <base href="https://evil.example/">
    <a href="jav\tascript:alert(1)" onclick="alert(2)">Bad Link</a>
    <img src="data:image/svg+xml,<svg onload=alert(1)>" onerror="alert(3)" />
    <a href="https://trusted.example/docs">Trusted Docs</a>
  `;

  const outClient = safeHtml(maliciousPayload);
  assert.equal(/<style\b/i.test(outClient), false);
  assert.equal(/<use\b/i.test(outClient), false);
  assert.equal(/<base\b/i.test(outClient), false);
  assert.equal(/xlink:href/i.test(outClient), false);
  assert.equal(/onclick=/i.test(outClient), false);
  assert.equal(/onerror=/i.test(outClient), false);
  assert.equal(/javascript:/i.test(outClient), false);
  assert.equal(/data:image\/svg\+xml/i.test(outClient), false);
  assert.ok(outClient.includes('rel="noopener noreferrer"'));

  const outSsr = sanitizeHtml(maliciousPayload);
  assert.equal(/<style\b/i.test(outSsr), false);
  assert.equal(/<use\b/i.test(outSsr), false);
  assert.equal(/<base\b/i.test(outSsr), false);
  assert.equal(/xlink:href/i.test(outSsr), false);
  assert.equal(/onclick=/i.test(outSsr), false);
  assert.equal(/javascript:/i.test(outSsr), false);
  assert.equal(/data:image\/svg\+xml/i.test(outSsr), false);

  const structured = structureHtmlFragment('<style>body{display:none}</style><p>Safe text</p>');
  assert.equal(/<style\b/i.test(structured), false);
  assert.ok(structured.includes('Safe text'));
});

test('secureStorage fails closed without an explicit encryption key and has no hardcoded default key', async () => {
  const encrypted = await secureStorage.encryptPayload({ secret: 'top' });
  assert.equal(encrypted, '');
  const decrypted = await secureStorage.decryptPayload('ZmFrZQ==');
  assert.equal(decrypted, null);

  const src = fs.readFileSync(path.join(process.cwd(), 'src/lib/secureStorage.ts'), 'utf8');
  assert.equal(src.includes('default-secure-key-123'), false);
});

test('Static security invariants: no unauthenticated backup-data-full, no plaintext secrets in localStorage/API, hardened vite dev middleware', () => {
  const root = process.cwd();
  const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');

  const publicApiSrc = read('src/server/routes/publicApiRoutes.ts');
  assert.equal(publicApiSrc.includes('/api/v1/public/backup-data-full'), false);

  const adminVaultSrc = read('src/server/routes/adminVaultRoutes.ts');
  assert.ok(adminVaultSrc.includes('/api/v1/admin/backup-data-full'));
  assert.ok(adminVaultSrc.includes('runtimeVault.json'));

  const communitySrc = read('src/server/routes/communityRoutes.ts');
  assert.ok(communitySrc.includes('apiKey: _redactedKey'));

  const gitSyncRouteSrc = read('src/server/routes/githubSyncRoutes.ts');
  assert.ok(gitSyncRouteSrc.includes('hasToken: Boolean(rawToken)'));
  assert.ok(gitSyncRouteSrc.includes("token: ''"));
  assert.equal(gitSyncRouteSrc.includes("'https://example.com'"), false);

  const edgeApiSrc = read('functions/api/[[catchall]].js');
  assert.ok(edgeApiSrc.includes('hasToken: Boolean(envToken)'));

  const tabContentSrc = read('src/components/admin/AdminTabContent.tsx');
  assert.equal(tabContentSrc.includes('api_secret: updatedSettings.cloudinary_api_secret'), false);

  const viteSrc = read('vite.config.ts');
  assert.equal(viteSrc.includes('token.length > 20'), false);
  assert.ok(viteSrc.includes('adm_dev_v1.'));
  assert.ok(viteSrc.includes('isValidDevAdminRequest'));
  assert.ok(viteSrc.includes('isSafeDevExternalUrl'));
  assert.ok(viteSrc.includes('isDevPublicReady'));

  const serverSrc = read('server.ts');
  assert.ok(serverSrc.includes('ensureRuntimeSecrets()'));
  assert.ok(serverSrc.includes('__CF_EDGE_TURNSTILE_SITE_KEY__'));

  const robotsSrc = read('public/robots.txt');
  assert.equal(robotsSrc.includes('https://example.com'), false);
});
