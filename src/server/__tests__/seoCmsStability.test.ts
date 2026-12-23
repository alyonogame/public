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
import {
  generateNewsSitemapXml,
  generateAllSitemaps,
  generateMasterSitemapXml,
  generateRssFeedXml,
  buildRobotsTxt,
  formatSitemapDate,
  extractMaxLastmodFromXml,
  computeWeakEtag,
  STABLE_BASELINE_DATE,
} from '../../lib/sitemapGenerator';
import { getAllPublicCategories } from '../../lib/seoUtils';
import { getAllSiteIconUrls } from '../../seo/utils';
import { renderHeader, renderFooter, minifySsrHtml } from '../../seo/renderers/common';
import {
  CONTACT_FORM_CATEGORIES,
  normalizeSupportEmail,
  normalizeTelegramSupport,
  isValidOptionalTargetUrl,
  validateContactSubmission,
} from '../../lib/contactUtils';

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
  assert.ok(contactHtml.includes('<select id="contact-category"'));
  assert.ok(contactHtml.includes('<input id="contact-target-url"'));
  assert.ok(contactHtml.includes('<textarea id="contact-message"'));
  assert.ok(contactHtml.includes('>Submit Request</span>'));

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

test('footer, legal, FAQ, developers, videos, and news index routes omit catalog apps bloat and tag _ssrPath', async () => {
  const lightRoutes = [
    '/about',
    '/contact',
    '/privacy',
    '/terms',
    '/disclaimer',
    '/ethics',
    '/notice',
    '/responsibility',
    '/report-removal',
    '/faq',
    '/developers',
    '/videos',
    '/safety',
    '/safety-status',
    '/news',
  ];

  for (const route of lightRoutes) {
    const payload = optimizeInitialDataForRoute(MOCK_DATASET, route, null, null, null);
    assert.deepEqual(payload.apps, [], `Route ${route} must not bloat window.__INITIAL_DATA__.apps with the full catalog`);
    assert.equal(payload._ssrPath, route, `Route ${route} must tag _ssrPath for single-pass hydration`);
  }

  // Homepage still carries catalog apps for instant browsing
  const homePayload = optimizeInitialDataForRoute(MOCK_DATASET, '/', null, null, null);
  assert.equal(homePayload.apps.length, 1);
  assert.equal(homePayload._ssrPath, '/');

  // /safety and /safety-status SSR pre-render matches SafetyStatus.tsx (not Responsibility)
  const safetyHtml = await getPagePreRender('/safety', MOCK_DATASET);
  assert.ok(safetyHtml.includes('Resource Node Updating'), '/safety SSR must match SafetyStatus.tsx');
  assert.ok(!safetyHtml.includes('Platform Responsibility Clause'), '/safety SSR must not render Responsibility layout');
});

test('anti-flicker architecture: pre-mount lazy route preloading, font fallback parity, and legal line-height parity', async () => {
  const { isLazyPublicRoute } = await import('../../lib/routePreloader');
  const lazyPaths = [
    '/about',
    '/contact',
    '/privacy',
    '/terms',
    '/disclaimer',
    '/ethics',
    '/notice',
    '/responsibility',
    '/report-removal',
    '/faq',
    '/developers',
    '/news',
    '/news/sample-article',
    '/videos',
    '/videos/sample-video',
    '/safety',
    '/safety-status',
    '/moreinfo/sample-app',
  ];
  for (const p of lazyPaths) {
    assert.equal(isLazyPublicRoute(p), true, `Expected ${p} to be recognized as a preloadable lazy route`);
  }
  assert.equal(isLazyPublicRoute('/'), false);
  assert.equal(isLazyPublicRoute('/app/alpha-game'), false);

  const mainSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/main.tsx'), 'utf-8');
  assert.ok(mainSrc.includes('preloadRoute(currentPath)'), 'src/main.tsx must preload active lazy route before createRoot to prevent blank-page flash');

  const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
  assert.ok(indexHtml.includes('media="print"'), 'index.html must load Google Fonts non-render-blocking');
  assert.ok(!indexHtml.includes('onload='), 'index.html must not use inline onload attributes blocked by script-src-attr CSP');
  assert.ok(indexHtml.includes('google-fonts-css'), 'index.html must activate Google Fonts stylesheet via CSP-safe event listener');

  const indexCss = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf-8');
  assert.ok(indexCss.includes('Plus Jakarta Sans Fallback'), 'src/index.css must define metric-matched fallback font');
  assert.ok(getCriticalCss(false).includes('Plus Jakarta Sans Fallback'), 'criticalCss must match metric-matched fallback font');

  const legalFiles = ['Disclaimer.tsx', 'Ethics.tsx', 'Notice.tsx', 'Responsibility.tsx', 'ReportRemoval.tsx'];
  for (const file of legalFiles) {
    const content = fs.readFileSync(path.resolve(process.cwd(), 'src/pages', file), 'utf-8');
    assert.ok(!content.includes('sm:leading-relaxed'), `${file} must use leading-[1.7] matching staticPageRenderer.ts without desktop line-height shift`);
  }
});

test('App Details 360 optimization: CSS precedes JSON-LD, responsive LCP preload, semantic accessibility, minified HTML, and slim payload', async () => {
  // 1. minifySsrHtml strips comments & inter-tag indentation while preserving <pre> verbatim
  const rawHtml = `
    <div>
      <!-- dev comment -->
      <p>Hello <strong>world</strong></p>
      <pre>  line 1\n  line 2  </pre>
    </div>
  `;
  const minified = minifySsrHtml(rawHtml);
  assert.ok(!minified.includes('<!-- dev comment -->'), 'minifySsrHtml must strip HTML comments');
  assert.ok(minified.includes('<p>Hello <strong>world</strong></p>'), 'minifySsrHtml must preserve inline spacing');
  assert.ok(minified.includes('<pre>  line 1\n  line 2  </pre>'), 'minifySsrHtml must preserve <pre> blocks verbatim');
  assert.ok(!/>\s*\n\s*</.test(minified), 'minifySsrHtml must collapse inter-tag newline indentation');

  const richDataset = {
    settings: {
      ...MOCK_DATASET.settings,
      quick_links: [{ title: 'AdminOnly', url: '/admin' }],
      news_meta_title: 'News Hub Title',
      news_meta_description: 'News Hub Desc',
    },
    apps: [
      {
        id: 'app-main',
        slug: 'nova-quest',
        name: 'Nova Quest',
        category: 'Games',
        developer: 'Nova Labs',
        version: '3.2.0',
        file_size: '54 MB',
        rating: 4.7,
        review_count: 18,
        icon_url: 'https://res.cloudinary.com/demo/image/upload/v1/nova.png',
        video_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        screenshots: ['https://res.cloudinary.com/demo/image/upload/v1/shot1.png'],
        description_html: '<p>Main description with <strong>emphasis</strong>.</p>',
        features_html: '<ul><li>Fast load</li></ul>',
        release_notes: 'Improved stability',
        safety_status: 'Verified',
        faqs: [{ question: 'How does it work?', answer: '<p>Clean and fast.</p>' }],
        sync_to_public: true,
      },
      {
        id: 'app-sim-1',
        slug: 'star-runner',
        name: 'Star Runner',
        category: 'Games',
        developer: 'Star Studio',
        version: '1.0.0',
        file_size: '28 MB',
        rating: 4.5,
        icon_url: 'https://res.cloudinary.com/demo/image/upload/v1/star.png',
        sync_to_public: true,
      },
    ],
    news: MOCK_DATASET.news,
    videos: [],
  };

  // 2. Head ordering: CSS (#vite-inline-css & #server-critical-css) MUST appear before JSON-LD and __INITIAL_DATA__
  const ssrRes = await injectSeoTags(BASE_TEMPLATE, '/app/nova-quest', 'https://example.com', '', richDataset);
  const head = ssrRes.html.slice(0, ssrRes.html.indexOf('</head>'));
  const cssIdx = head.indexOf('id="vite-inline-css"');
  const critIdx = head.indexOf('id="server-critical-css"');
  const ldIdx = head.indexOf('application/ld+json');
  const initIdx = head.indexOf('window.__INITIAL_DATA__');

  assert.ok(cssIdx > -1 && critIdx > -1, 'Head must contain both #vite-inline-css and #server-critical-css');
  assert.ok(ldIdx > -1 && initIdx > -1, 'Head must contain JSON-LD and __INITIAL_DATA__');
  assert.ok(cssIdx < ldIdx && critIdx < ldIdx, 'CSS must precede heavy JSON-LD structured data in <head>');
  assert.ok(ldIdx < initIdx, 'JSON-LD should precede window.__INITIAL_DATA__');

  // 3. Responsive LCP preload matches AppHeader (w_256 + imagesrcset + imagesizes, NOT unused w_512)
  assert.ok(head.includes('rel="preload" as="image"'), 'App Details must preload LCP icon');
  assert.ok(head.includes('imagesrcset=') && head.includes('imagesizes="(max-width: 379px) 76px'), 'LCP icon preload must include responsive imagesrcset and imagesizes');
  assert.ok(!head.includes('rel="preload" as="image" href="https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_512'), 'LCP icon preload must not wastefully preload unused w_512 variant');

  // 4. SSR HTML semantics, accessibility, and zero bloat
  const appHtml = renderAppDetails('nova-quest', richDataset.apps, richDataset.settings, [
    { id: 'rev-1', userName: 'Priya', rating: 5, reviewText: 'Super smooth experience!', timestamp: '2026-04-01' }
  ]);
  assert.ok(appHtml.includes('<article aria-labelledby="app-title"'), 'App Details must wrap main app content in semantic <article>');
  assert.ok(appHtml.includes('<h1 id="app-title"'), 'App Details h1 must expose id="app-title"');
  assert.ok(appHtml.includes('<section aria-label="App screenshots and preview"'), 'Screenshots must use semantic <section>');
  assert.ok(appHtml.includes('id="gateway-cta-nova-quest"'), 'Primary CTA must expose matching id');
  assert.ok(appHtml.includes('aria-label="Download Nova Quest"'), 'Primary CTA must expose descriptive aria-label');
  assert.ok(appHtml.includes('role="img" aria-label="Average rating 4.7 out of 5 stars"'), 'Rating summary stars must expose accessible role=img label');
  assert.ok(appHtml.includes('aria-pressed="true"'), 'Review filter/sort buttons must expose aria-pressed state');
  assert.ok(!appHtml.includes('<!--'), 'Minified App Details SSR HTML must not ship HTML comments');
  assert.ok(!appHtml.includes('[&_strong]'), 'App Details SSR HTML must not repeat arbitrary Tailwind selector bloat');
  const anchorMatches = appHtml.match(/<a\b[^>]*>[\s\S]*?<\/a>/gi) || [];
  assert.ok(anchorMatches.length > 0, 'Expected anchor links in App Details SSR HTML');
  assert.ok(anchorMatches.every((el) => !/<div\b/i.test(el)), 'App Details SSR HTML must not nest <div> inside <a>');
  const buttonMatches = appHtml.match(/<button\b[^>]*>[\s\S]*?<\/button>/gi) || [];
  assert.ok(buttonMatches.length > 0, 'Expected buttons in App Details SSR HTML');
  assert.ok(buttonMatches.every((el) => !/<div\b/i.test(el)), 'App Details SSR HTML must not nest <div> inside <button>');

  // 5. Initial data optimizer trims similar apps & drops unused global settings
  const initialData = optimizeInitialDataForRoute(richDataset, '/app/nova-quest', richDataset.apps[0], null, null);
  const simApp = initialData.apps.find((a: any) => a.slug === 'star-runner');
  assert.ok(simApp, 'Similar app must be present');
  assert.equal(simApp.developer, undefined, 'Trimmed similar app must omit unused developer field');
  assert.equal(simApp.version, undefined, 'Trimmed similar app must omit unused version field');
  assert.equal(simApp.file_size, undefined, 'Trimmed similar app must omit unused file_size field');
  assert.equal(initialData.settings.quick_links, undefined, 'App Details settings must omit unused admin quick_links');
  assert.equal(initialData.settings.news_meta_title, undefined, 'App Details settings must omit news-only meta keys');
});

