import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { injectSeoTags } from '../../seoHelper';
import { optimizeInitialDataForRoute } from '../../seo/initialDataOptimizer';
import { getPagePreRender } from '../../seo/preRenderEngine';
import { renderAppDetails } from '../../seo/renderers/appDetailsRenderer';
import { renderHome } from '../../seo/renderers/homeRenderer';
import { renderNewsList } from '../../seo/renderers/newsRenderer';
import { renderContact } from '../../seo/renderers/staticPageRenderer';
import { renderVideoDetail } from '../../seo/renderers/videoRenderer';
import { getCriticalCss, escapeInlineStyleContent } from '../../seo/criticalCss';
import { generateNewsSitemapXml } from '../../lib/sitemapGenerator';
import { getAllPublicCategories } from '../../lib/seoUtils';
import { getAllSiteIconUrls } from '../../seo/utils';
import { renderHeader, renderFooter } from '../../seo/renderers/common';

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

test('appDetailsRenderer never fabricates missing specs and renders real Admin fields accurately', () => {
  const minimalHtml = renderAppDetails('alpha-game', [MOCK_DATASET.apps[0]], MOCK_DATASET.settings);
  assert.ok(!minimalHtml.includes('45 MB'), 'Must not fabricate 45 MB file size');
  assert.ok(!minimalHtml.includes('Verified Developer'), 'Must not fabricate Verified Developer');
  assert.ok(!minimalHtml.includes('Comprehensive application profile'), 'Must not invent fallback description');

  const fullApp = {
    ...MOCK_DATASET.apps[0],
    file_size: '62 MB',
    version: '2.4.1',
    developer: 'Studio Alpha',
    description_html: '<p>Real admin overview.</p>'
  };
  const fullHtml = renderAppDetails('alpha-game', [fullApp], MOCK_DATASET.settings);
  assert.ok(fullHtml.includes('62 MB'));
  assert.ok(fullHtml.includes('2.4.1'));
  assert.ok(fullHtml.includes('Studio Alpha'));
  assert.ok(fullHtml.includes('Real admin overview.'));
});

