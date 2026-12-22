import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TRAILING_SLASH,
  normalizeOrigin,
  upgradeUrlToHttps,
  normalizePathname,
  hasNonCanonicalUrlPath,
  sanitizeSlug,
  normalizeUrlSlugSegment,
  buildCanonicalPath,
  buildCanonicalUrl,
  buildRedirectLocation,
} from './urlNormalizer';
import { compileCanonicalApp, compileCanonicalNews } from './githubSync';
import { generateAllSitemaps } from './sitemapGenerator';
// @ts-ignore - JS Cloudflare Pages middleware module
import { onRequest } from '../../functions/_middleware.js';

test('urlNormalizer enforces global no-trailing-slash constant', () => {
  assert.equal(TRAILING_SLASH, false);
});

test('normalizeOrigin strips www/admin/trailing slashes and upgrades non-local http to https', () => {
  assert.equal(normalizeOrigin('http://www.brand.test/'), 'https://brand.test');
  assert.equal(normalizeOrigin('https://admin.brand.test///'), 'https://brand.test');
  assert.equal(normalizeOrigin('http://masterworld.brand.test'), 'https://brand.test');
  assert.equal(normalizeOrigin('brand.test/'), 'https://brand.test');
  assert.equal(normalizeOrigin('http://localhost:3000/'), 'http://localhost:3000');
  assert.equal(normalizeOrigin('http://127.0.0.1:8788/'), 'http://127.0.0.1:8788');
  assert.equal(normalizeOrigin(''), '');
});

test('upgradeUrlToHttps upgrades external http URLs while preserving localhost', () => {
  assert.equal(upgradeUrlToHttps('http://cdn.brand.test/icon.png'), 'https://cdn.brand.test/icon.png');
  assert.equal(upgradeUrlToHttps('https://cdn.brand.test/icon.png'), 'https://cdn.brand.test/icon.png');
  assert.equal(upgradeUrlToHttps('http://localhost:3000/img.png'), 'http://localhost:3000/img.png');
  assert.equal(upgradeUrlToHttps('http://127.0.0.1:3000/img.png'), 'http://127.0.0.1:3000/img.png');
});

test('normalizePathname collapses slashes and strips all trailing slashes except root /', () => {
  assert.equal(normalizePathname('/'), '/');
  assert.equal(normalizePathname('///'), '/');
  assert.equal(normalizePathname(''), '/');
  assert.equal(normalizePathname('/app/demo-app/'), '/app/demo-app');
  assert.equal(normalizePathname('/app/demo-app///'), '/app/demo-app');
  assert.equal(normalizePathname('//app//demo-app/?ref=1#top'), '/app/demo-app');
  assert.equal(normalizePathname('app/demo-app/'), '/app/demo-app');
});

test('hasNonCanonicalUrlPath detects duplicate and trailing slashes accurately', () => {
  assert.equal(hasNonCanonicalUrlPath('/'), false);
  assert.equal(hasNonCanonicalUrlPath('/app/demo'), false);
  assert.equal(hasNonCanonicalUrlPath('/app/demo/'), true);
  assert.equal(hasNonCanonicalUrlPath('/app/demo///'), true);
  assert.equal(hasNonCanonicalUrlPath('//app/demo'), true);
  assert.equal(hasNonCanonicalUrlPath('/news//article'), true);
});

test('sanitizeSlug and normalizeUrlSlugSegment eliminate leading/trailing/internal slashes', () => {
  assert.equal(sanitizeSlug('/Turbo VPN & Tools/'), 'turbo-vpn-and-tools');
  assert.equal(sanitizeSlug('My//App___2026///'), 'my-app-2026');
  assert.equal(normalizeUrlSlugSegment('/My_App.v2//Test/'), 'my_app.v2-test');
  assert.equal(normalizeUrlSlugSegment('  Demo App/ '), 'demo-app');
  assert.equal(buildCanonicalPath('app', '/My App/'), '/app/my-app');
  assert.equal(buildCanonicalPath('news', '//Release Notes/'), '/news/release-notes');
  assert.equal(buildCanonicalPath('video', '/Guide/1/'), '/videos/guide-1');
  assert.equal(buildCanonicalPath('category', '/Action & RPG/'), '/category/action-and-rpg');
});

test('buildCanonicalUrl strips multiple trailing slashes, query, hash, and keeps root /', () => {
  assert.equal(
    buildCanonicalUrl({ origin: 'https://www.brand.test/', fallbackPath: '/' }),
    'https://brand.test/'
  );
  assert.equal(
    buildCanonicalUrl({
      rawUrl: 'http://www.brand.test//app//demo///?utm=1#sec',
      origin: 'https://brand.test',
    }),
    'https://brand.test/app/demo'
  );
  assert.equal(
    buildCanonicalUrl({
      rawUrl: '/app/demo///',
      origin: 'https://brand.test/',
    }),
    'https://brand.test/app/demo'
  );
  assert.equal(
    buildCanonicalUrl({
      rawUrl: 'http://brand.test/news/hello//',
    }),
    'https://brand.test/news/hello'
  );
});