test('per-route CSS pruner slashes unused Tailwind rules while preserving escaped, responsive, dark, and base rules', async () => {
  const { pruneCssForHtml, unescapeCssIdent, extractRequiredClassesFromSelector } = await import('../../seo/cssPruner');

  assert.equal(unescapeCssIdent('w-\\[72px\\]'), 'w-[72px]');
  assert.equal(unescapeCssIdent('\\32 xl\\:px-8'), '2xl:px-8');
  assert.equal(unescapeCssIdent('bg-black\\/\\[0\\.08\\]'), 'bg-black/[0.08]');

  assert.deepEqual(
    extractRequiredClassesFromSelector('.dark\\:bg-zinc-900:where(.dark, .dark *)'),
    ['dark:bg-zinc-900']
  );
  assert.deepEqual(
    extractRequiredClassesFromSelector('.prose :where(a):not(:where(.not-prose, .not-prose *))'),
    ['prose']
  );

  const paddingRules = Array.from({ length: 40 }, (_, i) => `.unused-class-${i}{margin:${i}px;padding:${i}px;}`).join('');
  const sampleCss = [
    '@layer base{html{line-height:1.5}body{margin:0}}',
    '@keyframes spin{to{transform:rotate(360deg)}}',
    '@layer utilities{',
    '.w-\\[72px\\]{width:72px}',
    '.dark\\:bg-zinc-900:where(.dark, .dark *){background:#18181b}',
    '.text-zinc-900{color:#18181b}',
    paddingRules,
    '}',
  ].join('');
  const sampleHtml = '<body class="text-zinc-900"><div class="w-[72px] dark:bg-zinc-900">Hello</div></body>';
  const pruned = pruneCssForHtml(sampleCss, sampleHtml);

  assert.ok(pruned.includes('@layer base{html{line-height:1.5}body{margin:0}}'), 'Base layer must always be preserved');
  assert.ok(pruned.includes('@keyframes spin'), 'Keyframes must always be preserved');
  assert.ok(pruned.includes('.w-\\[72px\\]'), 'Escaped arbitrary width utility used in HTML must be kept');
  assert.ok(pruned.includes('.dark\\:bg-zinc-900'), 'Dark variant utility used in HTML must be kept');
  assert.ok(!pruned.includes('.unused-class-0'), 'Unused utilities must be pruned out');
  assert.ok(pruned.length < sampleCss.length * 0.5, 'Pruned CSS must be dramatically smaller than full stylesheet');
});

test('App Details LCP logo priority, deferred similar icons, font display=optional, and WCAG accessibility parity', async () => {
  const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
  assert.ok(indexHtml.includes('display=optional'), 'Google Fonts must use display=optional to eliminate font-swap Speed Index delay');
  assert.ok(!indexHtml.includes('rel="preload" as="style"'), 'Google Fonts must not steal high-priority preload bandwidth from the LCP app logo');

  const richDataset = {
    settings: { ...MOCK_DATASET.settings },
    apps: [
      {
        id: 'app-main',
        slug: 'nova-quest',
        name: 'Nova Quest',
        category: 'Games',
        developer: 'Nova Labs',
        version: '3.2.0',
        file_size: '54 MB',
        rating: 4.7,
        review_count: 18,
        icon_url: 'https://cdn.example.org/icons/nova-main.png',
        description_html: '<p>Fast mobile app overview.</p>',
        faqs: [{ question: 'Is it verified?', answer: '<p>Yes.</p>' }],
        sync_to_public: true,
      },
      {
        id: 'app-sim-1',
        slug: 'star-runner',
        name: 'Star Runner',
        category: 'Games',
        icon_url: 'https://cdn.example.org/icons/star-sim.png',
        sync_to_public: true,
      },
    ],
    news: [],
    videos: [],
  };

  const ssrRes = await injectSeoTags(BASE_TEMPLATE, '/app/nova-quest', 'https://example.com', '', richDataset);
  const head = ssrRes.html.slice(0, ssrRes.html.indexOf('</head>'));
  const descIdx = head.indexOf('<meta name="description"');
  const preloadIdx = head.indexOf('rel="preload" as="image"');
  const ogTitleIdx = head.indexOf('property="og:title"');

  assert.ok(preloadIdx > descIdx && preloadIdx < ogTitleIdx, 'LCP main logo preload must be hoisted right after description and before OG tags');
  assert.ok(head.includes('<link rel="preconnect" href="https://cdn.example.org" crossorigin>'), 'External icon origin must receive early preconnect');

  const appHtml = renderAppDetails('nova-quest', richDataset.apps, richDataset.settings, []);
  assert.ok(appHtml.includes('decoding="sync"'), 'Main app icon must use decoding="sync" for fastest LCP paint');
  assert.ok(appHtml.includes('src="https://cdn.example.org/icons/star-sim.png"') && appHtml.includes('loading="lazy" decoding="async" fetchpriority="low"'), 'Similar app icons in SSR must render lazy img with low fetchpriority instead of empty grey deferred placeholders');
  assert.ok(appHtml.includes('<form class="space-y-3.5">'), 'SSR review form must match hydrated ReviewForm markup 1:1');
  assert.ok(appHtml.includes('aria-label="Star Runner"'), 'Similar app links must expose explicit aria-label');
  assert.ok(appHtml.includes('<section aria-labelledby="ratings-reviews-heading"'), 'Reviews block must use semantic <section> linked to heading');
  assert.ok(appHtml.includes('id="ratings-reviews-heading"'), 'Ratings and reviews heading must have matching id');
  assert.ok(!appHtml.includes('text-zinc-400 dark:text-zinc-500">0/1000'), 'Review counter must use WCAG AA contrast');
  assert.ok(appHtml.includes('text-zinc-600 dark:text-zinc-400">No community reviews yet.'), 'Empty review prompt must use WCAG AA contrast');
});

test('security safeguards: spoofed proxy IP rejection, review HTML stripping, and public field allowlisting', async () => {
  const { resolveExpressClientIp } = await import('../routes/securityRoutes');
  const { stripPublicReviewHtml, toPublicReviewView } = await import('../routes/communityRoutes');

  // 1. Spoofed CF-Connecting-IP without valid CF-Ray or X-CF-Auth must fall back to req.ip
  const spoofedIp = resolveExpressClientIp(
    { ip: '198.51.100.10', socket: { remoteAddress: '198.51.100.10' } as any },
    { 'cf-connecting-ip': '203.0.113.99', 'x-forwarded-for': '203.0.113.88' },
    {}
  );
  assert.equal(spoofedIp, '198.51.100.10', 'Unauthenticated CF-Connecting-IP / X-Forwarded-For spoofing must be ignored');

  // 2. Valid X-CF-Auth secret allows trusted Cloudflare IP extraction
  const trustedIp = resolveExpressClientIp(
    { ip: '198.51.100.10', socket: { remoteAddress: '198.51.100.10' } as any },
    { 'cf-connecting-ip': '203.0.113.42', 'x-cf-auth': 'secret-cf-token' },
    { X_CF_AUTH_SECRET: 'secret-cf-token' }
  );
  assert.equal(trustedIp, '203.0.113.42', 'Authenticated Cloudflare proxy header should be honored');

  // 3. Review HTML stripping removes raw tags & control characters
  assert.equal(stripPublicReviewHtml('<script>alert(1)</script>Great <b>app</b>!'), 'alert(1)Great app!');

  // 4. Public review serializer omits internal moderation fields
  const serialized = toPublicReviewView({
    id: 'r1',
    appId: 'app-1',
    appSlug: 'nova-quest',
    userName: 'Asha',
    rating: 5,
    reviewText: 'Works smoothly',
    timestamp: '2026-04-01T00:00:00.000Z',
    helpful_count: 3,
    isPinned: false,
    source: 'community',
    reported: true,
    report_count: 4,
    status: 'published',
    adminReply: null,
  }) as any;
  assert.equal(serialized.reported, undefined, 'Public review JSON must not leak internal reported flag');
  assert.equal(serialized.report_count, undefined, 'Public review JSON must not leak internal report_count');
  assert.equal(serialized.status, undefined, 'Public review JSON must not leak internal moderation status');
  assert.equal(serialized.username, 'Asha');
});

