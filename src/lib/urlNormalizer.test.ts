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
import { injectSeoTags } from '../seoHelper';
import { buildJsonLdSchema } from '../seo/schemaBuilder';
import { renderHome } from '../seo/renderers/homeRenderer';
import { renderAppDetails } from '../seo/renderers/appDetailsRenderer';
import { renderNewsList } from '../seo/renderers/newsRenderer';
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

test('functions/_middleware.js recovers valid clean URLs from Firestore on 404, single-hop redirects aliases, and preserves real 404s', async () => {
  const originalFetch = globalThis.fetch;
  delete (globalThis as any).__EDGE_MW_CATALOG_CACHE__;
  delete (globalThis as any).__EDGE_MW_SETTINGS_CACHE__;

  const MOCK_TEMPLATE = '<!doctype html><html><head><title>Placeholder</title><!--INITIAL_DATA_SCRIPT--></head><body><div id="root"></div></body></html>';
  const MOCK_404 = '<!doctype html><html><head><title>404 - Page Not Found</title></head><body><main class="card"><h1>404</h1></main></body></html>';

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const u = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (u.includes('/documents/store_data/settings') || u.includes('/documents/store_data/public_settings')) {
      return new Response(
        JSON.stringify({
          fields: {
            site_title: { stringValue: 'Master Directory' },
            seo_description: { stringValue: 'Curated mobile directory.' },
            turnstile_secret_key: { stringValue: 'SECRET_MUST_NOT_LEAK' },
            categories: { arrayValue: { values: [{ stringValue: 'Card Games' }] } },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (u.includes('/documents/store_data/apps_meta')) {
      return new Response(
        JSON.stringify({ fields: { numChunks: { integerValue: '4' } } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (u.includes('/documents/store_data/apps_chunk_0')) {
      return new Response(
        JSON.stringify({
          fields: {
            items: {
              arrayValue: {
                values: [
                  {
                    mapValue: {
                      fields: {
                        id: { stringValue: 'boss-rummy-id' },
                        slug: { stringValue: 'boss-rummy' },
                        name: { stringValue: 'Boss Rummy' },
                        category: { stringValue: 'Card Games' },
                        serial_number: { integerValue: '45' },
                        seo_title: { stringValue: 'Boss Rummy Download' },
                        seo_description: { stringValue: 'Verified listing for Boss Rummy.' },
                        download_url: { stringValue: 'https://private.cdn.test/boss-rummy.apk' },
                        sync_to_public: { booleanValue: true },
                      },
                    },
                  },
                ],
              },
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (u.includes('/documents/store_data/apps_chunk_3')) {
      return new Response(
        JSON.stringify({
          fields: {
            items: {
              arrayValue: {
                values: [
                  {
                    mapValue: {
                      fields: {
                        id: { stringValue: 'chunk3-app' },
                        slug: { stringValue: 'deep-chunk-app' },
                        name: { stringValue: 'Deep Chunk App' },
                        category: { stringValue: 'Games' },
                        sync_to_public: { booleanValue: true },
                      },
                    },
                  },
                ],
              },
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(JSON.stringify({ error: { code: 404 } }), { status: 404 });
  }) as typeof fetch;

  try {
    const mockEnv = {
      VITE_FIREBASE_PROJECT_ID: 'demo-proj',
      VITE_FIREBASE_API_KEY: 'demo-key',
      ASSETS: {
        fetch: async (req: Request) => {
          const p = new URL(req.url).pathname;
          if (p === '/template.html') {
            return new Response(MOCK_TEMPLATE, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
          }
          return new Response(MOCK_404, { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        },
      },
    };

    const runMw = (url: string) =>
      onRequest({
        request: new Request(url, { method: 'GET' }),
        env: mockEnv,
        next: async () => new Response(MOCK_404, { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } }),
        waitUntil: () => {},
      });

    // 1. Refreshing valid clean URL without flat .html recovers 200 OK with full canonical & redacted INITIAL_DATA
    const recApp = await runMw('https://brand.test/app/boss-rummy');
    assert.equal(recApp.status, 200);
    assert.equal(recApp.headers.get('Link'), '<https://brand.test/app/boss-rummy>; rel="canonical"');
    const recAppHtml = await recApp.text();
    assert.match(recAppHtml, /<title>Boss Rummy Download<\/title>/);
    assert.match(recAppHtml, /rel="canonical" href="https:\/\/brand\.test\/app\/boss-rummy"/);
    assert.equal(recAppHtml.includes('private.cdn.test'), false);
    assert.equal(recAppHtml.includes('SECRET_MUST_NOT_LEAK'), false);
    assert.ok(recAppHtml.includes('deep-chunk-app') || recAppHtml.includes('boss-rummy'));

    // 2. Chunk 3 app also recovers 200 OK (multi-chunk Firestore read works)
    const recChunk3 = await runMw('https://brand.test/app/deep-chunk-app');
    assert.equal(recChunk3.status, 200);

    // 3. Uppercase / underscore / serial_number -> single-hop 301 to canonical /app/boss-rummy
    const rCase = await runMw('https://brand.test/app/Boss-Rummy');
    assert.equal(rCase.status, 301);
    assert.equal(rCase.headers.get('Location'), 'https://brand.test/app/boss-rummy');

    const rUnderscore = await runMw('https://brand.test/app/boss_rummy');
    assert.equal(rUnderscore.status, 301);
    assert.equal(rUnderscore.headers.get('Location'), 'https://brand.test/app/boss-rummy');

    const rSerial = await runMw('https://brand.test/app/45');
    assert.equal(rSerial.status, 301);
    assert.equal(rSerial.headers.get('Location'), 'https://brand.test/app/boss-rummy');

    // 4. Legacy /apps/ + trailing slash -> single-hop 301 straight to /app/boss-rummy
    const rLegacyApps = await runMw('https://brand.test/apps/Boss-Rummy/');
    assert.equal(rLegacyApps.status, 301);
    assert.equal(rLegacyApps.headers.get('Location'), 'https://brand.test/app/boss-rummy');

    // 5. Root slug /boss-rummy -> 301 to /app/boss-rummy
    const rRootSlug = await runMw('https://brand.test/boss-rummy');
    assert.equal(rRootSlug.status, 301);
    assert.equal(rRootSlug.headers.get('Location'), 'https://brand.test/app/boss-rummy');

    // 6. Core static & category routes recover cleanly on 404
    const recCats = await runMw('https://brand.test/categories');
    assert.equal(recCats.status, 200);
    const recCat = await runMw('https://brand.test/category/card-games');
    assert.equal(recCat.status, 200);

    // 7. Genuine bogus/deleted URLs still return real HTTP 404 + strict noindex
    const real404 = await runMw('https://brand.test/app/nonexistent-bogus-999');
    assert.equal(real404.status, 404);
    assert.match(real404.headers.get('X-Robots-Tag') || '', /noindex/i);
  } finally {
    delete (globalThis as any).__EDGE_MW_CATALOG_CACHE__;
    delete (globalThis as any).__EDGE_MW_SETTINGS_CACHE__;
    globalThis.fetch = originalFetch;
  }
});

test('functions/api/[[catchall]].js loads Firestore chunk 3+ apps even when staticData exists and normalizes /api/v1/public/app lookup', async () => {
  const originalFetch = globalThis.fetch;
  delete (globalThis as any).__EDGE_PUBLIC_CATALOG_CACHE__;

  const { onRequest: apiOnRequest } = await import('../../functions/api/[[catchall]].js');

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const u = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (u.includes('/documents/store_data/apps_meta')) {
      return new Response(
        JSON.stringify({ fields: { numChunks: { integerValue: '4' } } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (u.includes('/documents/store_data/apps_chunk_3')) {
      return new Response(
        JSON.stringify({
          fields: {
            items: {
              arrayValue: {
                values: [
                  {
                    mapValue: {
                      fields: {
                        id: { stringValue: 'chunk3-only' },
                        slug: { stringValue: 'boss-rummy' },
                        name: { stringValue: 'Boss Rummy' },
                        download_url: { stringValue: 'https://secret.cdn.test/file.apk' },
                        sync_to_public: { booleanValue: true },
                      },
                    },
                  },
                ],
              },
            },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (u.includes('/documents/store_data/')) {
      return new Response(JSON.stringify({ error: { code: 404 } }), { status: 404 });
    }
    return new Response('{}', { status: 404 });
  }) as typeof fetch;

  try {
    const res = await apiOnRequest({
      request: new Request('https://brand.test/api/v1/public/app/Boss-Rummy', { method: 'GET' }),
      env: {
        VITE_FIREBASE_PROJECT_ID: 'demo-proj',
        VITE_FIREBASE_API_KEY: 'demo-key',
      },
      next: async () => new Response('Not Found', { status: 404 }),
      waitUntil: () => {},
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as any;
    assert.equal(body.status, 'OK');
    assert.equal(body.app.slug, 'boss-rummy');
    assert.equal(body.app.has_secure_link, true);
    assert.equal(body.app.download_url, undefined);
  } finally {
    delete (globalThis as any).__EDGE_PUBLIC_CATALOG_CACHE__;
    globalThis.fetch = originalFetch;
  }
});

test('functions/_middleware.js heals HTML-as-XML, stale sitemaps, trailing slashes, category & slugs, empty catalogs, and .xml.gz archives', async () => {
  const originalFetch = globalThis.fetch;
  delete (globalThis as any).__EDGE_MW_CATALOG_CACHE__;
  delete (globalThis as any).__EDGE_MW_SETTINGS_CACHE__;

  const gzipText = async (txt: string): Promise<ArrayBuffer> => {
    const cs = new CompressionStream('gzip');
    const stream = new Response(txt).body!.pipeThrough(cs);
    return await new Response(stream).arrayBuffer();
  };

  const gunzipResponse = async (res: Response): Promise<string> => {
    const ds = new DecompressionStream('gzip');
    const stream = res.body!.pipeThrough(ds);
    return await new Response(stream).text();
  };

  let mockAppsPayload: any[] = [
    {
      mapValue: {
        fields: {
          id: { stringValue: 'app-1' },
          slug: { stringValue: '/Demo App/' },
          name: { stringValue: 'Demo App' },
          category: { stringValue: 'Action & RPG' },
          updated_at: { stringValue: '2026-11-15T10:00:00.000Z' },
          sync_to_public: { booleanValue: true },
        },
      },
    },
  ];
  let mockNewsPayload: any[] = [
    {
      mapValue: {
        fields: {
          id: { stringValue: 'news-1' },
          slug: { stringValue: '/Update/One/' },
          title: { stringValue: 'Update One' },
          published_at: { stringValue: '2026-11-16T10:00:00.000Z' },
          sync_to_public: { booleanValue: true },
        },
      },
    },
  ];
  let mockVideosPayload: any[] = [
    {
      mapValue: {
        fields: {
          id: { stringValue: 'vid-1' },
          slug: { stringValue: '/Walkthrough/One/' },
          title: { stringValue: 'Walkthrough One' },
          created_at: { stringValue: '2026-11-17T10:00:00.000Z' },
          sync_to_public: { booleanValue: true },
        },
      },
    },
  ];

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const u = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    if (u.includes('/documents/store_data/settings') || u.includes('/documents/store_data/public_settings')) {
      return new Response(
        JSON.stringify({
          fields: {
            site_title: { stringValue: 'PortalHub' },
            seo_description: { stringValue: 'Directory portal.' },
            categories: { arrayValue: { values: [{ stringValue: 'Action & RPG' }, { stringValue: 'Board & Card' }] } },
            last_updated: { stringValue: '2026-11-18T00:00:00.000Z' },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (u.includes('/documents/store_data/apps_chunk_0')) {
      return new Response(
        JSON.stringify({ fields: { items: { arrayValue: { values: mockAppsPayload } } } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (u.includes('/documents/store_data/news')) {
      return new Response(
        JSON.stringify({ fields: { items: { arrayValue: { values: mockNewsPayload } } } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (u.includes('/documents/store_data/videos')) {
      return new Response(
        JSON.stringify({ fields: { items: { arrayValue: { values: mockVideosPayload } } } }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(JSON.stringify({ error: { code: 404 } }), { status: 404 });
  }) as typeof fetch;

  const mockEnv = {
    VITE_FIREBASE_PROJECT_ID: 'demo-proj',
    VITE_FIREBASE_API_KEY: 'demo-key',
  };

  try {
    // 1. Rejects HTML-as-XML fallbacks on /sitemap.xml and /sitemap-apps.xml -> serves valid XML + X-Robots-Tag
    for (const smPath of ['/sitemap.xml', '/sitemap-apps.xml']) {
      const htmlFallbackRes = await onRequest({
        request: new Request(`https://brand.test${smPath}`),
        env: mockEnv,
        next: async () =>
          new Response('<!doctype html><html><head><title>SPA Fallback</title></head><body></body></html>', {
            status: 200,
            headers: { 'Content-Type': 'text/html; charset=utf-8' },
          }),
        waitUntil: () => {},
      });
      assert.equal(htmlFallbackRes.status, 200);
      assert.equal(htmlFallbackRes.headers.get('content-type'), 'application/xml; charset=utf-8');
      assert.equal(htmlFallbackRes.headers.get('x-robots-tag'), 'noindex, follow');
      const xml = await htmlFallbackRes.text();
      assert.equal(/^(?:<!doctype|<html)/i.test(xml.trim()), false, `${smPath} must reject HTML fallback`);
      assert.ok(xml.includes(smPath === '/sitemap.xml' ? '<sitemapindex' : '<urlset'));
      assert.ok(!xml.includes('example.com'));
    }

    // 2. Stale sitemap.xml containing example.com & missing sub-sitemaps self-heals from Firestore
    const staleIndexRes = await onRequest({
      request: new Request('https://brand.test/sitemap.xml'),
      env: mockEnv,
      next: async () =>
        new Response(
          '<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><sitemap><loc>https://example.com/sitemap-static.xml</loc></sitemap></sitemapindex>',
          { status: 200, headers: { 'Content-Type': 'application/xml; charset=utf-8' } }
        ),
      waitUntil: () => {},
    });
    const healedIndex = await staleIndexRes.text();
    assert.ok(!healedIndex.includes('example.com'));
    assert.ok(healedIndex.includes('https://brand.test/sitemap-apps.xml'));
    assert.ok(healedIndex.includes('https://brand.test/sitemap-news.xml'));
    assert.ok(healedIndex.includes('https://brand.test/sitemap-videos.xml'));

    // 3. Normalizes trailing-slash <loc> & RSS <link>/<guid>/<atom:link> while keeping root '/'
    const trailingXmlRes = await onRequest({
      request: new Request('https://brand.test/sitemap-static.xml'),
      env: mockEnv,
      next: async () =>
        new Response(
          '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://brand.test/</loc></url><url><loc>https://brand.test/privacy/</loc></url><url><loc>https://brand.test/app/demo/</loc></url></urlset>',
          { status: 200, headers: { 'Content-Type': 'application/xml; charset=utf-8' } }
        ),
      waitUntil: () => {},
    });
    const normStaticXml = await trailingXmlRes.text();
    assert.ok(normStaticXml.includes('<loc>https://brand.test/</loc>'), 'Root / must keep trailing slash');
    assert.ok(normStaticXml.includes('<loc>https://brand.test/privacy</loc>'), 'Non-root /privacy/ must lose trailing slash');
    assert.ok(normStaticXml.includes('<loc>https://brand.test/app/demo</loc>'), 'Non-root /app/demo/ must lose trailing slash');

    const trailingRssRes = await onRequest({
      request: new Request('https://brand.test/rss.xml'),
      env: mockEnv,
      next: async () =>
        new Response(
          '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>Feed</title><link>https://www.brand.test/</link><atom:link href="https://www.brand.test/rss.xml/" rel="self" type="application/rss+xml" /><item><title>Demo</title><link>https://brand.test/app/demo/</link><guid isPermaLink="true">https://brand.test/app/demo///</guid></item></channel></rss>',
          { status: 200, headers: { 'Content-Type': 'application/xml; charset=utf-8' } }
        ),
      waitUntil: () => {},
    });
    const normRss = await trailingRssRes.text();
    assert.ok(normRss.includes('<link>https://brand.test/</link>'));
    assert.ok(normRss.includes('href="https://brand.test/rss.xml"'));
    assert.ok(normRss.includes('<link>https://brand.test/app/demo</link>'));
    assert.ok(normRss.includes('<guid isPermaLink="true">https://brand.test/app/demo</guid>'));

    const staleRssRes = await onRequest({
      request: new Request('https://brand.test/rss.xml'),
      env: mockEnv,
      next: async () =>
        new Response(
          '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><link>https://example.com/</link></channel></rss>',
          { status: 200, headers: { 'Content-Type': 'application/xml; charset=utf-8' } }
        ),
      waitUntil: () => {},
    });
    const regeneratedRss = await staleRssRes.text();
    assert.ok(!regeneratedRss.includes('example.com'));
    assert.ok(regeneratedRss.includes('<link>https://brand.test/app/demo-app</link>'));
    assert.ok(regeneratedRss.includes('<guid isPermaLink="true">https://brand.test/news/update-one</guid>'));

    // 4. Category '&' -> '-and-' normalization on /sitemap-categories.xml reading resolvedSettings.categories
    const catRes = await onRequest({
      request: new Request('https://brand.test/sitemap-categories.xml'),
      env: mockEnv,
      next: async () => new Response('Not Found', { status: 404 }),
      waitUntil: () => {},
    });
    const catXml = await catRes.text();
    assert.ok(catXml.includes('<loc>https://brand.test/category/action-and-rpg</loc>'));
    assert.ok(catXml.includes('<loc>https://brand.test/category/board-and-card</loc>'));
    assert.ok(catXml.includes('<loc>https://brand.test/categories</loc>'));
    assert.ok(catXml.includes('<loc>https://brand.test/new-apps</loc>'));

    // 5. .xml.gz stale compressed payload with example.com & trailing slashes heals and re-compresses cleanly
    const staleGz = await gzipText(
      '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>https://example.com/</loc></url><url><loc>https://example.com/about/</loc></url></urlset>'
    );
    const gzRes = await onRequest({
      request: new Request('https://brand.test/sitemap-static.xml.gz'),
      env: mockEnv,
      next: async () =>
        new Response(staleGz, {
          status: 200,
          headers: { 'Content-Type': 'application/gzip' },
        }),
      waitUntil: () => {},
    });
    assert.equal(gzRes.status, 200);
    assert.equal(gzRes.headers.get('content-type'), 'application/gzip');
    assert.equal(gzRes.headers.get('x-robots-tag'), 'noindex, follow');
    const healedGzText = await gunzipResponse(gzRes);
    assert.ok(!healedGzText.includes('example.com'), 'Healed .xml.gz must strip stale example.com origin');
    assert.ok(healedGzText.includes('<loc>https://brand.test/</loc>'));
    assert.ok(healedGzText.includes('<loc>https://brand.test/about</loc>'));

    // 6. Empty catalog fallback emits valid non-empty <urlset> for /sitemap-apps.xml & /sitemap-news.xml
    delete (globalThis as any).__EDGE_MW_CATALOG_CACHE__;
    mockAppsPayload = [];
    mockNewsPayload = [];
    mockVideosPayload = [];
    for (const emptyPath of ['/sitemap-apps.xml', '/sitemap-news.xml']) {
      const emptyRes = await onRequest({
        request: new Request(`https://brand.test${emptyPath}`),
        env: mockEnv,
        next: async () => new Response('Not Found', { status: 404 }),
        waitUntil: () => {},
      });
      assert.equal(emptyRes.status, 200);
      const emptyXml = await emptyRes.text();
      assert.ok(emptyXml.includes('<urlset'), `${emptyPath} must return valid <urlset> when empty`);
      assert.ok(emptyXml.includes('<url>'), `${emptyPath} must emit at least one fallback <url> when empty`);
    }
  } finally {
    delete (globalThis as any).__EDGE_MW_CATALOG_CACHE__;
    delete (globalThis as any).__EDGE_MW_SETTINGS_CACHE__;
    globalThis.fetch = originalFetch;
  }
});

test('SSR metadata, JSON-LD BreadcrumbList, and HTML renderers emit zero trailing slashes on non-root URLs even with dirty slugs', async () => {
  const dirtyDataset = {
    settings: {
      site_title: 'PortalHub',
      seo_title: 'PortalHub Directory',
      seo_description: 'Clean directory catalog.',
      categories: ['Action & RPG'],
      logo_url: 'https://res.cloudinary.com/demo/image/upload/v1/logo.png',
    },
    apps: [
      {
        id: 'app-dirty',
        slug: '/Dirty App/Slug///',
        name: 'Dirty App',
        category: 'Action & RPG',
        canonical_url: 'https://brand.test/app/Dirty App/Slug///',
        sync_to_public: true,
        updated_at: '2026-11-10T00:00:00.000Z',
      },
    ],
    news: [
      {
        id: 'news-dirty',
        slug: '/Dirty News/Post///',
        title: 'Dirty News Post',
        related_app_id: 'app-dirty',
        sync_to_public: true,
        published_at: '2026-11-11T00:00:00.000Z',
      },
    ],
    videos: [
      {
        id: 'vid-dirty',
        slug: '/Dirty Video/Clip///',
        title: 'Dirty Video Clip',
        youtube_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        sync_to_public: true,
        created_at: '2026-11-12T00:00:00.000Z',
      },
    ],
  };

  const template = '<!doctype html><html><head><title>T</title></head><body><div id="root"></div></body></html>';

  // Verify Home keeps root canonical / and zero trailing slashes on internal links
  const homeSsr = await injectSeoTags(template, '/', 'https://brand.test', '', dirtyDataset);
  assert.ok(homeSsr.html.includes('rel="canonical" href="https://brand.test/"'));
  assert.ok(homeSsr.html.includes('"/app/dirty-app-slug"') || homeSsr.html.includes('href="/app/dirty-app-slug"'));

  // Verify AppDetails canonical, OG, BreadcrumbList, and rendered links have zero trailing slash
  const appSsr = await injectSeoTags(template, '/app/dirty-app-slug/', 'https://brand.test', '', dirtyDataset);
  assert.ok(appSsr.html.includes('rel="canonical" href="https://brand.test/app/dirty-app-slug"'));
  assert.ok(appSsr.html.includes('property="og:url" content="https://brand.test/app/dirty-app-slug"'));
  assert.equal(appSsr.html.includes('https://brand.test/app/dirty-app-slug/'), false);

  const schemaJson = await buildJsonLdSchema({
    pageType: 'app',
    title: 'Dirty App',
    description: 'Clean desc',
    url: 'https://brand.test/app/dirty-app-slug/',
    logoUrl: 'https://res.cloudinary.com/demo/image/upload/v1/logo.png',
    siteTitle: 'PortalHub',
    app: dirtyDataset.apps[0],
    settings: dirtyDataset.settings,
    breadcrumbItems: [
      { name: 'Home', url: 'https://brand.test/' },
      { name: 'Dirty App', url: 'https://brand.test/app/Dirty App/Slug///' },
    ],
  });
  assert.ok(schemaJson.includes('"item":"https://brand.test/"'));
  assert.ok(schemaJson.includes('"item":"https://brand.test/app/dirty-app-slug"') || schemaJson.includes('"url":"https://brand.test/app/dirty-app-slug"'));
  assert.equal(schemaJson.includes('/app/dirty-app-slug/'), false);

  // Verify renderHome, renderAppDetails, and renderNewsList output zero dirty/trailing-slash hrefs
  const homeBody = renderHome(dirtyDataset.apps, dirtyDataset.settings, dirtyDataset.news, dirtyDataset.videos);
  const appBody = renderAppDetails('dirty-app-slug', dirtyDataset.apps, dirtyDataset.settings, [], null, dirtyDataset.news);
  const newsBody = renderNewsList(dirtyDataset.news, dirtyDataset.settings, 1);
  for (const snippet of [homeBody, appBody, newsBody]) {
    const hrefs = [...snippet.matchAll(/href="(\/[^"]*)"/g)].map((m) => m[1]);
    for (const h of hrefs) {
      if (h !== '/') {
        assert.equal(h.endsWith('/'), false, `SSR renderer href must not end with trailing slash: ${h}`);
      }
      assert.equal(h.includes('//'), false, `SSR renderer href must not contain duplicate slashes: ${h}`);
    }
  }
});