test('master clone emits zero built-in logos or favicons when Admin logo is unconfigured, and full icon suite when configured', async () => {
  const emptyIcons = getAllSiteIconUrls({}, 'https://example.com');
  assert.equal(emptyIcons.masterLogo, '');
  assert.equal(emptyIcons.masterFavicon, '');
  assert.equal(emptyIcons.headerLogo, '');
  assert.equal(emptyIcons.searchLogo512, '');
  assert.equal(emptyIcons.faviconIco, '');
  assert.equal(emptyIcons.favicon48, '');
  assert.equal(emptyIcons.appleTouch180, '');
  assert.equal(emptyIcons.pwa192, '');
  assert.equal(emptyIcons.pwa512, '');

  const emptyHeader = renderHeader({});
  assert.ok(!emptyHeader.includes('w-9 h-9 bg-blue-500'), 'SSR header must not render built-in blue fallback logo box');
  assert.ok(!emptyHeader.includes('/logo.png'), 'SSR header must not reference hardcoded /logo.png');
  assert.ok(!emptyHeader.includes('<img'), 'SSR header must not render img when Admin logo is empty');

  const emptyFooter = renderFooter({});
  assert.ok(!emptyFooter.includes('/logo.png'), 'SSR footer must not reference hardcoded /logo.png');
  assert.ok(!emptyFooter.includes('facebook.com'), 'SSR footer must not emit hardcoded social URLs');
  assert.ok(!emptyFooter.includes('Independent application transparency'), 'SSR footer must not emit hardcoded tagline');

  const emptyDataset = {
    settings: {},
    apps: [],
    news: [],
    videos: []
  };
  const emptyHome = await injectSeoTags(BASE_TEMPLATE, '/', 'https://example.com', '', emptyDataset);
  assert.ok(emptyHome.html.includes('rel="icon" href="data:,"'), 'SSR head must emit blank data-URI icon to suppress cached /favicon.ico when Admin logo is unconfigured');
  assert.ok(!emptyHome.html.includes('/favicon.ico'), 'SSR head must not emit /favicon.ico when Admin logo is unconfigured');
  assert.ok(!/rel=["']apple-touch-icon["']/i.test(emptyHome.html), 'SSR head must not emit apple-touch-icon when Admin logo is unconfigured');
  assert.ok(!emptyHome.html.includes('/logo.png'), 'SSR output must not contain hardcoded /logo.png fallback');

  const adminSettings = {
    site_title: 'BrandX',
    logo_url: 'https://res.cloudinary.com/demo/image/upload/v1/brand.png'
  };
  const adminIcons = getAllSiteIconUrls(adminSettings, 'https://example.com');
  assert.ok(adminIcons.headerLogo.includes('res.cloudinary.com/demo/image/upload/'));
  assert.ok(adminIcons.favicon48.includes('w_48,h_48'));
  assert.ok(adminIcons.appleTouch180.includes('w_180,h_180'));
  assert.equal(adminIcons.faviconIco, 'https://example.com/favicon.ico');

  const adminHeader = renderHeader(adminSettings);
  assert.ok(adminHeader.includes('<img src="https://res.cloudinary.com/demo/image/upload/'));
  assert.ok(adminHeader.includes('BrandX'));

  const adminHome = await injectSeoTags(BASE_TEMPLATE, '/', 'https://example.com', '', {
    ...emptyDataset,
    settings: adminSettings
  });
  assert.ok(!adminHome.html.includes('href="data:,"'), 'SSR head must remove blank data-URI icon once Admin configures logo_url');
  assert.ok(adminHome.html.includes('/favicon.ico'), 'SSR head must emit /favicon.ico once Admin configures logo_url');
  assert.ok(/rel=["']apple-touch-icon["']/i.test(adminHome.html), 'SSR head must emit apple-touch-icon once Admin configures logo_url');
});

test('SSR Home, Header, App, News, Video, and Contact match React 1:1 parity rules without FOUC or fake elements', () => {
  // 1. Empty catalog & empty categories emit zero phantom category pills
  const emptyHomeHtml = renderHome([], { ...MOCK_DATASET.settings, categories: [] }, [], [], 1, { activeTab: 'All Apps' });
  assert.ok(emptyHomeHtml.includes('No applications available yet'));
  assert.ok(!emptyHomeHtml.includes('Games'), 'Empty catalog with empty settings.categories must not show phantom categories');

  // 2. Active underline tabs use single aria-current="page" & mobile header uses w-11 h-11 rounded-lg controls
  const homeHtml = renderHome(MOCK_DATASET.apps, MOCK_DATASET.settings, [], [], 1, { activeTab: 'Games' });
  const tabsNavMatch = homeHtml.match(/<nav aria-label="Application categories"[\s\S]*?<\/nav>/);
  const ariaCurrentCount = tabsNavMatch ? (tabsNavMatch[0].match(/aria-current="page"/g) || []).length : 0;
  assert.equal(ariaCurrentCount, 1, 'Expected strictly one active tab with aria-current="page"');
  const headerHtml = renderHeader(MOCK_DATASET.settings);
  assert.ok(headerHtml.includes('w-11 h-11') && headerHtml.includes('rounded-lg'), 'Mobile header controls must match PublicHeader 44px hit-targets');

  // 3. App details parity: strict Download CTA, no pulse rings, clean Ratings and reviews heading, neutral avatars
  const appHtml = renderAppDetails('alpha-game', [{
    ...MOCK_DATASET.apps[0],
    is_coming_soon: false,
    publish_date: '2025-01-01T00:00:00.000Z',
    download_url: 'https://example.com/file.apk',
    review_count: 1,
    rating: 5,
    reviews: [{ id: 'r1', userName: 'Alex', rating: 5, reviewText: 'Clean and solid.', date: '2026-01-01' }]
  }], MOCK_DATASET.settings);
  assert.ok(appHtml.includes('<span>Download</span>'));
  assert.ok(!appHtml.includes('Download APK'));
  assert.ok(!appHtml.includes('premium-action-btn-blowing'));
  assert.ok(!appHtml.includes('arrow-icon-loop'));
  assert.ok(appHtml.includes('Ratings and reviews'));
  assert.ok(!appHtml.includes('from-blue-500 to-indigo-600'), 'Review avatars must use neutral slate/zinc palette matching ReviewItem.tsx');

  // 4. NewsCard parity: no overlays inside thumbnail image container, emerald accents, w-11 h-11 share button
  const newsHtml = renderNewsList([{
    id: 'n1',
    slug: 'pinned-update',
    title: 'Pinned Platform Update',
    category: 'Updates',
    is_pinned: true,
    content: '<p>Update details.</p>',
    sync_to_public: true
  }], MOCK_DATASET.settings);
  const imgAnchorMatch = newsHtml.match(/<a[^>]*aria-label="Read full news article:[\s\S]*?<\/a>/);
  assert.ok(imgAnchorMatch && !imgAnchorMatch[0].includes('>Pinned<'), 'NewsCard thumbnail link must not contain pinned pill overlay');
  assert.ok(newsHtml.includes('text-emerald-700 dark:text-emerald-400'), 'NewsCard must use emerald accent matching NewsCard.tsx');
  assert.ok(newsHtml.includes('w-11 h-11 -mr-1.5 rounded-lg'), 'NewsCard share button must match React w-11 h-11 rounded-lg');

  // 5. Contact & Video Detail parity: interactive form controls & comments footer
  const contactHtml = renderContact({ support_email: 'support@example.com' });
  assert.ok(contactHtml.includes('<input id="contact-name"'));
  assert.ok(contactHtml.includes('<textarea id="contact-message"'));
  assert.ok(contactHtml.includes('>Send Message</span>'));

  const videoDetailHtml = renderVideoDetail('guide-1', [{
    id: 'v1',
    slug: 'guide-1',
    title: 'Verification Walkthrough',
    youtube_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    description: 'Walkthrough overview',
    sync_to_public: true
  }], MOCK_DATASET.settings);
  assert.ok(videoDetailHtml.includes('Comments (0)'));
  assert.ok(videoDetailHtml.includes('No comments yet. Be the first!'));
});

test('criticalCss isolates reset in @layer base and injectSeoTags delivers HTML + CSS together in <head>', async () => {
  const criticalCss = getCriticalCss(false);
  assert.ok(criticalCss.includes('id="server-critical-css"'));
  assert.ok(criticalCss.includes('@layer base {'), '#server-critical-css must stay wrapped in @layer base so utilities are never overridden');
  assert.equal(escapeInlineStyleContent('body{}</style><script>alert(1)</script>'), 'body{}<\\/style><script>alert(1)</script>');

  const devRes = await injectSeoTags(BASE_TEMPLATE, '/', 'https://example.com', '', MOCK_DATASET);
  const headSection = devRes.html.slice(0, devRes.html.indexOf('</head>'));
  assert.ok(headSection.includes('id="vite-inline-css"'), 'Head must include #vite-inline-css stylesheet link or inline block before body renders');
  assert.ok(headSection.includes('id="server-critical-css"'), 'Head must include #server-critical-css');

  const assetsDir = path.resolve(process.cwd(), 'dist', 'assets');
  if (fs.existsSync(assetsDir)) {
    const cssFile = fs.readdirSync(assetsDir).find((f) => f.endsWith('.css'));
    if (cssFile) {
      const builtTemplate = BASE_TEMPLATE.replace(
        '</head>',
        `    <link rel="stylesheet" crossorigin href="/assets/${cssFile}">\n  </head>`
      );
      const prodRes = await injectSeoTags(builtTemplate, '/', 'https://example.com', '', MOCK_DATASET);
      const prodHead = prodRes.html.slice(0, prodRes.html.indexOf('</head>'));
      assert.ok(prodHead.includes('<style id="vite-inline-css">'), 'Production template CSS asset must be inlined into <style id="vite-inline-css"> in <head>');
      assert.ok(!prodHead.includes(`/assets/${cssFile}`), 'External blocking <link rel="stylesheet" href="/assets/..."> must be replaced by inlined CSS');
    }
  }
});