test('all footer pages (legal, company, FAQ, developers, news, videos, categories, new-apps) deliver lean minified HTML, valid headings, zero prose bloat, safe SVG parity, and accurate LCP preloads', async () => {
  const footerDataset = {
    settings: {
      ...MOCK_DATASET.settings,
      support_email: 'help@example.com',
      privacy_content: '<h2>Privacy Overview</h2><p>Strict data handling <svg width="16" height="16" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle></svg>.</p>',
      terms_content: '<h2>Terms</h2><p>Standard service terms.</p>',
      ethics_discrimination_text: '<h2>Ethics</h2><p>Editorial independence policy.</p>',
      important_notice: '<h2>Notice</h2><p>Compliance disclosures.</p>',
      disclaimer_text: '<h2>Disclaimer</h2><p>Informational catalog notice.</p>',
      about_content: '<h2>About Us</h2><p>Platform mission statement.</p>',
      responsibility_content: '<h2>Responsibility</h2><p>Transparency standards.</p>',
      report_removal_content: '<h2>Removal Process</h2><p>Copyright takedown guide.</p>',
      developers: [
        {
          id: 'dev-1',
          name: 'Kiran Patel',
          role: 'Lead Reviewer',
          bio: 'Audits mobile releases.',
          avatar_url: 'https://res.cloudinary.com/demo/image/upload/v1/dev1.png',
          github: 'https://github.com/kiran',
        },
        {
          id: 'dev-2',
          name: 'Sam Lee',
          role: '',
          bio: 'Security researcher.',
        },
      ],
      website_faqs: [
        { id: 'f1', question: 'How are apps checked?', answer: '<p>Each listing is reviewed manually.</p>' },
      ],
    },
    apps: MOCK_DATASET.apps,
    news: [
      {
        id: 'n-1',
        slug: 'platform-speed-update',
        title: 'Platform Speed Update',
        category: 'Updates',
        image_url: 'https://res.cloudinary.com/demo/image/upload/v1/news-hero.jpg',
        content: '<p>Full news story.</p>',
        sync_to_public: true,
      },
    ],
    videos: [
      {
        id: 'v-1',
        slug: 'setup-walkthrough',
        title: 'Setup Walkthrough',
        description: 'Complete walkthrough guide.',
        youtube_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        created_at: '2026-03-10T00:00:00.000Z',
        sync_to_public: true,
      },
    ],
  };

  const legalAndFaqRoutes = [
    '/privacy',
    '/terms',
    '/ethics',
    '/notice',
    '/disclaimer',
    '/about',
    '/responsibility',
    '/report-removal',
    '/faq',
  ];

  const allFooterRoutes = [
    ...legalAndFaqRoutes,
    '/contact',
    '/developers',
    '/categories',
    '/new-apps',
    '/news',
    '/videos',
    '/videos/setup-walkthrough',
  ];

  for (const route of allFooterRoutes) {
    const ssrHtml = await getPagePreRender(route, footerDataset);
    assert.ok(ssrHtml.includes('<h1'), `Route ${route} must render an <h1>`);
    assert.ok(!ssrHtml.includes('javascript:void(0)'), `Route ${route} must never emit javascript:void(0)`);
    assert.ok(!/>\s*\n\s{4,}</.test(ssrHtml), `Route ${route} SSR HTML must be minified`);
    if (legalAndFaqRoutes.includes(route) || route === '/videos/setup-walkthrough') {
      assert.ok(!/\bprose\b/.test(ssrHtml), `Route ${route} must omit redundant .prose typography classes`);
    }

    const mainMatch = ssrHtml.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
    assert.ok(mainMatch, `Route ${route} must include <main> landmark`);
    const headingLevels = Array.from(mainMatch[1].matchAll(/<h([1-6])\b/gi)).map((m) => Number(m[1]));
    assert.ok(headingLevels.length > 0 && headingLevels[0] === 1, `Route ${route} <main> must start heading outline at <h1>`);
    for (let i = 1; i < headingLevels.length; i++) {
      assert.ok(
        headingLevels[i] <= headingLevels[i - 1] + 1,
        `Route ${route} skipped heading level: h${headingLevels[i - 1]} -> h${headingLevels[i]}`
      );
    }
  }

  const devsHtml = await getPagePreRender('/developers', footerDataset);
  assert.ok(devsHtml.includes('Lead Reviewer'));
  assert.ok(devsHtml.includes('fetchpriority="high"'), 'First developer avatar should prioritize eager paint');
  assert.ok(!devsHtml.includes('text-blue-600 dark:text-blue-400"></span>'), 'Empty developer role must not render an empty badge');

  const privacyInitial = optimizeInitialDataForRoute(footerDataset, '/privacy', null, null, null);
  assert.ok(privacyInitial.settings.privacy_content.includes('<svg'), 'initialDataOptimizer must preserve safe <svg> in legal content for 1:1 hydration parity');
  const privacySsr = await getPagePreRender('/privacy', footerDataset);
  assert.ok(privacySsr.includes('<svg'), 'SSR legal renderer must also preserve safe <svg>');

  const newsRes = await injectSeoTags(BASE_TEMPLATE, '/news', 'https://example.com', '', footerDataset);
  const newsHead = newsRes.html.slice(0, newsRes.html.indexOf('</head>'));
  assert.ok(newsHead.includes('rel="preload" as="image" href="https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_600/v1/news-hero.jpg"'), '/news must preload exact w_600 card cover URL');
  assert.ok(!newsHead.includes('rel="preload" as="image" href="https://res.cloudinary.com/demo/image/upload/f_auto,q_auto,w_120/v1/news-hero.jpg"'), '/news must not wastefully preload unused w_120 variant');

  const videosRes = await injectSeoTags(BASE_TEMPLATE, '/videos', 'https://example.com', '', footerDataset);
  const videosHead = videosRes.html.slice(0, videosRes.html.indexOf('</head>'));
  assert.ok(videosHead.includes('rel="preload" as="image" href="https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg"'), '/videos must preload first video thumbnail');
  assert.ok(videosHead.includes('"@type":"CollectionPage"') || videosHead.includes('"@type": "CollectionPage"'), '/videos must emit CollectionPage JSON-LD');
});

test('package.json and package-lock.json stay strictly synchronized for Cloudflare npm ci builds', () => {
  const rootDir = process.cwd();
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  const lock = JSON.parse(fs.readFileSync(path.join(rootDir, 'package-lock.json'), 'utf8'));
  const lockRoot = lock?.packages?.[''];
  assert.ok(lockRoot, 'package-lock.json must contain root packages[""] metadata');

  assert.deepEqual(
    lockRoot.dependencies || {},
    pkg.dependencies || {},
    'package-lock.json root dependencies must match package.json dependencies'
  );
  assert.deepEqual(
    lockRoot.devDependencies || {},
    pkg.devDependencies || {},
    'package-lock.json root devDependencies must match package.json devDependencies'
  );

  for (const depName of [...Object.keys(pkg.dependencies || {}), ...Object.keys(pkg.devDependencies || {})]) {
    assert.ok(
      lock.packages?.[`node_modules/${depName}`],
      `package-lock.json must resolve node_modules/${depName}`
    );
  }
});