test('buildRedirectLocation computes single-hop 301 canonical targets', () => {
  assert.equal(
    buildRedirectLocation('http://www.brand.test//app//demo///?ref=1'),
    'https://brand.test/app/demo?ref=1'
  );
  assert.equal(buildRedirectLocation('https://brand.test/app/demo'), null);
  assert.equal(buildRedirectLocation('https://brand.test/'), null);
  assert.equal(
    buildRedirectLocation('https://brand.test/api/v1/test/'),
    null
  );
  assert.equal(
    buildRedirectLocation('http://localhost:3000/about/'),
    'http://localhost:3000/about'
  );
});

test('compileCanonicalApp and compileCanonicalNews strip slashes from slugs', () => {
  const app = compileCanonicalApp({
    id: 'a1',
    name: 'Demo App',
    slug: '/Demo/App///',
    sync_to_public: true,
  });
  assert.equal(app.slug, 'demo-app');
  assert.equal(app.canonical_url.endsWith('/'), false);

  const news = compileCanonicalNews({
    id: 'n1',
    title: 'Demo News',
    slug: '//Demo/News///',
    sync_to_public: true,
  });
  assert.equal(news.slug, 'demo-news');
  assert.equal(news.canonical_url.endsWith('/'), false);
});

test('generateAllSitemaps emits zero trailing slashes on non-root <loc> entries and preserves root /', () => {
  const sitemaps = generateAllSitemaps(
    {
      settings: {
        site_title: 'Brand',
        site_domain: 'https://www.brand.test/',
      },
      apps: [
        {
          id: 'app-1',
          name: 'Alpha App',
          slug: '/Alpha/App///',
          category: 'Games',
          sync_to_public: true,
          updated_at: '2026-10-01T00:00:00.000Z',
        },
      ],
      news: [
        {
          id: 'news-1',
          title: 'Alpha News',
          slug: '/Alpha/News///',
          sync_to_public: true,
          published_at: '2026-10-01T00:00:00.000Z',
        },
      ],
      videos: [
        {
          id: 'vid-1',
          title: 'Alpha Video',
          slug: '/Alpha/Video///',
          youtube_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
          sync_to_public: true,
          created_at: '2026-10-01T00:00:00.000Z',
        },
      ],
    },
    'https://www.brand.test/'
  );

  for (const [name, xml] of Object.entries(sitemaps)) {
    const locs = [...String(xml).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    for (const loc of locs) {
      const parsed = new URL(loc);
      assert.equal(parsed.protocol, 'https:', `${name}: expected https for ${loc}`);
      assert.equal(parsed.hostname, 'brand.test', `${name}: expected non-www for ${loc}`);
      if (parsed.pathname !== '/') {
        assert.equal(
          parsed.pathname.endsWith('/'),
          false,
          `${name}: non-root <loc> must not end with trailing slash: ${loc}`
        );
      }
      assert.equal(
        parsed.pathname.includes('//'),
        false,
        `${name}: <loc> must not contain duplicate slashes: ${loc}`
      );
    }
  }
});

test('functions/_middleware.js performs single-hop 301 canonicalization and serves clean URLs with Link canonical', async () => {
  const makeContext = (url: string, method = 'GET') => ({
    request: new Request(url, { method }),
    env: {},
    next: async () =>
      new Response('<!doctype html><html><head><title>OK</title></head><body>OK</body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html; charset=utf-8' },
      }),
    waitUntil: () => {},
  });

  // 1. Trailing slash -> 301 without trailing slash
  const r1 = await onRequest(makeContext('https://brand.test/app/demo/'));
  assert.equal(r1.status, 301);
  assert.equal(r1.headers.get('Location'), 'https://brand.test/app/demo');

  // 2. http + www + duplicate slashes + trailing slash + query -> single-hop 301
  const r2 = await onRequest(makeContext('http://www.brand.test//news//hello///?ref=1'));
  assert.equal(r2.status, 301);
  assert.equal(r2.headers.get('Location'), 'https://brand.test/news/hello?ref=1');

  // 3. Private /moreinfo/ redirect includes noindex & no-store
  const r3 = await onRequest(makeContext('https://brand.test/moreinfo/demo/'));
  assert.equal(r3.status, 301);
  assert.equal(r3.headers.get('Location'), 'https://brand.test/moreinfo/demo');
  assert.match(r3.headers.get('X-Robots-Tag') || '', /noindex/i);
  assert.match(r3.headers.get('Cache-Control') || '', /no-store/i);

  // 4. Clean non-root URL passes through with 200 and matching canonical Link header
  const r4 = await onRequest(makeContext('https://brand.test/app/demo'));
  assert.equal(r4.status, 200);
  const linkHeader = r4.headers.get('Link') || '';
  assert.match(linkHeader, /<https:\/\/brand\.test\/app\/demo>;\s*rel="canonical"/i);

  // 5. Root '/' passes through cleanly with 200 (never redirected)
  const r5 = await onRequest(makeContext('https://brand.test/'));
  assert.equal(r5.status, 200);
});
