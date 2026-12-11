import test from 'node:test';
import assert from 'node:assert/strict';
import { injectSeoTags } from '../../seoHelper';
import { optimizeInitialDataForRoute } from '../../seo/initialDataOptimizer';
import { getPagePreRender } from '../../seo/preRenderEngine';
import { renderAppDetails } from '../../seo/renderers/appDetailsRenderer';
import { generateNewsSitemapXml } from '../../lib/sitemapGenerator';
import { getAllPublicCategories } from '../../lib/seoUtils';

const BASE_TEMPLATE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Template</title>
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

const MOCK_DATASET = {
  settings: {
    site_title: 'TestHub',
    seo_title: 'TestHub Home',
    seo_description: 'Catalog description',
    seo_keywords: 'global, home, keywords',
    categories: ['Games'],
    logo_url: 'https://example.com/logo.png'
  },
  apps: [
    {
      id: 'pub-1',
      slug: 'alpha-game',
      name: 'Alpha Game',
      category: 'Games',
      meta_title: 'Alpha Custom Meta Title',
      seo_description: 'Alpha description',
      seo_keywords: 'alpha, custom, kw',
      canonical_url: 'https://stale-clone.example/app/wrong-slug',
      is_coming_soon: true,
      publish_date: '2099-01-01T00:00:00.000Z',
      more_information_url: 'https://secret.example/file.apk',
      sync_to_public: true
    },
    {
      id: 'draft-1',
      slug: 'secret-draft-app',
      name: 'Secret Draft App',
      category: 'GhostCategory',
      is_draft: true,
      sync_to_public: true
    },
    {
      id: 'hidden-1',
      slug: 'hidden-app',
      name: 'Hidden App',
      category: 'HiddenCat',
      is_hidden: true,
      sync_to_public: true
    },
    {
      id: 'unpub-1',
      slug: 'unpub-app',
      name: 'Unpublished App',
      category: 'UnpubCat',
      is_published: false,
      sync_to_public: true
    }
  ],
  news: [
    {
      id: 'news-pub-1',
      slug: 'public-news',
      title: 'Public News Item',
      seo_keywords: 'news, specific, kw',
      content: '<p>Public body</p>',
      sync_to_public: true
    },
    {
      id: 'news-id-only',
      title: 'ID Fallback News',
      content: '<p>Body</p>',
      sync_to_public: true
    },
    {
      id: 'news-draft-1',
      slug: 'secret-draft-news',
      title: 'Secret Draft News',
      is_draft: true,
      sync_to_public: true
    }
  ],
  videos: []
};

test('CMS draft/hidden/unpublished apps and news are excluded from SSR, pre-render, initialData, and categories', async () => {
  const categories = getAllPublicCategories(MOCK_DATASET.settings, MOCK_DATASET.apps);
  assert.ok(categories.includes('Games'));
  assert.ok(!categories.includes('GhostCategory'));
  assert.ok(!categories.includes('HiddenCat'));
  assert.ok(!categories.includes('UnpubCat'));

  const homeSsr = await getPagePreRender('/', MOCK_DATASET);
  assert.ok(homeSsr.includes('Alpha Game'));
  assert.ok(!homeSsr.includes('Secret Draft App'));
  assert.ok(!homeSsr.includes('Hidden App'));
  assert.ok(!homeSsr.includes('Unpublished App'));

  const draftRoute = await injectSeoTags(BASE_TEMPLATE, '/app/secret-draft-app', 'https://example.com', '', MOCK_DATASET);
  assert.equal(draftRoute.isNotFound, true);

  const draftNewsRoute = await injectSeoTags(BASE_TEMPLATE, '/news/secret-draft-news', 'https://example.com', '', MOCK_DATASET);
  assert.equal(draftNewsRoute.isNotFound, true);

  const homeInitial = optimizeInitialDataForRoute(MOCK_DATASET, '/', null, null, null);
  assert.equal(homeInitial.apps.length, 1);
  assert.equal(homeInitial.apps[0].slug, 'alpha-game');
});

test('optimizeInitialDataForRoute preserves is_coming_soon, meta_title, and seo_keywords on /app/:slug while stripping private links', () => {
  const payload = optimizeInitialDataForRoute(MOCK_DATASET, '/app/alpha-game', MOCK_DATASET.apps[0], null, null);
  const target = payload.apps.find((a: any) => a.slug === 'alpha-game');
  assert.ok(target);
  assert.equal(target.is_coming_soon, true);
  assert.equal(target.meta_title, 'Alpha Custom Meta Title');
  assert.equal(target.seo_keywords, 'alpha, custom, kw');
  assert.equal(target.more_information_url, undefined);
  assert.equal(target.has_secure_link, true);
});

test('injectSeoTags uses page-specific seo_keywords, normalizes app canonical, and noindexes search query routes', async () => {
  const appRes = await injectSeoTags(BASE_TEMPLATE, '/app/alpha-game', 'https://example.com', '', MOCK_DATASET);
  assert.equal(appRes.isNotFound, false);
  assert.ok(appRes.html.includes('content="alpha, custom, kw"'), 'Expected app-specific seo_keywords in SSR meta');
  assert.ok(appRes.html.includes('href="https://example.com/app/alpha-game"'), 'Expected clean normalized canonical');
  assert.ok(!appRes.html.includes('stale-clone.example'), 'Stale canonical_url must not hijack canonical');

  const newsRes = await injectSeoTags(BASE_TEMPLATE, '/news/public-news', 'https://example.com', '', MOCK_DATASET);
  assert.ok(newsRes.html.includes('content="news, specific, kw"'), 'Expected news-specific seo_keywords in SSR meta');

  const searchQRes = await injectSeoTags(BASE_TEMPLATE, '/?q=alpha', 'https://example.com', '', MOCK_DATASET);
  assert.ok(/name="robots"[^>]*noindex/i.test(searchQRes.html), 'Expected /?q= to be noindexed in SSR');

  const searchSRes = await injectSeoTags(BASE_TEMPLATE, '/?s=alpha', 'https://example.com', '', MOCK_DATASET);
  assert.ok(/name="robots"[^>]*noindex/i.test(searchSRes.html), 'Expected /?s= to be noindexed in SSR');

  const cleanHomeRes = await injectSeoTags(BASE_TEMPLATE, '/', 'https://example.com', '', MOCK_DATASET);
  assert.ok(!/name="robots"[^>]*noindex/i.test(cleanHomeRes.html), 'Clean homepage / must remain indexable');
});

test('generateNewsSitemapXml includes id-fallback public news and excludes drafts', () => {
  const xml = generateNewsSitemapXml(MOCK_DATASET.news, 'https://example.com');
  assert.ok(xml.includes('https://example.com/news/public-news'));
  assert.ok(xml.includes('https://example.com/news/news-id-only'));
  assert.ok(!xml.includes('secret-draft-news'));
});

test('appDetailsRenderer uses unified fallbacks matching client hydration defaults', () => {
  const html = renderAppDetails('alpha-game', [MOCK_DATASET.apps[0]], MOCK_DATASET.settings);
  assert.ok(html.includes('45 MB'));
  assert.ok(html.includes('1.0'));
  assert.ok(html.includes('Developer'));
  assert.ok(!html.includes('Verified Developer'));
});