test('GitHub Sync bundles include every public runtime dependency and honor Admin/Public split isolation', () => {
  const rootDir = process.cwd();
  const entries = [
    'src/main.tsx',
    'src/vite-env.d.ts',
    'scripts/prerender.ts',
    'scripts/build-api.js',
    'scripts/compress-dist.ts',
    'functions/_middleware.js',
    'functions/api/[[catchall]].js',
  ];

  const visited = new Set<string>();
  const exts = ['', '.ts', '.tsx', '.js', '.jsx', '.json', '.css', '/index.ts', '/index.tsx', '/index.js'];
  const resolveImport = (fromFile: string, spec: string): string | null => {
    if (!spec.startsWith('.')) return null;
    if (fromFile === 'src/main.tsx' && spec === './App') return 'src/AppPublic.tsx';
    const base = path.resolve(rootDir, path.dirname(fromFile), spec);
    for (const ext of exts) {
      const candidate = base + ext;
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return path.relative(rootDir, candidate).replace(/\\/g, '/');
      }
    }
    return null;
  };

  const walk = (relFile: string) => {
    if (visited.has(relFile)) return;
    visited.add(relFile);
    const fullPath = path.join(rootDir, relFile);
    if (!fs.existsSync(fullPath)) return;
    const content = fs.readFileSync(fullPath, 'utf8');
    const importRe = /(?:from\s+["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']\s*\)|require\s*\(\s*["']([^"']+)["']\s*\)|import\s+["']([^"']+)["'])/g;
    let match: RegExpExecArray | null;
    while ((match = importRe.exec(content)) !== null) {
      const spec = match[1] || match[2] || match[3] || match[4];
      if (!spec || spec.includes('?raw')) continue;
      const resolved = resolveImport(relFile, spec);
      if (resolved) walk(resolved);
    }
  };

  for (const entry of entries) walk(entry);

  const syncRoutesSrc = fs.readFileSync(path.join(rootDir, 'src/server/routes/githubSyncRoutes.ts'), 'utf8');
  const mCand = syncRoutesSrc.match(/const candidateFiles = \[([\s\S]*?)\];/);
  assert.ok(mCand, 'githubSyncRoutes.ts must define candidateFiles');
  const candidateSet = new Set(Array.from(mCand[1].matchAll(/["']([^"']+)["']/g)).map((m) => m[1]));

  const hookSrc = fs.readFileSync(path.join(rootDir, 'src/hooks/useGitHubSync.ts'), 'utf8');
  const mBund = hookSrc.match(/const BUNDLED_PUBLIC_CORE_FILES[^=]*= \{([\s\S]*?)\n\};/);
  assert.ok(mBund, 'useGitHubSync.ts must define BUNDLED_PUBLIC_CORE_FILES');
  const edgeBundleSet = new Set(Array.from(mBund[1].matchAll(/["']([^"']+)["']\s*:/g)).map((m) => m[1]));

  const viteSrc = fs.readFileSync(path.join(rootDir, 'vite.config.ts'), 'utf8');
  const mOpt = viteSrc.match(/const optionalPublicBundlePaths = \[([\s\S]*?)\];/);
  assert.ok(mOpt, 'vite.config.ts must define optionalPublicBundlePaths');
  for (const m of mOpt[1].matchAll(/["']([^"']+)["']/g)) {
    edgeBundleSet.add(m[1]);
  }

  const generatedDataFiles = new Set([
    'src/lib/staticData.json',
    'src/lib/staticData.ts',
    'src/lib/secureVault.ts',
    'src/lib/communityCatalogStats.json',
    'src/lib/communityStaticReviews.json',
  ]);

  const missingInServerSync = Array.from(visited).filter((f) => !candidateSet.has(f) && !generatedDataFiles.has(f));
  const missingInEdgeSync = Array.from(visited).filter((f) => !edgeBundleSet.has(f) && !generatedDataFiles.has(f));
  assert.deepEqual(missingInServerSync, [], `Missing public runtime files in githubSyncRoutes.ts: ${missingInServerSync.join(', ')}`);
  assert.deepEqual(missingInEdgeSync, [], `Missing public runtime files in edge GitHub Sync bundle: ${missingInEdgeSync.join(', ')}`);

  for (const f of candidateSet) {
    assert.ok(fs.existsSync(path.join(rootDir, f)), `candidateFiles entry must exist on disk: ${f}`);
  }

  const splitSyncYml = fs.readFileSync(path.join(rootDir, '.github/workflows/split-sync.yml'), 'utf8');
  const mAdminOnly = splitSyncYml.match(/ADMIN_ONLY_FILES=\(([\s\S]*?)\)/);
  const mPublicOnly = splitSyncYml.match(/PUBLIC_ONLY_FILES=\(([\s\S]*?)\)/);
  assert.ok(mAdminOnly && mPublicOnly, 'split-sync.yml must define ADMIN_ONLY_FILES and PUBLIC_ONLY_FILES');

  const adminOnlyList = Array.from(mAdminOnly[1].matchAll(/"([^"]+)"/g)).map((m) => m[1]);
  const publicOnlyList = Array.from(mPublicOnly[1].matchAll(/"([^"]+)"/g)).map((m) => m[1]);

  for (const pubFile of visited) {
    for (const adminEntry of adminOnlyList) {
      assert.ok(
        !(pubFile === adminEntry || (adminEntry.endsWith('/') && pubFile.startsWith(adminEntry))),
        `Public runtime file ${pubFile} collides with ADMIN_ONLY_FILES (${adminEntry})`
      );
    }
  }

  const rawImportPaths = Array.from(hookSrc.matchAll(/import\s+\w+\s+from\s+["']([^"']+\?raw)["']/g)).map((m) =>
    path.relative(rootDir, path.resolve(rootDir, 'src/hooks', m[1].replace(/\?raw$/, ''))).replace(/\\/g, '/')
  );
  for (const rawPath of rawImportPaths) {
    for (const pubOnlyEntry of publicOnlyList) {
      assert.ok(
        !(rawPath === pubOnlyEntry || (pubOnlyEntry.endsWith('/') && rawPath.startsWith(pubOnlyEntry))),
        `useGitHubSync.ts static ?raw import ${rawPath} must not reference PUBLIC_ONLY_FILES (${pubOnlyEntry})`
      );
    }
  }

  // Admin split-repo entrypoint isolation: every relative import from main.tsx (with AppAdmin) + AppAdmin.tsx
  // that is stripped by PUBLIC_ONLY_FILES / page pruning MUST have a fallback resolve alias in vite.config.ts.
  const isStrippedInAdmin = (relFile: string) => {
    for (const pubOnlyEntry of publicOnlyList) {
      if (relFile === pubOnlyEntry || (pubOnlyEntry.endsWith('/') && relFile.startsWith(pubOnlyEntry))) {
        return true;
      }
    }
    if (relFile.startsWith('src/pages/') && relFile !== 'src/pages/AdminDashboard.tsx' && relFile !== 'src/pages/AdminLogin.tsx') {
      return true;
    }
    return false;
  };
  const adminVisited = new Set<string>();
  const walkAdmin = (relFile: string) => {
    if (adminVisited.has(relFile)) return;
    adminVisited.add(relFile);
    if (isStrippedInAdmin(relFile)) return;
    const fullPath = path.join(rootDir, relFile);
    if (!fs.existsSync(fullPath)) return;
    const content = fs.readFileSync(fullPath, 'utf8');
    const importRe = /(?:from\s+["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']\s*\)|require\s*\(\s*["']([^"']+)["']\s*\)|import\s+["']([^"']+)["'])/g;
    let match: RegExpExecArray | null;
    while ((match = importRe.exec(content)) !== null) {
      const spec = match[1] || match[2] || match[3] || match[4];
      if (!spec || spec.includes('?raw')) continue;
      if (relFile === 'src/main.tsx' && spec === './App') {
        walkAdmin('src/AppAdmin.tsx');
        continue;
      }
      const resolved = resolveImport(relFile, spec);
      if (resolved) walkAdmin(resolved);
    }
  };
  walkAdmin('src/main.tsx');
  walkAdmin('src/AppAdmin.tsx');

  for (const relFile of adminVisited) {
    if (isStrippedInAdmin(relFile)) {
      const baseNoExt = relFile.replace(/^src\//, '').replace(/\.(ts|tsx|js|jsx)$/, '');
      const escapedSuffix = baseNoExt.replace(/\//g, '\\/');
      assert.ok(
        viteSrc.includes(escapedSuffix) && viteSrc.includes('dummy'),
        `Admin entrypoint dependency ${relFile} is stripped in Admin repo and must have a fallback alias in vite.config.ts`
      );
    }
  }
});

test('XML sitemaps enforce X-Robots-Tag: noindex, follow across all layers, robots.txt stays crawlable, and Google Search favicons follow 48px-multiple guidelines', async () => {
  const rootDir = process.cwd();
  const headersSrc = fs.readFileSync(path.join(rootDir, 'public/_headers'), 'utf8');
  const robotsSrc = fs.readFileSync(path.join(rootDir, 'public/robots.txt'), 'utf8');
  const vercelSrc = fs.readFileSync(path.join(rootDir, 'vercel.json'), 'utf8');
  const mwSrc = fs.readFileSync(path.join(rootDir, 'functions/_middleware.js'), 'utf8');
  const seoRoutesSrc = fs.readFileSync(path.join(rootDir, 'src/server/routes/seoRoutes.ts'), 'utf8');

  // 1. No layer may ever send X-Robots-Tag: all on sitemaps
  assert.ok(!mwSrc.includes("'X-Robots-Tag', 'all'"), 'functions/_middleware.js must never emit X-Robots-Tag: all');

  // 2. All layers send X-Robots-Tag: noindex, follow for XML sitemaps
  assert.ok(/\/\*\.xml[\s\S]*?X-Robots-Tag:\s*noindex,\s*follow/.test(headersSrc), 'public/_headers must set X-Robots-Tag: noindex, follow on /*.xml');
  assert.ok(/\/\*\.xml\.gz[\s\S]*?X-Robots-Tag:\s*noindex,\s*follow/.test(headersSrc), 'public/_headers must set X-Robots-Tag: noindex, follow on /*.xml.gz');
  assert.ok(vercelSrc.includes('"value": "noindex, follow"'), 'vercel.json must set X-Robots-Tag: noindex, follow on XML sitemaps');
  assert.ok(!vercelSrc.includes('31 Dec 2026'), 'vercel.json must not retain expiring 2026 Expires headers');
  assert.ok(seoRoutesSrc.includes("res.setHeader('X-Robots-Tag', 'noindex, follow')"), 'seoRoutes.ts must set X-Robots-Tag: noindex, follow on XML sitemaps and RSS');

  // 3. Agency-grade robots.txt rules: sitemaps & favicons crawlable, private/search-query paths disallowed
  assert.ok(!/Disallow:\s*\/?\*\.xml/i.test(robotsSrc), 'robots.txt must NEVER disallow *.xml sitemaps');
  assert.ok(!/Disallow:\s*\/sitemap/i.test(robotsSrc), 'robots.txt must NEVER disallow /sitemap*');
  assert.ok(!/Disallow:\s*\/favicon/i.test(robotsSrc), 'robots.txt must NEVER disallow /favicon*');
  assert.ok(robotsSrc.includes('User-agent: Google-Favicon') && robotsSrc.includes('User-agent: Googlebot-Image'));
  assert.ok(robotsSrc.includes('Allow: /sitemap.xml'));
  assert.ok(robotsSrc.includes('Sitemap: /sitemap.xml'));
  assert.ok(!robotsSrc.includes('https://example.com'), 'Master public/robots.txt must remain white-label');

  // 4. Execute Cloudflare Pages _middleware.js onRequest directly to verify headers & favicon healing
  const { onRequest } = await import('../../../functions/_middleware.js');

  const sitemapRes = await onRequest({
    request: new Request('https://brand.test/sitemap-categories.xml'),
    env: {},
    next: async () => new Response('<?xml version="1.0"?><urlset><url><loc>https://example.com/categories</loc></url></urlset>', {
      status: 200,
      headers: { 'Content-Type': 'application/xml; charset=utf-8' }
    })
  });
  assert.equal(sitemapRes.status, 200);
  assert.equal(sitemapRes.headers.get('x-robots-tag'), 'noindex, follow');
  assert.equal(sitemapRes.headers.get('content-type'), 'application/xml; charset=utf-8');
  const sitemapXml = await sitemapRes.text();
  assert.ok(sitemapXml.includes('https://brand.test/categories'));

  const robotsRes = await onRequest({
    request: new Request('https://brand.test/robots.txt'),
    env: {},
    next: async () => new Response(robotsSrc, {
      status: 200,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    })
  });
  assert.equal(robotsRes.status, 200);
  assert.equal(robotsRes.headers.get('content-type'), 'text/plain; charset=utf-8');
  assert.equal(robotsRes.headers.get('x-robots-tag'), 'noindex');
  const robotsBody = await robotsRes.text();
  assert.ok(robotsBody.includes('Sitemap: https://brand.test/sitemap.xml'));

  const aiCatalogRes = await onRequest({
    request: new Request('https://brand.test/ai-catalog.json'),
    env: {},
    next: async () => new Response('{"name":"test"}', {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    })
  });
  assert.equal(aiCatalogRes.headers.get('content-type'), 'application/json; charset=utf-8');
  assert.equal(aiCatalogRes.headers.get('x-robots-tag'), 'noindex');

  const searchQueryRes = await onRequest({
    request: new Request('https://brand.test/?q=poker'),
    env: {},
    next: async () => new Response('<!doctype html><html><head><title>Home</title></head><body></body></html>', {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' }
    })
  });
  assert.equal(searchQueryRes.headers.get('x-robots-tag'), 'noindex, follow');

  const healedHtmlRes = await onRequest({
    request: new Request('https://brand.test/'),
    env: { VITE_SITE_LOGO_URL: 'https://res.cloudinary.com/demo/image/upload/v1/brand.png', VITE_SITE_NAME: 'BrandTest' },
    next: async () => new Response('<!doctype html><html><head><link data-rh="true" rel="icon" href="data:,"></head><body></body></html>', {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' }
    })
  });
  const healedHtml = await healedHtmlRes.text();
  assert.ok(!healedHtml.includes('href="data:,"'), 'Edge branding heal must replace blank data:, icon');
  assert.ok(healedHtml.includes('href="https://brand.test/favicon-48x48.png"'));
  assert.ok(healedHtml.includes('href="https://brand.test/favicon.ico"'));
  assert.ok(!healedHtml.includes('sizes="16x16"'), 'Healed icons must not emit discouraged 16x16 favicon');

  // 5. SSR injectSeoTags emits Google-compliant 48px-multiple favicons (no 16x16 / 32x32)
  const ssrBrand = await injectSeoTags(BASE_TEMPLATE, '/', 'https://brand.test', '', MOCK_DATASET);
  assert.ok(ssrBrand.html.includes('href="https://brand.test/favicon.ico" sizes="any"'));
  assert.ok(ssrBrand.html.includes('sizes="48x48" href="https://brand.test/favicon-48x48.png"'));
  assert.ok(ssrBrand.html.includes('sizes="96x96" href="https://brand.test/favicon-96x96.png"'));
  assert.ok(ssrBrand.html.includes('sizes="144x144" href="https://brand.test/favicon-144x144.png"'));
  assert.ok(ssrBrand.html.includes('sizes="192x192" href="https://brand.test/android-chrome-192x192.png"'));
  assert.ok(ssrBrand.html.includes('rel="apple-touch-icon" sizes="180x180"'));
  assert.ok(!ssrBrand.html.includes('sizes="16x16"'), 'SSR head must not emit Google-discouraged 16x16 favicon');
  assert.ok(!ssrBrand.html.includes('sizes="32x32"'), 'SSR head must not emit non-48px-multiple 32x32 favicon');
});

test('Cloudflare Pages build, edge middleware, _headers, and split-sync enforce artifact isolation, lean deploys, and preview noindex', async () => {
  const rootDir = process.cwd();
  const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'));
  const compressSrc = fs.readFileSync(path.join(rootDir, 'scripts/compress-dist.ts'), 'utf8');
  const splitSyncYml = fs.readFileSync(path.join(rootDir, '.github/workflows/split-sync.yml'), 'utf8');
  const headersSrc = fs.readFileSync(path.join(rootDir, 'public/_headers'), 'utf8');

  // 1. package.json skips dist/server.cjs and build-api.js when CF_PAGES=1
  assert.ok(
    pkg.scripts.build.includes('test "$CF_PAGES" != "1" && test -f server.ts'),
    'package.json build script must skip dist/server.cjs on CF_PAGES=1 so Node bundles are never uploaded to Cloudflare static CDN'
  );
  assert.ok(
    pkg.scripts.build.includes('test "$CF_PAGES" != "1" && test -f scripts/build-api.js'),
    'package.json build script must skip Vercel-only build-api.js on CF_PAGES=1'
  );

  // 2. scripts/compress-dist.ts skips redundant .gz/.br sibling generation on CF_PAGES=1
  assert.ok(
    compressSrc.includes("process.env.CF_PAGES === '1'"),
    'scripts/compress-dist.ts must skip redundant .gz/.br sibling files on CF_PAGES=1 to protect Cloudflare Pages 20,000-file limit'
  );

  // 3. split-sync.yml isolates CLOUDFLARE_OPTIMIZATION_GUIDE.md and preserves Sitemap domain without clobbering updated robots.txt rules
  assert.ok(
    splitSyncYml.includes('"CLOUDFLARE_OPTIMIZATION_GUIDE.md"'),
    'split-sync.yml ADMIN_ONLY_FILES must include CLOUDFLARE_OPTIMIZATION_GUIDE.md'
  );
  assert.ok(
    !splitSyncYml.includes('cp -f public/robots.txt /tmp/public_catalog_preserve/sitemaps/robots.txt'),
    'split-sync.yml must not overwrite updated source public/robots.txt with stale target copy'
  );
  assert.ok(
    splitSyncYml.includes('prev_robots.txt'),
    'split-sync.yml must preserve only the target Sitemap origin into the updated public/robots.txt'
  );

  // 4. public/_headers covers exact security paths and stays well below Cloudflare Pages 100-rule limit
  for (const exactPath of ['/moreinfo', '/moreinfo/*', '/admin', '/admin/*', '/masterworld', '/masterworld/*', '/login', '/login/*']) {
    assert.ok(
      headersSrc.includes(`\n${exactPath}\n`),
      `public/_headers must include explicit no-store/noindex block for ${exactPath}`
    );
  }
  const headerRuleBlocks = headersSrc
    .split('\n')
    .filter((line) => line.startsWith('/') && !line.startsWith('/#'));
  assert.ok(
    headerRuleBlocks.length <= 100,
    `public/_headers must stay within Cloudflare Pages 100-rule limit (found ${headerRuleBlocks.length})`
  );

  // 5. Edge middleware hard-blocks /server.cjs, /.env, /.git and enforces noindex on *.pages.dev
  const { onRequest } = await import('../../../functions/_middleware.js');
  for (const blockedPath of ['/server.cjs', '/server.cjs.map', '/.env', '/.git/config']) {
    const blockedRes = await onRequest({
      request: new Request(`https://brand.test${blockedPath}`),
      env: {},
      next: async () => new Response('should-not-leak', { status: 200 }),
    });
    assert.equal(blockedRes.status, 404, `Edge middleware must hard-block ${blockedPath} with 404`);
  }

  const previewRes = await onRequest({
    request: new Request('https://my-site.pages.dev/'),
    env: {},
    next: async () => new Response('<!doctype html><html><head><title>Preview</title></head><body></body></html>', {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    }),
  });
  assert.equal(
    previewRes.headers.get('x-robots-tag'),
    'noindex, nofollow, noarchive',
    'Edge middleware must force X-Robots-Tag: noindex on *.pages.dev preview hosts'
  );

  // 6. linkService.ts must not contain static literal import('node:fs') / import('node:path') calls that trigger Cloudflare Wrangler warnings
  const linkServiceSrc = fs.readFileSync(path.join(rootDir, 'src/server/services/linkService.ts'), 'utf8');
  assert.ok(
    !/(?<!typeof\s)import\(\s*['"]node:(?:fs|path)['"]\s*\)/.test(linkServiceSrc),
    'linkService.ts must avoid static literal import("node:fs")/import("node:path") so Cloudflare Wrangler compiles Workers with zero warnings'
  );
});

test('all 8 legal/footer pages maintain strict 1:1 field-to-URL alignment across Admin, initialDataOptimizer, SSR pre-render, metaBuilder, and React pages with zero cross-contamination', async () => {
  const rootDir = process.cwd();

  const LEGAL_SPEC = [
    {
      route: '/about',
      pageFile: 'src/pages/About.tsx',
      contentKey: 'about_content',
      metaTitleKey: 'about_meta_title',
      metaDescKey: 'about_meta_description',
      sentinel: 'UNIQUE_SENTINEL_ABOUT_PAGE_01',
      metaTitle: 'About Sentinel Title 01',
      metaDesc: 'About Sentinel Description 01',
    },
    {
      route: '/privacy',
      pageFile: 'src/pages/Privacy.tsx',
      contentKey: 'privacy_content',
      metaTitleKey: 'privacy_meta_title',
      metaDescKey: 'privacy_meta_description',
      sentinel: 'UNIQUE_SENTINEL_PRIVACY_PAGE_02',
      metaTitle: 'Privacy Sentinel Title 02',
      metaDesc: 'Privacy Sentinel Description 02',
    },
    {
      route: '/terms',
      pageFile: 'src/pages/Terms.tsx',
      contentKey: 'terms_content',
      metaTitleKey: 'terms_meta_title',
      metaDescKey: 'terms_meta_description',
      sentinel: 'UNIQUE_SENTINEL_TERMS_PAGE_03',
      metaTitle: 'Terms Sentinel Title 03',
      metaDesc: 'Terms Sentinel Description 03',
    },
    {
      route: '/disclaimer',
      pageFile: 'src/pages/Disclaimer.tsx',
      contentKey: 'disclaimer_text',
      headingKey: 'disclaimer_heading',
      metaTitleKey: 'disclaimer_meta_title',
      metaDescKey: 'disclaimer_meta_description',
      sentinel: 'UNIQUE_SENTINEL_DISCLAIMER_PAGE_04',
      headingSentinel: 'UNIQUE_HEADING_DISCLAIMER_04',
      metaTitle: 'Disclaimer Sentinel Title 04',
      metaDesc: 'Disclaimer Sentinel Description 04',
    },
    {
      route: '/responsibility',
      pageFile: 'src/pages/Responsibility.tsx',
      contentKey: 'responsibility_content',
      metaTitleKey: 'responsibility_meta_title',
      metaDescKey: 'responsibility_meta_description',
      sentinel: 'UNIQUE_SENTINEL_RESPONSIBILITY_PAGE_05',
      metaTitle: 'Responsibility Sentinel Title 05',
      metaDesc: 'Responsibility Sentinel Description 05',
    },
    {
      route: '/report-removal',
      pageFile: 'src/pages/ReportRemoval.tsx',
      contentKey: 'report_removal_content',
      metaTitleKey: 'report_removal_meta_title',
      metaDescKey: 'report_removal_meta_description',
      sentinel: 'UNIQUE_SENTINEL_REPORT_REMOVAL_PAGE_06',
      metaTitle: 'Report Removal Sentinel Title 06',
      metaDesc: 'Report Removal Sentinel Description 06',
    },
    {
      route: '/ethics',
      pageFile: 'src/pages/Ethics.tsx',
      contentKey: 'ethics_discrimination_text',
      headingKey: 'ethics_heading',
      metaTitleKey: 'ethics_meta_title',
      metaDescKey: 'ethics_meta_description',
      sentinel: 'UNIQUE_SENTINEL_ETHICS_PAGE_07',
      headingSentinel: 'UNIQUE_HEADING_ETHICS_07',
      metaTitle: 'Ethics Sentinel Title 07',
      metaDesc: 'Ethics Sentinel Description 07',
    },
    {
      route: '/notice',
      pageFile: 'src/pages/Notice.tsx',
      contentKey: 'important_notice',
      headingKey: 'important_notice_heading',
      metaTitleKey: 'notice_meta_title',
      metaDescKey: 'notice_meta_description',
      sentinel: 'UNIQUE_SENTINEL_NOTICE_PAGE_08',
      headingSentinel: 'UNIQUE_HEADING_NOTICE_08',
      metaTitle: 'Notice Sentinel Title 08',
      metaDesc: 'Notice Sentinel Description 08',
    },
  ] as const;

  const settingsPayload: Record<string, any> = {
    ...MOCK_DATASET.settings,
    support_email: 'legal@example.com',
  };
  for (const spec of LEGAL_SPEC) {
    settingsPayload[spec.contentKey] = `<p>${spec.sentinel}</p>`;
    settingsPayload[spec.metaTitleKey] = spec.metaTitle;
    settingsPayload[spec.metaDescKey] = spec.metaDesc;
    if ('headingKey' in spec && spec.headingKey && 'headingSentinel' in spec && spec.headingSentinel) {
      settingsPayload[spec.headingKey] = spec.headingSentinel;
    }
  }
  const isolatedDataset = { ...MOCK_DATASET, settings: settingsPayload };

  const adminTabSrc = fs.readFileSync(path.join(rootDir, 'src/components/admin/AdminSettingsTab.tsx'), 'utf8');
  const appPublicSrc = fs.readFileSync(path.join(rootDir, 'src/AppPublic.tsx'), 'utf8');
  const publicFooterSrc = fs.readFileSync(path.join(rootDir, 'src/components/public/PublicFooter.tsx'), 'utf8');
  const commonSsrSrc = fs.readFileSync(path.join(rootDir, 'src/seo/renderers/common.ts'), 'utf8');

  for (const spec of LEGAL_SPEC) {
    // 1. AdminSettingsTab binds the exact field name and displays the exact public URL badge
    assert.ok(
      adminTabSrc.includes(`name="${spec.contentKey}"`),
      `AdminSettingsTab.tsx must expose input/textarea name="${spec.contentKey}"`
    );
    assert.ok(
      adminTabSrc.includes(`URL: ${spec.route}`),
      `AdminSettingsTab.tsx must display explicit URL badge "URL: ${spec.route}" for ${spec.contentKey}`
    );

    // 2. Client React page component reads ONLY its own canonical field and declares its own routePath
    const pageSrc = fs.readFileSync(path.join(rootDir, spec.pageFile), 'utf8');
    assert.ok(
      pageSrc.includes(`routePath="${spec.route}"`),
      `${spec.pageFile} must bind routePath="${spec.route}"`
    );
    assert.ok(
      pageSrc.includes(`settings?.${spec.contentKey}`),
      `${spec.pageFile} must read settings?.${spec.contentKey}`
    );
    for (const other of LEGAL_SPEC) {
      if (other.route === spec.route) continue;
      assert.ok(
        !pageSrc.includes(other.contentKey),
        `${spec.pageFile} must never reference another legal page field (${other.contentKey})`
      );
    }

    // 3. Router and both CSR/SSR footers link to the exact route
    assert.ok(appPublicSrc.includes(`path="${spec.route}"`), `AppPublic.tsx must route path="${spec.route}"`);
    assert.ok(
      publicFooterSrc.includes(`to: '${spec.route}'`) || publicFooterSrc.includes(`to="${spec.route}"`),
      `PublicFooter.tsx must link to "${spec.route}"`
    );
    assert.ok(commonSsrSrc.includes(`href="${spec.route}"`), `SSR footer in common.ts must link href="${spec.route}"`);

    // 4. initialDataOptimizer keeps ONLY this route's content key and strips all 7 sibling legal fields
    const optimized = optimizeInitialDataForRoute(isolatedDataset, spec.route, null, null, null);
    assert.ok(
      String(optimized.settings?.[spec.contentKey] || '').includes(spec.sentinel),
      `optimizeInitialDataForRoute("${spec.route}") must preserve ${spec.contentKey}`
    );
    for (const other of LEGAL_SPEC) {
      if (other.route === spec.route) continue;
      assert.equal(
        optimized.settings?.[other.contentKey],
        undefined,
        `optimizeInitialDataForRoute("${spec.route}") must strip sibling field ${other.contentKey}`
      );
    }

    // 5. Full SSR pre-render + injectSeoTags renders ONLY this route's sentinel, canonical, meta title & description
    const rendered = await injectSeoTags(BASE_TEMPLATE, spec.route, 'https://example.com', '', isolatedDataset);
    assert.ok(
      rendered.html.includes(spec.sentinel),
      `SSR output for ${spec.route} must include its own content sentinel (${spec.sentinel})`
    );
    assert.ok(
      rendered.html.includes(`rel="canonical" href="https://example.com${spec.route}"`),
      `SSR output for ${spec.route} must emit exact canonical URL`
    );
    assert.ok(
      rendered.html.includes(spec.metaTitle),
      `SSR output for ${spec.route} must emit its own meta title`
    );
    assert.ok(
      rendered.html.includes(spec.metaDesc),
      `SSR output for ${spec.route} must emit its own meta description`
    );
    if ('headingSentinel' in spec && spec.headingSentinel) {
      assert.ok(
        rendered.html.includes(spec.headingSentinel),
        `SSR output for ${spec.route} must emit its custom heading (${spec.headingSentinel})`
      );
    }
    for (const other of LEGAL_SPEC) {
      if (other.route === spec.route) continue;
      assert.ok(
        !rendered.html.includes(other.sentinel),
        `Cross-contamination detected! Route ${spec.route} leaked ${other.route}'s content (${other.sentinel})`
      );
    }
  }
});

test('Contact Us page enforces ONLY the 5 required options, Admin editability, strict validation, and zero hardcoded domains or fake contact details', async () => {
  // 1. Pure contactUtils validation & normalization
  assert.equal(normalizeSupportEmail('  abuse@desk.test  '), 'abuse@desk.test');
  assert.equal(normalizeSupportEmail('mailto:abuse@desk.test'), 'abuse@desk.test');
  assert.equal(normalizeSupportEmail('not-an-email'), '');

  assert.deepEqual(normalizeTelegramSupport('@official_desk'), {
    href: 'https://t.me/official_desk',
    handleLabel: '@official_desk',
  });
  assert.deepEqual(normalizeTelegramSupport('https://t.me/official_desk'), {
    href: 'https://t.me/official_desk',
    handleLabel: '@official_desk',
  });
  assert.equal(normalizeTelegramSupport('javascript:alert(1)'), null);
  assert.equal(normalizeTelegramSupport('data:text/html,boom'), null);

  assert.equal(isValidOptionalTargetUrl(''), true);
  assert.equal(isValidOptionalTargetUrl('/app/sample-slug'), true);
  assert.equal(isValidOptionalTargetUrl('https://portal.test/app/sample'), true);
  assert.equal(isValidOptionalTargetUrl('javascript:alert(1)'), false);
  assert.equal(isValidOptionalTargetUrl('ftp://invalid.test/file'), false);

  assert.deepEqual([...CONTACT_FORM_CATEGORIES], [
    'General Inquiry',
    'Report Broken Link',
    'Content / Copyright Removal Request',
    'App Listing Update',
  ]);

  const invalidCategoryRes = validateContactSubmission({
    name: 'Sam',
    email: 'sam@desk.test',
    category: 'Billing Support',
    targetUrl: '',
    message: 'Testing invalid category rejection.',
  });
  assert.equal(invalidCategoryRes.ok, false);

  const invalidUrlRes = validateContactSubmission({
    name: 'Sam',
    email: 'sam@desk.test',
    category: 'Report Broken Link',
    targetUrl: 'javascript:alert(1)',
    message: 'Testing invalid URL rejection.',
  });
  assert.equal(invalidUrlRes.ok, false);

  const validRes = validateContactSubmission({
    name: 'Sam',
    email: 'sam@desk.test',
    category: 'Content / Copyright Removal Request',
    targetUrl: '/app/demo-app',
    message: 'Please remove outdated screenshots.',
  });
  assert.equal(validRes.ok, true);
  if (validRes.ok) {
    assert.equal(validRes.data.category, 'Content / Copyright Removal Request');
    assert.equal(validRes.data.targetUrl, '/app/demo-app');
  }

  // 2. SSR renderContact uses Admin values and contains ONLY the 5 required options
  const customSettings = {
    support_email: 'abuse@custom-desk.test',
    helpline_telegram: '@custom_helpdesk',
    contact_telegram_warning: 'CUSTOM_TG_WARNING: Verify the handle carefully.',
    contact_response_time_text: 'CUSTOM_SLA: Reviewed within 24 to 72 hours.',
    contact_directory_disclaimer_text: 'CUSTOM_SCOPE: Independent informational directory only.',
    contact_meta_title: 'Contact Helpdesk',
    contact_meta_description: 'Reach support and abuse review team.',
  };

  const ssrContact = renderContact(customSettings);
  assert.ok(ssrContact.includes('href="mailto:abuse@custom-desk.test"'), 'SSR Contact must render clickable mailto link');
  assert.ok(ssrContact.includes('Copy Email'), 'SSR Contact must render Copy Email button');
  assert.ok(ssrContact.includes('href="https://t.me/custom_helpdesk"'), 'SSR Contact must render Telegram link');
  assert.ok(ssrContact.includes('@custom_helpdesk'), 'SSR Contact must render Telegram handle');
  assert.ok(ssrContact.includes('CUSTOM_TG_WARNING: Verify the handle carefully.'));
  assert.ok(ssrContact.includes('CUSTOM_SLA: Reviewed within 24 to 72 hours.'));
  assert.ok(ssrContact.includes('CUSTOM_SCOPE: Independent informational directory only.'));

  // Exact 4 category options and ONLY the required form inputs
  for (const cat of CONTACT_FORM_CATEGORIES) {
    assert.ok(ssrContact.includes(`value="${cat}"`), `SSR Contact must include category option: ${cat}`);
  }
  const optionMatches = ssrContact.match(/<option\b/g) || [];
  assert.equal(optionMatches.length, 4, 'Category dropdown must contain ONLY the 4 required options');

  const inputMatches = ssrContact.match(/<input\b/g) || [];
  assert.equal(inputMatches.length, 3, 'Form must contain ONLY 3 <input> fields (Name, Email, optional Target Page URL)');
  const textareaMatches = ssrContact.match(/<textarea\b/g) || [];
  assert.equal(textareaMatches.length, 1, 'Form must contain ONLY 1 <textarea> field (Message)');
  const selectMatches = ssrContact.match(/<select\b/g) || [];
  assert.equal(selectMatches.length, 1, 'Form must contain ONLY 1 <select> field (Category)');

  // Zero fake addresses, phone numbers, Live Chat, or extra social links
  for (const forbidden of ['Dwarka', 'New Delhi', 'Live Chat', 'tel:', 'whatsapp', 'facebook.com', 'instagram.com', 'twitter.com', 'youtube.com']) {
    assert.ok(
      !ssrContact.toLowerCase().includes(forbidden.toLowerCase()),
      `SSR Contact must NOT contain removed/forbidden element: ${forbidden}`
    );
  }

  // 3. Default Contact rendering must contain ZERO hardcoded domain names
  const defaultSsrContact = renderContact({});
  assert.ok(!/example\.com|yourdomain\.com|alyonogame/i.test(defaultSsrContact), 'Default Contact SSR must not hardcode domain names');

  const contactSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/pages/Contact.tsx'), 'utf8');
  assert.ok(!/Dwarka|New Delhi|Live Chat|example\.com|yourdomain\.com|alyonogame/i.test(contactSrc), 'Contact.tsx must not contain fake addresses, Live Chat, or hardcoded domains');

  // 4. initialDataOptimizer preserves all 5 Contact Admin fields on /contact
  const optimizedContact = optimizeInitialDataForRoute(
    { ...MOCK_DATASET, settings: { ...MOCK_DATASET.settings, ...customSettings } },
    '/contact',
    null,
    null,
    null
  );
  assert.equal(optimizedContact.settings?.support_email, customSettings.support_email);
  assert.equal(optimizedContact.settings?.helpline_telegram, customSettings.helpline_telegram);
  assert.equal(optimizedContact.settings?.contact_telegram_warning, customSettings.contact_telegram_warning);
  assert.equal(optimizedContact.settings?.contact_response_time_text, customSettings.contact_response_time_text);
  assert.equal(optimizedContact.settings?.contact_directory_disclaimer_text, customSettings.contact_directory_disclaimer_text);

  // 5. AdminSettingsTab exposes all 5 editable Contact fields with zero duplicate input names
  const adminSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/admin/AdminSettingsTab.tsx'), 'utf8');
  for (const fieldName of [
    'support_email',
    'helpline_telegram',
    'contact_telegram_warning',
    'contact_response_time_text',
    'contact_directory_disclaimer_text',
  ]) {
    const matches = adminSrc.match(new RegExp(`name="${fieldName}"`, 'g')) || [];
    assert.equal(matches.length, 1, `AdminSettingsTab.tsx must have exactly 1 input/textarea with name="${fieldName}"`);
  }
});

test('360-degree Sitemap, RSS 2.0 discovery, future-date clamping, Last-Modified/ETag, Edge canonical parity, prerender filter parity, and zero orphan pages', async () => {
  const rootDir = process.cwd();

  const fullCatalog = {
    settings: {
      site_title: 'CrawlHub',
      seo_description: 'Verified directory catalog.',
      categories: ['Games', 'Utilities'],
      last_updated: '2026-10-05T10:00:00.000Z',
      logo_url: 'https://res.cloudinary.com/demo/image/upload/v1/crawlhub.png',
      developers: [
        { name: 'Riya', avatar_url: 'https://res.cloudinary.com/demo/image/upload/v1/riya.png' },
      ],
    },
    apps: [
      {
        id: 'app-1',
        slug: 'speed-app',
        name: 'Speed App',
        category: 'Games',
        updated_at: '2026-11-20T12:30:00.000Z',
        screenshots: ['https://res.cloudinary.com/demo/image/upload/v1/shot1.png'],
        sync_to_public: true,
      },
      {
        id: 'app-soon',
        slug: 'coming-soon-app',
        name: 'Coming Soon App',
        category: 'Utilities',
        publish_date: '2099-01-01T00:00:00.000Z',
        created_at: '2026-11-10T08:00:00.000Z',
        sync_to_public: true,
      },
      {
        id: 'app-draft',
        slug: 'hidden-draft-app',
        name: 'Hidden Draft App',
        category: 'Secret',
        is_draft: true,
        updated_at: '2026-12-01T00:00:00.000Z',
        sync_to_public: true,
      },
    ],
    news: [
      {
        id: 'news-1',
        slug: 'release-notes',
        title: 'Release Notes ]]> Safe',
        seo_description: 'Latest updates for users.',
        published_at: '2026-11-25T15:00:00.000Z',
        sync_to_public: true,
      },
    ],
    videos: [
      {
        id: 'vid-older',
        slug: 'older-guide',
        title: 'Older Guide',
        youtube_url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        created_at: '2026-10-12T00:00:00.000Z',
        sync_to_public: true,
      },
      {
        id: 'vid-newer-id-only',
        title: 'Newer Guide ' + 'X'.repeat(120),
        description: 'Detailed walkthrough description.',
        youtube_url: 'https://youtu.be/dQw4w9WgXcQ',
        created_at: '2026-11-28T09:00:00.000Z',
        sync_to_public: true,
      },
    ],
  };

  // 1. Zero duplicate URLs across ALL 6 sub-sitemaps referenced by sitemap.xml
  const allSitemaps = generateAllSitemaps(fullCatalog, 'https://brand.test');
  const indexXml = allSitemaps['sitemap.xml'];
  const referencedSubSitemaps = Array.from(indexXml.matchAll(/<loc>https:\/\/brand\.test\/([^<]+)<\/loc>/g)).map((m) => m[1]);
  assert.deepEqual(referencedSubSitemaps.sort(), [
    'sitemap-apps.xml',
    'sitemap-categories.xml',
    'sitemap-developers.xml',
    'sitemap-news.xml',
    'sitemap-static.xml',
    'sitemap-videos.xml',
  ]);

  const globalSeenLocs = new Map<string, string>();
  for (const subName of referencedSubSitemaps) {
    const xml = (allSitemaps as Record<string, string>)[subName];
    const locs = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g)).map((m) => m[1]);
    assert.ok(locs.length > 0, `Sub-sitemap ${subName} must contain at least 1 URL`);
    for (const loc of locs) {
      assert.ok(
        !globalSeenLocs.has(loc),
        `Duplicate URL "${loc}" found in both ${globalSeenLocs.get(loc)} and ${subName}`
      );
      globalSeenLocs.set(loc, subName);
    }
  }

  // 2. Empty sub-sitemaps are omitted from master sitemap.xml so Google Search Console never sees empty/duplicate feeds
  const emptyMaster = generateMasterSitemapXml([], [], [], 'https://brand.test', fullCatalog.settings);
  assert.ok(!emptyMaster.includes('sitemap-apps.xml'), 'Master sitemap index must omit empty sitemap-apps.xml');
  assert.ok(!emptyMaster.includes('sitemap-news.xml'), 'Master sitemap index must omit empty sitemap-news.xml');
  assert.ok(!emptyMaster.includes('sitemap-videos.xml'), 'Master sitemap index must omit empty sitemap-videos.xml');
  assert.ok(emptyMaster.includes('sitemap-static.xml'));
  assert.ok(emptyMaster.includes('sitemap-categories.xml'));
  assert.ok(emptyMaster.includes('sitemap-developers.xml'));

  // 3. Accurate <lastmod> propagation & strict future-date clamping (2099-01-01 must NEVER appear)
  assert.equal(formatSitemapDate('2099-01-01T00:00:00.000Z', STABLE_BASELINE_DATE), STABLE_BASELINE_DATE);
  assert.ok(!allSitemaps['sitemap-apps.xml'].includes('2099-01-01'), 'Coming-soon future publish_date must be clamped');
  assert.ok(allSitemaps['sitemap-apps.xml'].includes('2026-11-10T08:00:00+00:00'), 'Coming-soon app should fall back to valid created_at');
  assert.ok(!allSitemaps['sitemap-apps.xml'].includes('showing gameplay'), 'Screenshots must not emit deprecated hardcoded "showing gameplay" caption');
  assert.ok(!allSitemaps['sitemap-apps.xml'].includes('hidden-draft-app'), 'Draft apps must never leak into sitemap-apps.xml');

  // Homepage in sitemap-static.xml reflects newest catalog/video/news timestamp (2026-11-28), not stale settings date (2026-10-05)
  assert.ok(
    allSitemaps['sitemap-static.xml'].includes('<loc>https://brand.test/</loc>\n    <lastmod>2026-11-28T09:00:00+00:00</lastmod>'),
    'Homepage <lastmod> in sitemap-static.xml must propagate latest catalog/news/video timestamp'
  );
  // Developers sitemap falls back to settings.last_updated (2026-10-05) when developers have no individual timestamps
  assert.ok(
    allSitemaps['sitemap-developers.xml'].includes('<lastmod>2026-10-05T10:00:00+00:00</lastmod>'),
    'Developers sitemap <lastmod> must fall back to settingsDate instead of frozen baseline'
  );
  // Videos sitemap sorts newest-first & caps <video:title> <= 100 chars
  const vidLocs = Array.from(allSitemaps['sitemap-videos.xml'].matchAll(/<loc>([^<]+)<\/loc>/g)).map((m) => m[1]);
  assert.equal(vidLocs[0], 'https://brand.test/videos/vid-newer-id-only', 'Videos sitemap must sort newest-first and support id-fallback');
  const vidTitleMatch = allSitemaps['sitemap-videos.xml'].match(/<video:title>([^<]+)<\/video:title>/);
  assert.ok(vidTitleMatch && vidTitleMatch[1].length <= 100, 'Google Video Sitemap <video:title> must be <= 100 characters');

  // 4. Unified RSS 2.0 feed includes both apps & news, escapes CDATA safely, and SSR <head> advertises /rss.xml
  const rssXml = generateRssFeedXml(fullCatalog, 'https://brand.test');
  assert.ok(rssXml.includes('xmlns:atom="http://www.w3.org/2005/Atom"'));
  assert.ok(rssXml.includes('<atom:link href="https://brand.test/rss.xml" rel="self" type="application/rss+xml" />'));
  assert.ok(rssXml.includes('<guid isPermaLink="true">https://brand.test/app/speed-app</guid>'));
  assert.ok(rssXml.includes('<guid isPermaLink="true">https://brand.test/news/release-notes</guid>'));
  assert.ok(rssXml.includes(']]]]><![CDATA[>'), 'RSS CDATA escaping must sanitize embedded ]]> sequences');
  assert.ok(!rssXml.includes('hidden-draft-app'), 'Draft apps must never appear in rss.xml');
  assert.ok(extractMaxLastmodFromXml(allSitemaps['sitemap-apps.xml']) instanceof Date);
  assert.ok(computeWeakEtag(rssXml).startsWith('W/"'));

  const ssrHome = await injectSeoTags(BASE_TEMPLATE, '/', 'https://brand.test', '', fullCatalog);
  assert.ok(
    ssrHome.html.includes('rel="alternate" type="application/rss+xml"') && ssrHome.html.includes('href="https://brand.test/rss.xml"'),
    'Indexable SSR HTML <head> must advertise /rss.xml auto-discovery link'
  );

  // 5. Shared robots.txt allows sitemaps, gzipped sitemaps, and rss.xml
  const robotsLive = buildRobotsTxt('https://brand.test');
  assert.ok(robotsLive.includes('Allow: /sitemap*.xml.gz'));
  assert.ok(robotsLive.includes('Allow: /rss.xml'));
  assert.ok(robotsLive.includes('Sitemap: https://brand.test/sitemap.xml'));

  // 6. Cloudflare Edge _middleware.js: 301 index aliases, homepage trailing-slash canonical + Link header, ETag/304 & Last-Modified, and /rss.xml edge serving
  const { onRequest } = await import('../../../functions/_middleware.js');

  const legacyAliasRes = await onRequest({
    request: new Request('https://brand.test/sitemap_index.xml'),
    env: {},
    next: async () => new Response('not found', { status: 404 }),
  });
  assert.equal(legacyAliasRes.status, 301, '/sitemap_index.xml must 301-redirect to /sitemap.xml');
  assert.equal(legacyAliasRes.headers.get('location'), 'https://brand.test/sitemap.xml');

  const edgeRssRes = await onRequest({
    request: new Request('https://brand.test/rss.xml'),
    env: {},
    next: async () => new Response('not found', { status: 404 }),
  });
  assert.equal(edgeRssRes.status, 200, 'Cloudflare Edge must serve /rss.xml even if static file is missing');
  assert.equal(edgeRssRes.headers.get('x-robots-tag'), 'noindex, follow');
  assert.ok(edgeRssRes.headers.get('etag'), 'Edge /rss.xml must emit deterministic ETag');
  assert.ok(edgeRssRes.headers.get('last-modified'), 'Edge /rss.xml must emit Last-Modified header');
  const rssEtag = edgeRssRes.headers.get('etag')!;
  const rssBody = await edgeRssRes.text();
  assert.ok(rssBody.includes('<rss version="2.0"'));

  const edgeRss304 = await onRequest({
    request: new Request('https://brand.test/rss.xml', { headers: { 'If-None-Match': rssEtag } }),
    env: {},
    next: async () => new Response('not found', { status: 404 }),
  });
  assert.equal(edgeRss304.status, 304, 'Matching If-None-Match on Edge XML/RSS must return 304 Not Modified');

  const edgeHomeHtmlRes = await onRequest({
    request: new Request('https://brand.test/'),
    env: {},
    next: async () =>
      new Response(
        '<!doctype html><html><head><link rel="canonical" href="https://example.com/"><meta property="og:url" content="https://example.com/"></head><body></body></html>',
        { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
      ),
  });
  assert.equal(edgeHomeHtmlRes.headers.get('link'), '<https://brand.test/>; rel="canonical"', 'Edge homepage must emit Link canonical header with trailing slash');
  assert.equal(edgeHomeHtmlRes.headers.get('vary'), 'Accept-Encoding', 'Edge public HTML must use Vary: Accept-Encoding');
  const edgeHomeHtml = await edgeHomeHtmlRes.text();
  assert.ok(edgeHomeHtml.includes('rel="canonical" href="https://brand.test/"'), 'Edge homepage canonical must preserve trailing slash matching sitemap-static.xml');

  // 7. Express server.ts Vary header & prerender.ts filter parity & zero orphan /faq link
  const serverSrc = fs.readFileSync(path.join(rootDir, 'server.ts'), 'utf8');
  assert.ok(
    serverSrc.includes("'Vary': isGatewayPath ? 'Accept-Encoding, User-Agent' : 'Accept-Encoding'"),
    'server.ts must not fragment CDN/Googlebot cache with Vary: User-Agent on normal public pages'
  );
  const prerenderSrc = fs.readFileSync(path.join(rootDir, 'scripts/prerender.ts'), 'utf8');
  assert.ok(prerenderSrc.includes('filter(isSitemapPublicApp)'), 'prerender.ts must filter apps with isSitemapPublicApp');
  assert.ok(prerenderSrc.includes('filter(isSitemapPublicNews)'), 'prerender.ts must filter news with isSitemapPublicNews');
  assert.ok(prerenderSrc.includes('filter(isSitemapPublicVideo)'), 'prerender.ts must filter videos with isSitemapPublicVideo');
  assert.ok(prerenderSrc.includes("generateRssFeedXml("), 'prerender.ts must generate dist/rss.xml and public/rss.xml');

  const publicFooterSrc = fs.readFileSync(path.join(rootDir, 'src/components/public/PublicFooter.tsx'), 'utf8');
  const ssrFooterHtml = renderFooter(fullCatalog.settings);
  assert.ok(publicFooterSrc.includes("to: '/faq'"), 'PublicFooter.tsx must link /faq so it is not orphaned');
  assert.ok(ssrFooterHtml.includes('href="/faq"'), 'SSR footer must link /faq for 1:1 crawler parity');
});

test('trailing-slash stability, vercel.json redirects/rewrites, and SSR-to-React DOM parity', async () => {
  const rootDir = process.cwd();
  const vercelCfg = JSON.parse(fs.readFileSync(path.join(rootDir, 'vercel.json'), 'utf8'));
  assert.ok(Array.isArray(vercelCfg.redirects) && vercelCfg.redirects.length > 0, 'vercel.json must define permanent redirects');
  const slashRedirect = vercelCfg.redirects.find(
    (r: any) => r.source === '/:path+/' && r.destination === '/:path+' && r.statusCode === 301
  );
  assert.ok(slashRedirect, 'vercel.json must issue strict HTTP 301 to strip trailing slashes on non-root routes before rewrites');
  assert.equal(slashRedirect.permanent, undefined, 'vercel.json trailing-slash redirect must use statusCode: 301 (not permanent: true which sends 308)');
  const hasGatewayRewrite = (vercelCfg.rewrites || []).some(
    (r: any) => r.source === '/moreinfo/(.*)' && r.destination === '/gateway.html'
  );
  assert.ok(hasGatewayRewrite, 'vercel.json must rewrite /moreinfo/(.*) to /gateway.html');

  // Edge middleware must 301 strip trailing slashes on non-root public paths and never emit /masterworld/ in robots.txt
  const { onRequest } = await import('../../../functions/_middleware.js');
  const slashRes = await onRequest({
    request: new Request('https://brand.test/app/sample-app/'),
    env: {},
    next: async () => new Response('ok', { status: 200 }),
  });
  assert.equal(slashRes.status, 301, 'Edge middleware must 301 redirect trailing-slash app URL');
  assert.equal(slashRes.headers.get('location'), 'https://brand.test/app/sample-app');

  const multiSlashRes = await onRequest({
    request: new Request('https://brand.test/app/sample-app///?ref=nav'),
    env: {},
    next: async () => new Response('ok', { status: 200 }),
  });
  assert.equal(multiSlashRes.status, 301, 'Edge middleware must 301 collapse duplicate/trailing slashes');
  assert.equal(multiSlashRes.headers.get('location'), 'https://brand.test/app/sample-app?ref=nav');

  const edgeRobotsRes = await onRequest({
    request: new Request('https://brand.test/robots.txt'),
    env: {},
    next: async () => new Response('not found', { status: 404 }),
  });
  const edgeRobotsTxt = await edgeRobotsRes.text();
  assert.ok(!/masterworld/i.test(edgeRobotsTxt), 'Edge robots.txt must not leak /masterworld/');

  // Edge 404 recovery must inject _ssrPath and window.__SSR_PATH__ to avoid review skeleton flash
  const middlewareSrc = fs.readFileSync(path.join(rootDir, 'functions/_middleware.js'), 'utf8');
  assert.ok(
    middlewareSrc.includes('window.__SSR_PATH__') && middlewareSrc.includes('_ssrPath: initialData._ssrPath || canonicalPath'),
    'Edge serveRecoveredSpa must emit window.__SSR_PATH__ and _ssrPath'
  );

  // Public interactive CSS seed must exist & remain isolated from /moreinfo gateway seed
  const { PUBLIC_INTERACTIVE_CSS_SEED, GATEWAY_CSS_CLASS_SEED } = await import('../../seo/criticalCss');
  assert.ok(PUBLIC_INTERACTIVE_CSS_SEED.includes('bg-blue-600') || PUBLIC_INTERACTIVE_CSS_SEED.length > 20, 'PUBLIC_INTERACTIVE_CSS_SEED must be populated');
  assert.ok(!GATEWAY_CSS_CLASS_SEED.includes('ratings-reviews-heading'), 'Gateway CSS seed must stay isolated from public app sections');

  // cssPruner must decode HTML entities in class attributes
  const { extractHtmlClasses } = await import('../../seo/cssPruner');
  const decodedClasses = extractHtmlClasses('<div class="[&amp;::-webkit-details-marker]:hidden data-[state=&#39;open&#39;]:block"></div>');
  assert.ok(decodedClasses.has('[&::-webkit-details-marker]:hidden'), 'extractHtmlClasses must decode &amp;');
  assert.ok(decodedClasses.has("data-[state='open']:block"), 'extractHtmlClasses must decode &#39;');

  // SSR home must emit zero sr-only cloaked headings and zero animate-fade-in wrapper flash
  const sampleApps = [
    { id: 'a1', slug: 'alpha-app', name: 'Alpha App', category: 'Games', rating: 4.5, is_new: true, sync_to_public: true },
  ];
  const sampleDataset = {
    apps: sampleApps,
    news: [],
    videos: [],
    settings: { site_title: 'Test', categories: ['All Apps', 'Games'], hero_title_visible: false },
  };
  const ssrHome = await getPagePreRender('/', sampleDataset);
  assert.ok(!/class="sr-only"/i.test(ssrHome), 'SSR home must not emit sr-only cloaked headings');
  assert.ok(!ssrHome.includes('animate-fade-in'), 'SSR home New Additions must not replay animate-fade-in');

  // #server-critical-css must strictly precede #vite-inline-css in both fresh and pre-inlined template modes
  const { injectSeoTags } = await import('../../seoHelper');
  const rawTpl = `<!doctype html><html><head><link rel="stylesheet" href="/assets/style-test.css"><!--INITIAL_DATA_SCRIPT--></head><body><div id="root"></div></body></html>`;
  const appInjected = await injectSeoTags(rawTpl, '/app/alpha-app', 'https://brand.test', '', sampleDataset);
  assert.equal(appInjected.canonicalUrl, 'https://brand.test/app/alpha-app', '/app/alpha-app canonical must omit trailing slash');
  assert.ok(!appInjected.html.includes('/app/alpha-app/'), 'SSR /app/alpha-app HTML must not contain trailing-slash self URL');
  const critIdx = appInjected.html.indexOf('id="server-critical-css"');
  const inlineIdx = appInjected.html.indexOf('id="vite-inline-css"');
  assert.ok(critIdx !== -1 && inlineIdx !== -1 && critIdx < inlineIdx, '#server-critical-css must precede #vite-inline-css');

  const preInlinedTpl = `<!doctype html><html><head><style id="vite-inline-css">.a{color:red}</style><!--INITIAL_DATA_SCRIPT--></head><body><div id="root"></div></body></html>`;
  const preInlinedRes = await injectSeoTags(preInlinedTpl, '/app/alpha-app', 'https://brand.test', '', sampleDataset);
  const preCritIdx = preInlinedRes.html.indexOf('id="server-critical-css"');
  const preInlineIdx = preInlinedRes.html.indexOf('id="vite-inline-css"');
  assert.ok(preCritIdx !== -1 && preInlineIdx !== -1 && preCritIdx < preInlineIdx, '#server-critical-css must precede pre-inlined #vite-inline-css');

  // Header logo fetchPriority on /app/ must match SSR (auto)
  const headerSrc = fs.readFileSync(path.join(rootDir, 'src/components/public/PublicHeader.tsx'), 'utf8');
  assert.ok(
    headerSrc.includes("fetchPriority={cleanPathname.startsWith('/app/') ? 'auto' : 'high'}"),
    'PublicHeader.tsx must align fetchPriority with SSR common.ts on /app/ routes'
  );

  // /app/:slug initial data must always include appReviews seed (even empty) to avoid client skeleton flash
  const appSeed = optimizeInitialDataForRoute(sampleDataset, '/app/alpha-app', sampleApps[0], null, null);
  assert.ok(appSeed && 'appReviews' in appSeed, 'initialDataOptimizer must emit appReviews on /app/:slug to prevent review skeleton flash');
});



