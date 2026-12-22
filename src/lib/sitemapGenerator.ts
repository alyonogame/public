// src/lib/sitemapGenerator.ts
// Standardized XML Sitemap, RSS 2.0 Feed, and Robots.txt Generation
import { resolveSiteLogoUrl, getOptimizedImageUrl, getAllSiteIconUrls } from '../seo/utils';
import {
  resolvePublicSiteDomain,
  isValidPublicProductionDomain,
  getAllPublicCategories,
  categoryToSlug,
  appMatchesCategory,
  getCategoryMetadata
} from './seoUtils';

export interface SitemapGenOptions {
  host?: string;
  defaultLogo?: string;
}

export const normalizeSitemapHost = (host: string): string => {
  if (!host) return '';
  let h = host.trim().replace(/^["']+|["']+$/g, '').replace(/\/+$/, '');
  if (!h) return '';
  const hasHttp = /^https?:\/\//i.test(h);
  if (!hasHttp) h = `https://${h}`;
  try {
    const parsed = new URL(h);
    parsed.hostname = parsed.hostname.toLowerCase().replace(/^(?:www\.|admin\.|masterworld\.)+/i, '');
    const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    const protocol = isLocal ? parsed.protocol : 'https:';
    return `${protocol}//${parsed.hostname}${parsed.port ? `:${parsed.port}` : ''}`;
  } catch {
    return h
      .replace(/^http:\/\/(?!localhost|127\.0\.0\.1)/i, 'https://')
      .replace(/^(https?:\/\/)(?:www\.|admin\.|masterworld\.)+/i, '$1');
  }
};

export const enforceNonWwwXml = (xml: string): string => {
  if (!xml) return '';
  return xml.replace(
    /(<(?:loc|image:loc|video:thumbnail_loc)>\s*https?:\/\/)(?:www\.|admin\.|masterworld\.)+([^<\s]+\s*<\/(?:loc|image:loc|video:thumbnail_loc)>)/gi,
    (_, openTag, rest) => `${openTag.replace(/^<(loc|image:loc|video:thumbnail_loc)>\s*http:\/\/(?!localhost|127\.0\.0\.1)/i, '<$1>https://')}${rest}`
  );
};

const getDefaultSitemapHost = (): string => {
  return normalizeSitemapHost(resolvePublicSiteDomain());
};

export const escapeXml = (unsafe: any): string => {
  if (typeof unsafe !== 'string') unsafe = String(unsafe || '');
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
};

export const escapeCdata = (unsafe: any): string => {
  if (typeof unsafe !== 'string') unsafe = String(unsafe || '');
  // Prevent malformed XML if content contains the CDATA closing sequence "]]>"
  return unsafe.replace(/\]\]>/g, ']]]]><![CDATA[>');
};

export const cleanSlug = (slug: string): string => {
  if (!slug) return '';
  return escapeXml(encodeURI(slug.trim().replace(/^\/+|\/+$/g, '')));
};

export const normalizeSitemapImageUrl = (
  rawUrl: any,
  cleanHost: string,
  width: number = 800,
  fallbackUrl: string = ''
): string => {
  let candidate = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!candidate) {
    candidate = typeof fallbackUrl === 'string' ? fallbackUrl.trim() : '';
  }
  if (!candidate) {
    return '';
  }
  if (!candidate.startsWith('http://') && !candidate.startsWith('https://')) {
    candidate = `${cleanHost}${candidate.startsWith('/') ? '' : '/'}${candidate}`;
  } else if (!candidate.includes('res.cloudinary.com') && !candidate.includes('img.youtube.com') && !candidate.includes('images.unsplash.com')) {
    candidate = candidate.replace(/^(https?:\/\/)(?:www\.|admin\.|masterworld\.)+/i, '$1');
  }
  if (candidate.includes('res.cloudinary.com')) {
    return getOptimizedImageUrl(candidate, width);
  }
  return candidate;
};

export const STABLE_BASELINE_DATE = '2026-09-01T00:00:00+00:00';

const parseTimestampMs = (dateVal: any): number | null => {
  if (!dateVal) return null;
  try {
    if (typeof dateVal === 'object' && dateVal !== null) {
      if (typeof (dateVal as any).seconds === 'number') {
        const ms = (dateVal as any).seconds * 1000;
        return Number.isFinite(ms) && ms > 0 ? ms : null;
      }
      if (typeof (dateVal as any)._seconds === 'number') {
        const ms = (dateVal as any)._seconds * 1000;
        return Number.isFinite(ms) && ms > 0 ? ms : null;
      }
      if (typeof (dateVal as any).toMillis === 'function') {
        const ms = Number((dateVal as any).toMillis());
        return Number.isFinite(ms) && ms > 0 ? ms : null;
      }
    }
    if (typeof dateVal === 'number' && Number.isFinite(dateVal) && dateVal > 0) {
      return dateVal > 1e11 ? dateVal : dateVal * 1000;
    }
    if (typeof dateVal === 'string' && dateVal.trim().length > 0) {
      const parsed = new Date(dateVal.trim()).getTime();
      if (!Number.isNaN(parsed) && parsed > 0) {
        return parsed;
      }
    }
  } catch (_) {}
  return null;
};

// Reject clearly invalid future timestamps (> 5 minutes ahead of clock) so coming-soon publish_dates
// never poison Google Search Console <lastmod> trust.
const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;

export const formatSitemapDate = (dateVal: any, fallbackDate?: string, nowMs: number = Date.now()): string => {
  const fallback = fallbackDate || STABLE_BASELINE_DATE;
  const parsedMs = parseTimestampMs(dateVal);
  if (parsedMs === null) return fallback;
  if (parsedMs > nowMs + MAX_CLOCK_SKEW_MS) {
    return fallback;
  }
  return new Date(parsedMs).toISOString().replace(/\.\d{3}Z$/, '+00:00');
};

export const getMaxSitemapDate = (...dates: Array<string | undefined | null>): string => {
  let maxMs = 0;
  let best = STABLE_BASELINE_DATE;
  const nowMs = Date.now();
  for (const d of dates) {
    if (!d) continue;
    const ms = parseTimestampMs(d);
    if (ms !== null && ms <= nowMs + MAX_CLOCK_SKEW_MS && ms > maxMs) {
      maxMs = ms;
      best = new Date(ms).toISOString().replace(/\.\d{3}Z$/, '+00:00');
    }
  }
  return best;
};

export const resolveItemTimestamp = (
  item: any,
  fallbackDate: string = STABLE_BASELINE_DATE,
  nowMs: number = Date.now()
): string => {
  if (!item || typeof item !== 'object') return fallbackDate;
  const candidates = [
    item.updated_at,
    item.published_at,
    item.publish_date,
    item.created_at,
    item.added_date,
    item.date
  ];
  for (const raw of candidates) {
    const ms = parseTimestampMs(raw);
    if (ms !== null && ms <= nowMs + MAX_CLOCK_SKEW_MS) {
      return new Date(ms).toISOString().replace(/\.\d{3}Z$/, '+00:00');
    }
  }
  return fallbackDate;
};

export const isSitemapPublicApp = (a: any): boolean => {
  if (!a || typeof a !== 'object') return false;
  if (!a.slug && !a.id) return false;
  if (a.sync_to_public === false || a.sync_to_public === 'false' || a.sync_to_public === 0 || a.sync_to_public === '0') return false;
  if (a.is_published === false || a.is_published === 'false') return false;
  if (a.is_draft === true || a.is_draft === 'true') return false;
  if (a.is_hidden === true || a.is_hidden === 'true') return false;
  if (typeof a.status === 'string') {
    const st = a.status.trim().toLowerCase();
    if (st === 'draft' || st === 'unpublished' || st === 'hidden' || st === 'archived') return false;
  }
  return true;
};

export const isSitemapPublicNews = (n: any): boolean => {
  if (!n || typeof n !== 'object') return false;
  if (!n.slug && !n.id) return false;
  if (n.sync_to_public === false || n.sync_to_public === 'false' || n.sync_to_public === 0 || n.sync_to_public === '0') return false;
  if (n.is_published === false || n.is_published === 'false') return false;
  if (n.is_draft === true || n.is_draft === 'true') return false;
  if (typeof n.status === 'string') {
    const st = n.status.trim().toLowerCase();
    if (st === 'draft' || st === 'unpublished' || st === 'hidden' || st === 'archived') return false;
  }
  return true;
};

export const isSitemapPublicVideo = (v: any): boolean => {
  if (!v || typeof v !== 'object') return false;
  if (!v.slug && !v.id) return false;
  if (v.sync_to_public === false || v.sync_to_public === 'false' || v.sync_to_public === 0 || v.sync_to_public === '0') return false;
  if (v.is_published === false || v.is_published === 'false') return false;
  if (v.is_draft === true || v.is_draft === 'true') return false;
  if (v.is_hidden === true || v.is_hidden === 'true') return false;
  if (typeof v.status === 'string') {
    const st = v.status.trim().toLowerCase();
    if (st === 'draft' || st === 'unpublished' || st === 'hidden' || st === 'archived') return false;
  }
  return true;
};

const isItemVisibleForDate = (item: any): boolean => {
  if (!item || typeof item !== 'object') return false;
  if (item.sync_to_public === false || item.sync_to_public === 'false' || item.sync_to_public === 0 || item.sync_to_public === '0') return false;
  if (item.is_published === false || item.is_published === 'false') return false;
  if (item.is_draft === true || item.is_draft === 'true') return false;
  if (item.is_hidden === true || item.is_hidden === 'true') return false;
  if (typeof item.status === 'string') {
    const st = item.status.trim().toLowerCase();
    if (st === 'draft' || st === 'unpublished' || st === 'hidden' || st === 'archived') return false;
  }
  return true;
};

export const getLatestItemDate = (items: any[], fallbackDate: string = STABLE_BASELINE_DATE): string => {
  if (!Array.isArray(items) || items.length === 0) return fallbackDate;
  const nowMs = Date.now();
  let maxTs = 0;
  for (const item of items) {
    if (!isItemVisibleForDate(item)) continue;
    const candidates = [
      item.updated_at,
      item.published_at,
      item.publish_date,
      item.created_at,
      item.added_date,
      item.date
    ];
    for (const raw of candidates) {
      const ms = parseTimestampMs(raw);
      if (ms !== null && ms <= nowMs + MAX_CLOCK_SKEW_MS) {
        if (ms > maxTs) maxTs = ms;
        break;
      }
    }
  }
  return maxTs > 0 ? new Date(maxTs).toISOString().replace(/\.\d{3}Z$/, '+00:00') : fallbackDate;
};

export const extractMaxLastmodFromXml = (xml: string): Date | null => {
  if (!xml) return null;
  const nowMs = Date.now();
  let maxMs = 0;
  const regex = /<(?:lastmod|lastBuildDate|pubDate)>([^<]+)<\/(?:lastmod|lastBuildDate|pubDate)>/gi;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(xml)) !== null) {
    const parsed = new Date(match[1].trim()).getTime();
    if (!Number.isNaN(parsed) && parsed > 0 && parsed <= nowMs + MAX_CLOCK_SKEW_MS && parsed > maxMs) {
      maxMs = parsed;
    }
  }
  return maxMs > 0 ? new Date(maxMs) : null;
};

export const computeWeakEtag = (content: string): string => {
  // Fast deterministic FNV-1a 64-bit split hash (runtime-agnostic: Node, Browser, Cloudflare Workers)
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < content.length; i++) {
    const c = content.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const hex1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const hex2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `W/"${content.length.toString(16)}-${hex1}${hex2}"`;
};

export const buildRobotsTxt = (host?: string): string => {
  const cleanHost = host ? normalizeSitemapHost(host) : '';
  const isAbsolutePublicHost =
    Boolean(cleanHost) &&
    !/example\.com/i.test(cleanHost) &&
    !cleanHost.includes('localhost') &&
    !cleanHost.includes('127.0.0.1');
  const sitemapUrl = isAbsolutePublicHost ? `${cleanHost}/sitemap.xml` : (cleanHost ? `${cleanHost}/sitemap.xml` : '/sitemap.xml');

  return `# Agency-grade robots.txt
# Sitemaps and RSS feeds are intentionally crawlable so search engines can discover URLs and read X-Robots-Tag: noindex, follow.
# Never block *.xml, *.xml.gz, /assets/, or favicon files.

User-agent: Googlebot
Allow: /
Allow: /api/v1/public/
Allow: /sitemap.xml
Allow: /sitemap-*.xml
Allow: /sitemap*.xml.gz
Allow: /rss.xml
Disallow: /api/
Disallow: /admin/
Disallow: /masterworld/
Disallow: /login/
Disallow: /moreinfo/
Disallow: /safety
Disallow: /safety-status
Disallow: /*?q=
Disallow: /*?s=

User-agent: Googlebot-Image
Allow: /
Disallow: /admin/
Disallow: /moreinfo/

User-agent: Google-Favicon
Allow: /

User-agent: *
Allow: /
Allow: /api/v1/public/
Allow: /sitemap.xml
Allow: /sitemap-*.xml
Allow: /sitemap*.xml.gz
Allow: /rss.xml
Disallow: /api/
Disallow: /admin/
Disallow: /masterworld/
Disallow: /login/
Disallow: /moreinfo/
Disallow: /safety
Disallow: /safety-status
Disallow: /*?q=
Disallow: /*?s=

Sitemap: ${sitemapUrl}
`;
};

// 1. Master Sitemap Index (sitemap.xml)
// Only lists sub-sitemaps that own live URLs so Google Search Console never encounters empty sitemaps or duplicate URLs across files.
export function generateMasterSitemapXml(
  apps: any[] = [],
  news: any[] = [],
  videos: any[] = [],
  host: string = getDefaultSitemapHost(),
  settings?: any
): string {
  const cleanHost = normalizeSitemapHost(host);
  const publicApps = (apps || []).filter(isSitemapPublicApp);
  const publicNews = (news || []).filter(isSitemapPublicNews);
  const publicVideos = (videos || []).filter(isSitemapPublicVideo);
  const developers = Array.isArray(settings?.developers) ? settings.developers : [];

  const settingsDate = formatSitemapDate(settings?.last_updated || settings?.updated_at, STABLE_BASELINE_DATE);
  const latestAppDate = getLatestItemDate(publicApps, settingsDate);
  const latestNewsDate = getLatestItemDate(publicNews, settingsDate);
  const latestVideoDate = getLatestItemDate(publicVideos, settingsDate);
  const latestCategoriesDate = getMaxSitemapDate(latestAppDate, settingsDate);
  const latestStaticDate = getMaxSitemapDate(settingsDate, latestAppDate, latestNewsDate, latestVideoDate);
  const latestDevDate = getMaxSitemapDate(getLatestItemDate(developers, settingsDate), settingsDate);

  const entries: Array<{ loc: string; lastmod: string }> = [];

  if (publicApps.length > 0) {
    entries.push({ loc: `${cleanHost}/sitemap-apps.xml`, lastmod: latestAppDate });
  }
  entries.push({ loc: `${cleanHost}/sitemap-categories.xml`, lastmod: latestCategoriesDate });
  entries.push({ loc: `${cleanHost}/sitemap-static.xml`, lastmod: latestStaticDate });
  if (publicNews.length > 0) {
    entries.push({ loc: `${cleanHost}/sitemap-news.xml`, lastmod: latestNewsDate });
  }
  if (publicVideos.length > 0) {
    entries.push({ loc: `${cleanHost}/sitemap-videos.xml`, lastmod: latestVideoDate });
  }
  entries.push({ loc: `${cleanHost}/sitemap-developers.xml`, lastmod: latestDevDate });

  const body = entries
    .map(
      (entry) => `  <sitemap>\n    <loc>${entry.loc}</loc>\n    <lastmod>${entry.lastmod}</lastmod>\n  </sitemap>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</sitemapindex>\n`;
}

// 2. Apps Sitemap (sitemap-apps.xml)
export function generateAppsSitemapXml(
  apps: any[] = [],
  host: string = getDefaultSitemapHost(),
  siteLogo: string = '',
  siteTitle: string = ''
): string {
  const cleanHost = normalizeSitemapHost(host);
  const fallbackLogo = normalizeSitemapImageUrl(siteLogo, cleanHost, 512);
  const brandTitle = siteTitle || 'Official Brand Logo';

  const publicApps = apps.filter(isSitemapPublicApp);

  // Sort latest updated first so Googlebot prioritizes fresh/updated releases
  publicApps.sort((a, b) => {
    const ta = new Date(resolveItemTimestamp(a, STABLE_BASELINE_DATE)).getTime();
    const tb = new Date(resolveItemTimestamp(b, STABLE_BASELINE_DATE)).getTime();
    return tb - ta;
  });

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n`;

  const seenUrls = new Set<string>();
  for (const app of publicApps) {
    const slug = app.slug || app.id;
    if (!slug) continue;
    const cSlug = cleanSlug(String(slug));
    const loc = `${cleanHost}/app/${cSlug}`;
    if (seenUrls.has(loc)) continue;
    seenUrls.add(loc);

    const appDate = resolveItemTimestamp(app, STABLE_BASELINE_DATE);
    const appImage = normalizeSitemapImageUrl(app.og_image_url || app.icon_url, cleanHost, 800, fallbackLogo);
    const appName = String(app.name || 'Application').trim();

    const isFeatured = app.is_featured === true || app.is_hot === true;
    const priority = isFeatured ? '0.9' : '0.8';
    const changefreq = isFeatured ? 'daily' : 'weekly';

    xml += `  <url>\n`;
    xml += `    <loc>${loc}</loc>\n`;
    xml += `    <lastmod>${appDate}</lastmod>\n`;
    xml += `    <changefreq>${changefreq}</changefreq>\n`;
    xml += `    <priority>${priority}</priority>\n`;
    if (appImage) {
      xml += `    <image:image>\n`;
      xml += `      <image:loc>${escapeXml(appImage)}</image:loc>\n`;
      xml += `      <image:title>${escapeXml(appName)}</image:title>\n`;
      xml += `    </image:image>\n`;
    }
    if (Array.isArray(app.screenshots)) {
      const seenShots = new Set<string>(appImage ? [appImage] : []);
      app.screenshots.forEach((s: string) => {
        if (!s || typeof s !== 'string' || !s.trim()) return;
        const shotImage = normalizeSitemapImageUrl(s, cleanHost, 800);
        if (!shotImage || seenShots.has(shotImage)) return;
        seenShots.add(shotImage);
        xml += `    <image:image>\n`;
        xml += `      <image:loc>${escapeXml(shotImage)}</image:loc>\n`;
        xml += `    </image:image>\n`;
      });
    }
    xml += `  </url>\n`;
  }

  // Safety fallback ONLY for direct requests when catalog has 0 apps (master index omits empty sitemap-apps.xml)
  if (seenUrls.size === 0) {
    xml += `  <url>\n`;
    xml += `    <loc>${cleanHost}/</loc>\n`;
    xml += `    <lastmod>${STABLE_BASELINE_DATE}</lastmod>\n`;
    xml += `    <changefreq>daily</changefreq>\n`;
    xml += `    <priority>1.0</priority>\n`;
    if (fallbackLogo) {
      xml += `    <image:image>\n`;
      xml += `      <image:loc>${escapeXml(fallbackLogo)}</image:loc>\n`;
      xml += `      <image:title>${escapeXml(brandTitle)}</image:title>\n`;
      xml += `    </image:image>\n`;
    }
    xml += `  </url>\n`;
  }

  xml += `</urlset>\n`;
  return xml;
}

// 3. News Sitemap (sitemap-news.xml)
export function generateNewsSitemapXml(
  news: any[] = [],
  host: string = getDefaultSitemapHost(),
  siteLogo: string = '',
  siteTitle: string = ''
): string {
  const cleanHost = normalizeSitemapHost(host);
  const fallbackLogo = normalizeSitemapImageUrl(siteLogo, cleanHost, 512);
  const brandTitle = siteTitle || 'News & Updates';
  const publicNews = news.filter(isSitemapPublicNews);

  publicNews.sort((a, b) => {
    const ta = new Date(resolveItemTimestamp(a, STABLE_BASELINE_DATE)).getTime();
    const tb = new Date(resolveItemTimestamp(b, STABLE_BASELINE_DATE)).getTime();
    return tb - ta;
  });

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n`;

  const seenUrls = new Set<string>();
  for (const item of publicNews) {
    const slug = item.slug || item.id;
    if (!slug) continue;
    const cSlug = cleanSlug(String(slug));
    const loc = `${cleanHost}/news/${cSlug}`;
    if (seenUrls.has(loc)) continue;
    seenUrls.add(loc);

    const itemDate = resolveItemTimestamp(item, STABLE_BASELINE_DATE);
    const rawItemImg = item.logo_url || item.image_url || item.thumbnail_url || item.og_image_url || item.image || '';
    const itemImage = normalizeSitemapImageUrl(rawItemImg, cleanHost, 800, fallbackLogo);
    const itemTitle = String(item.title || 'News Article').trim();

    xml += `  <url>\n`;
    xml += `    <loc>${loc}</loc>\n`;
    xml += `    <lastmod>${itemDate}</lastmod>\n`;
    xml += `    <changefreq>daily</changefreq>\n`;
    xml += `    <priority>0.8</priority>\n`;
    if (itemImage) {
      xml += `    <image:image>\n`;
      xml += `      <image:loc>${escapeXml(itemImage)}</image:loc>\n`;
      xml += `      <image:title>${escapeXml(itemTitle)}</image:title>\n`;
      xml += `    </image:image>\n`;
    }
    xml += `  </url>\n`;
  }

  if (seenUrls.size === 0) {
    xml += `  <url>\n`;
    xml += `    <loc>${cleanHost}/news</loc>\n`;
    xml += `    <lastmod>${STABLE_BASELINE_DATE}</lastmod>\n`;
    xml += `    <changefreq>daily</changefreq>\n`;
    xml += `    <priority>0.8</priority>\n`;
    if (fallbackLogo) {
      xml += `    <image:image>\n`;
      xml += `      <image:loc>${escapeXml(fallbackLogo)}</image:loc>\n`;
      xml += `      <image:title>${escapeXml(brandTitle)}</image:title>\n`;
      xml += `    </image:image>\n`;
    }
    xml += `  </url>\n`;
  }

  xml += `</urlset>\n`;
  return xml;
}

// 4. Videos Sitemap (sitemap-videos.xml) - Sorted newest-first with strict Google Video Sitemap length caps
export function generateVideosSitemapXml(
  videos: any[] = [],
  host: string = getDefaultSitemapHost(),
  siteLogo: string = '',
  siteTitle: string = ''
): string {
  const cleanHost = normalizeSitemapHost(host);
  const fallbackLogo = normalizeSitemapImageUrl(siteLogo, cleanHost, 512);
  const brandTitle = siteTitle || 'Video Reviews';

  const extractYoutubeIdForSitemap = (urlStr: string): string => {
    if (!urlStr) return '';
    const m = String(urlStr).match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=|watch\?.+&v=))([^&?\s]+)/);
    return (m && m[1]) ? m[1] : '';
  };

  const publicVideos = (videos || []).filter(isSitemapPublicVideo);
  publicVideos.sort((a, b) => {
    const ta = new Date(resolveItemTimestamp(a, STABLE_BASELINE_DATE)).getTime();
    const tb = new Date(resolveItemTimestamp(b, STABLE_BASELINE_DATE)).getTime();
    return tb - ta;
  });

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">\n`;

  const seenUrls = new Set<string>();
  for (const item of publicVideos) {
    const slug = item.slug || item.id;
    if (!slug) continue;
    const cSlug = cleanSlug(String(slug));
    const loc = `${cleanHost}/videos/${cSlug}`;
    if (seenUrls.has(loc)) continue;
    seenUrls.add(loc);

    const itemDate = resolveItemTimestamp(item, STABLE_BASELINE_DATE);
    const ytUrl = item.youtube_url || item.video_url || item.url || '';
    const ytId = extractYoutubeIdForSitemap(ytUrl);
    const rawThumb = item.thumbnail_url || item.image_url || (ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : '');
    const itemImage = normalizeSitemapImageUrl(rawThumb, cleanHost, 800, fallbackLogo);
    const rawTitle = String(item.title || 'Video Walkthrough').trim();
    const itemTitle = rawTitle.slice(0, 100);
    const rawDesc = String(item.seo_description || item.description || rawTitle)
      .replace(/<[^>]*>?/gm, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const itemDesc = (rawDesc || itemTitle).slice(0, 2048);
    const playerLoc = ytId ? `https://www.youtube.com/embed/${ytId}` : (ytUrl && ytUrl.startsWith('http') ? ytUrl : '');

    xml += `  <url>\n`;
    xml += `    <loc>${loc}</loc>\n`;
    xml += `    <lastmod>${itemDate}</lastmod>\n`;
    xml += `    <changefreq>weekly</changefreq>\n`;
    xml += `    <priority>0.7</priority>\n`;
    if (itemImage) {
      xml += `    <image:image>\n`;
      xml += `      <image:loc>${escapeXml(itemImage)}</image:loc>\n`;
      xml += `      <image:title>${escapeXml(itemTitle)}</image:title>\n`;
      xml += `    </image:image>\n`;
    }
    if (itemImage && playerLoc) {
      xml += `    <video:video>\n`;
      xml += `      <video:thumbnail_loc>${escapeXml(itemImage)}</video:thumbnail_loc>\n`;
      xml += `      <video:title>${escapeXml(itemTitle)}</video:title>\n`;
      xml += `      <video:description>${escapeXml(itemDesc)}</video:description>\n`;
      xml += `      <video:player_loc>${escapeXml(playerLoc)}</video:player_loc>\n`;
      xml += `      <video:publication_date>${itemDate}</video:publication_date>\n`;
      xml += `    </video:video>\n`;
    }
    xml += `  </url>\n`;
  }

  if (seenUrls.size === 0) {
    xml += `  <url>\n`;
    xml += `    <loc>${cleanHost}/videos</loc>\n`;
    xml += `    <lastmod>${STABLE_BASELINE_DATE}</lastmod>\n`;
    xml += `    <changefreq>weekly</changefreq>\n`;
    xml += `    <priority>0.7</priority>\n`;
    if (fallbackLogo) {
      xml += `    <image:image>\n`;
      xml += `      <image:loc>${escapeXml(fallbackLogo)}</image:loc>\n`;
      xml += `      <image:title>${escapeXml(brandTitle)}</image:title>\n`;
      xml += `    </image:image>\n`;
    }
    xml += `  </url>\n`;
  }

  xml += `</urlset>\n`;
  return xml;
}

export interface StaticSitemapDates {
  latestAppDate?: string;
  latestNewsDate?: string;
  latestVideoDate?: string;
  settingsDate?: string;
}

// 5. Static Pages Sitemap (sitemap-static.xml)
// Owns core static, editorial, and legal routes. /categories & /new-apps live exclusively in sitemap-categories.xml,
// and /developers lives exclusively in sitemap-developers.xml (zero cross-sitemap duplicates).
export function generateStaticSitemapXml(
  host: string = getDefaultSitemapHost(),
  datesOrFallback?: string | StaticSitemapDates,
  siteLogo: string = '',
  siteTitle: string = ''
): string {
  const cleanHost = normalizeSitemapHost(host);
  const isObj = typeof datesOrFallback === 'object' && datesOrFallback !== null;
  const fallback = !isObj && typeof datesOrFallback === 'string'
    ? formatSitemapDate(datesOrFallback, STABLE_BASELINE_DATE)
    : STABLE_BASELINE_DATE;

  const infoDate = isObj ? formatSitemapDate(datesOrFallback.settingsDate, STABLE_BASELINE_DATE) : fallback;
  const appDate = isObj && datesOrFallback.latestAppDate ? formatSitemapDate(datesOrFallback.latestAppDate, infoDate) : infoDate;
  const newsDate = isObj && datesOrFallback.latestNewsDate ? getMaxSitemapDate(formatSitemapDate(datesOrFallback.latestNewsDate, infoDate), infoDate) : infoDate;
  const videoDate = isObj && datesOrFallback.latestVideoDate ? getMaxSitemapDate(formatSitemapDate(datesOrFallback.latestVideoDate, infoDate), infoDate) : infoDate;
  const homeDate = getMaxSitemapDate(infoDate, appDate, newsDate, videoDate);
  const resolvedLogo = normalizeSitemapImageUrl(siteLogo, cleanHost, 512);
  const brandPrefix = siteTitle ? `${siteTitle} - ` : '';

  const staticPages = [
    { path: '/', title: siteTitle || 'Official Portal', priority: '1.0', changefreq: 'daily', lastmod: homeDate },
    { path: '/news', title: `${brandPrefix}Industry News`, priority: '0.8', changefreq: 'daily', lastmod: newsDate },
    { path: '/videos', title: `${brandPrefix}Video Reviews`, priority: '0.7', changefreq: 'weekly', lastmod: videoDate },
    { path: '/about', title: `${brandPrefix}About Us`, priority: '0.5', changefreq: 'monthly', lastmod: infoDate },
    { path: '/contact', title: `${brandPrefix}Contact Support`, priority: '0.5', changefreq: 'monthly', lastmod: infoDate },
    { path: '/faq', title: `${brandPrefix}Frequently Asked Questions`, priority: '0.5', changefreq: 'monthly', lastmod: infoDate },
    { path: '/privacy', title: `${brandPrefix}Privacy Policy`, priority: '0.3', changefreq: 'monthly', lastmod: infoDate },
    { path: '/terms', title: `${brandPrefix}Terms of Service`, priority: '0.3', changefreq: 'monthly', lastmod: infoDate },
    { path: '/disclaimer', title: `${brandPrefix}Disclaimer`, priority: '0.3', changefreq: 'monthly', lastmod: infoDate },
    { path: '/notice', title: `${brandPrefix}Legal Notice`, priority: '0.3', changefreq: 'monthly', lastmod: infoDate },
    { path: '/ethics', title: `${brandPrefix}Ethics Policy`, priority: '0.3', changefreq: 'monthly', lastmod: infoDate },
    { path: '/responsibility', title: `${brandPrefix}Responsible Gaming`, priority: '0.3', changefreq: 'monthly', lastmod: infoDate },
    { path: '/report-removal', title: `${brandPrefix}Report & Removal`, priority: '0.3', changefreq: 'monthly', lastmod: infoDate }
  ];

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n`;
  for (const page of staticPages) {
    xml += `  <url>\n`;
    xml += `    <loc>${cleanHost}${page.path === '/' ? '/' : page.path}</loc>\n`;
    xml += `    <lastmod>${page.lastmod}</lastmod>\n`;
    xml += `    <changefreq>${page.changefreq}</changefreq>\n`;
    xml += `    <priority>${page.priority}</priority>\n`;
    if (resolvedLogo) {
      xml += `    <image:image>\n`;
      xml += `      <image:loc>${escapeXml(resolvedLogo)}</image:loc>\n`;
      xml += `      <image:title>${escapeXml(page.title)}</image:title>\n`;
      xml += `    </image:image>\n`;
    }
    xml += `  </url>\n`;
  }
  xml += `</urlset>\n`;
  return xml;
}

// 6. Developers Sitemap (sitemap-developers.xml)
export function generateDevelopersSitemapXml(
  host: string = getDefaultSitemapHost(),
  latestDate?: string,
  siteLogo: string = '',
  siteTitle: string = '',
  developers: any[] = []
): string {
  const cleanHost = normalizeSitemapHost(host);
  const now = formatSitemapDate(latestDate, STABLE_BASELINE_DATE);
  const resolvedLogo = normalizeSitemapImageUrl(siteLogo, cleanHost, 512);
  const pageTitle = siteTitle ? `${siteTitle} - Developer Profiles` : 'Developer Profiles';

  let devImagesXml = '';
  const seenImages = new Set<string>();
  if (resolvedLogo) {
    seenImages.add(resolvedLogo);
    devImagesXml += `    <image:image>\n      <image:loc>${escapeXml(resolvedLogo)}</image:loc>\n      <image:title>${escapeXml(pageTitle)}</image:title>\n    </image:image>\n`;
  }
  if (Array.isArray(developers)) {
    developers.forEach((dev: any) => {
      const rawAvatar = dev?.avatar_url || dev?.image_url || dev?.photo_url || dev?.logo_url || '';
      if (rawAvatar && typeof rawAvatar === 'string' && rawAvatar.trim()) {
        const avatarLoc = normalizeSitemapImageUrl(rawAvatar, cleanHost, 512);
        if (!avatarLoc || seenImages.has(avatarLoc)) return;
        seenImages.add(avatarLoc);
        const devName = String(dev?.name || dev?.role || 'Developer').trim();
        devImagesXml += `    <image:image>\n      <image:loc>${escapeXml(avatarLoc)}</image:loc>\n      <image:title>${escapeXml(devName)}</image:title>\n    </image:image>\n`;
      }
    });
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${cleanHost}/developers</loc>
    <lastmod>${now}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.7</priority>
${devImagesXml}  </url>
</urlset>
`;
}

// 7. Categories Sitemap (sitemap-categories.xml)
export function generateCategoriesSitemapXml(
  apps: any[] = [],
  settings: any = {},
  host: string = getDefaultSitemapHost(),
  siteLogo: string = '',
  siteTitle: string = ''
): string {
  const cleanHost = normalizeSitemapHost(host);
  const publicApps = apps.filter(isSitemapPublicApp);
  const fallbackLogo = normalizeSitemapImageUrl(siteLogo, cleanHost, 512);
  const brandPrefix = siteTitle ? `${siteTitle} - ` : '';
  const settingsDate = formatSitemapDate(settings?.last_updated || settings?.updated_at, STABLE_BASELINE_DATE);
  const latestAppDate = getLatestItemDate(publicApps, settingsDate);
  const categoriesLastMod = getMaxSitemapDate(latestAppDate, settingsDate);
  const newOrHotApps = publicApps.filter((a: any) => a?.is_new === true || a?.is_hot === true);
  const newAppsLastMod = getMaxSitemapDate(
    newOrHotApps.length > 0 ? getLatestItemDate(newOrHotApps, latestAppDate) : latestAppDate,
    settingsDate
  );
  const publicCategories = getAllPublicCategories(settings, publicApps);

  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n`;

  const seenUrls = new Set<string>();
  const appendUrl = (loc: string, lastmod: string, changefreq: string, priority: string, imageLoc: string, imageTitle: string) => {
    if (seenUrls.has(loc)) return;
    seenUrls.add(loc);
    xml += `  <url>\n`;
    xml += `    <loc>${loc}</loc>\n`;
    xml += `    <lastmod>${lastmod}</lastmod>\n`;
    xml += `    <changefreq>${changefreq}</changefreq>\n`;
    xml += `    <priority>${priority}</priority>\n`;
    if (imageLoc) {
      xml += `    <image:image>\n`;
      xml += `      <image:loc>${escapeXml(imageLoc)}</image:loc>\n`;
      xml += `      <image:title>${escapeXml(imageTitle)}</image:title>\n`;
      xml += `    </image:image>\n`;
    }
    xml += `  </url>\n`;
  };

  appendUrl(
    `${cleanHost}/categories`,
    categoriesLastMod,
    'daily',
    '0.85',
    fallbackLogo,
    settings?.categories_meta_title?.trim() || `${brandPrefix}Categories`
  );

  appendUrl(
    `${cleanHost}/new-apps`,
    newAppsLastMod,
    'daily',
    '0.85',
    fallbackLogo,
    settings?.new_apps_meta_title?.trim() || `${brandPrefix}New Apps`
  );

  for (const catName of publicCategories) {
    const slug = categoryToSlug(catName);
    if (!slug) continue;
    const catApps = publicApps.filter((a: any) => appMatchesCategory(a, catName));
    const catLastMod = catApps.length > 0 ? getMaxSitemapDate(getLatestItemDate(catApps, settingsDate), settingsDate) : settingsDate;
    const catMeta = getCategoryMetadata(catName, settings);
    const catImage = catApps[0]
      ? normalizeSitemapImageUrl(catApps[0].og_image_url || catApps[0].icon_url, cleanHost, 800, fallbackLogo)
      : fallbackLogo;
    const catTitle = catMeta?.meta_title?.trim() || `${brandPrefix}${catName}`;
    appendUrl(
      `${cleanHost}/category/${slug}`,
      catLastMod,
      'daily',
      catApps.length > 0 ? '0.85' : '0.7',
      catImage,
      catTitle
    );
  }

  xml += `</urlset>\n`;
  return xml;
}

// 8. Unified RSS 2.0 Discovery Feed (rss.xml)
// Combines newest public apps & news articles so Googlebot discovers fresh URLs automatically without manual GSC requests.
export function generateRssFeedXml(
  data: { apps?: any[]; news?: any[]; settings?: any },
  host: string = getDefaultSitemapHost()
): string {
  const cleanHost = normalizeSitemapHost(host || getDefaultSitemapHost() || 'https://example.com');
  const settings = data?.settings || {};
  const publicApps = (data?.apps || []).filter(isSitemapPublicApp);
  const publicNews = (data?.news || []).filter(isSitemapPublicNews);
  const siteTitle = String(settings?.site_title || '').trim();
  const feedTitle = siteTitle ? `${siteTitle} Updates` : 'Updates Feed';
  const feedDescription = String(settings?.seo_description || 'Latest applications and news updates').trim();
  const icons = getAllSiteIconUrls(settings, cleanHost);
  const feedLogoUrl = icons.favicon144 || icons.searchLogo512 || '';

  const settingsDate = formatSitemapDate(settings?.last_updated || settings?.updated_at, STABLE_BASELINE_DATE);

  type FeedEntry = {
    title: string;
    link: string;
    description: string;
    category: string;
    pubDateMs: number;
  };

  const entries: FeedEntry[] = [];
  const seenLinks = new Set<string>();

  for (const n of publicNews) {
    const slug = n.slug || n.id;
    if (!slug) continue;
    const link = `${cleanHost}/news/${cleanSlug(String(slug))}`;
    if (seenLinks.has(link)) continue;
    seenLinks.add(link);
    const iso = resolveItemTimestamp(n, settingsDate);
    const desc = String(n.seo_description || n.description || '')
      .replace(/<[^>]*>?/gm, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 500);
    entries.push({
      title: String(n.title || 'News Article').trim(),
      link,
      description: desc,
      category: String(n.category || 'News').trim(),
      pubDateMs: new Date(iso).getTime()
    });
  }

  for (const a of publicApps) {
    const slug = a.slug || a.id;
    if (!slug) continue;
    const link = `${cleanHost}/app/${cleanSlug(String(slug))}`;
    if (seenLinks.has(link)) continue;
    seenLinks.add(link);
    const iso = resolveItemTimestamp(a, settingsDate);
    const desc = String(a.seo_description || a.short_description || '')
      .replace(/<[^>]*>?/gm, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 500);
    entries.push({
      title: String(a.name || 'Application').trim(),
      link,
      description: desc,
      category: String(a.category || 'Apps').trim(),
      pubDateMs: new Date(iso).getTime()
    });
  }

  entries.sort((a, b) => b.pubDateMs - a.pubDateMs);
  const topEntries = entries.slice(0, 50);

  const lastBuildMs = topEntries.length > 0
    ? topEntries[0].pubDateMs
    : new Date(settingsDate).getTime();
  const lastBuildDate = new Date(lastBuildMs).toUTCString();

  const channelImageXml = feedLogoUrl
    ? `    <image>\n      <url>${escapeXml(feedLogoUrl)}</url>\n      <title><![CDATA[${escapeCdata(feedTitle)}]]></title>\n      <link>${cleanHost}/</link>\n    </image>\n`
    : '';

  const itemsXml = topEntries
    .map((entry) => {
      const pubDate = new Date(entry.pubDateMs).toUTCString();
      return `    <item>\n      <title><![CDATA[${escapeCdata(entry.title)}]]></title>\n      <link>${entry.link}</link>\n      <guid isPermaLink="true">${entry.link}</guid>\n      <category><![CDATA[${escapeCdata(entry.category)}]]></category>\n      <description><![CDATA[${escapeCdata(entry.description)}]]></description>\n      <pubDate>${pubDate}</pubDate>\n    </item>`;
    })
    .join('\n');

  return enforceNonWwwXml(
    `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n  <channel>\n    <title><![CDATA[${escapeCdata(feedTitle)}]]></title>\n    <link>${cleanHost}/</link>\n    <atom:link href="${cleanHost}/rss.xml" rel="self" type="application/rss+xml" />\n    <description><![CDATA[${escapeCdata(feedDescription)}]]></description>\n    <lastBuildDate>${lastBuildDate}</lastBuildDate>\n${channelImageXml}${itemsXml ? `${itemsXml}\n` : ''}  </channel>\n</rss>\n`
  );
}

// Helper to generate all sitemaps into a dictionary
export function generateAllSitemaps(
  data: { apps?: any[]; news?: any[]; videos?: any[]; settings?: any },
  host: string = getDefaultSitemapHost()
) {
  const apps = data.apps || [];
  const news = data.news || [];
  const videos = data.videos || [];
  const settings = data.settings || {};
  const siteLogo = resolveSiteLogoUrl(settings);
  const siteTitle = String(settings?.site_title || '').trim();
  const developers = Array.isArray(settings?.developers) ? settings.developers : [];
  const settingsDate = formatSitemapDate(settings?.last_updated || settings?.updated_at, STABLE_BASELINE_DATE);
  const latestAppDate = getLatestItemDate(apps, settingsDate);
  const latestNewsDate = getLatestItemDate(news, settingsDate);
  const latestVideoDate = getLatestItemDate(videos, settingsDate);
  const latestDevDate = getMaxSitemapDate(getLatestItemDate(developers, settingsDate), settingsDate);

  const candidateHost = isValidPublicProductionDomain(host)
    ? host
    : resolvePublicSiteDomain(settings, apps, news);
  const resolvedHost = normalizeSitemapHost(candidateHost || 'https://example.com');

  return {
    'sitemap.xml': enforceNonWwwXml(generateMasterSitemapXml(apps, news, videos, resolvedHost, settings)),
    'sitemap-apps.xml': enforceNonWwwXml(generateAppsSitemapXml(apps, resolvedHost, siteLogo, siteTitle)),
    'sitemap-categories.xml': enforceNonWwwXml(generateCategoriesSitemapXml(apps, settings, resolvedHost, siteLogo, siteTitle)),
    'sitemap-news.xml': enforceNonWwwXml(generateNewsSitemapXml(news, resolvedHost, siteLogo, siteTitle)),
    'sitemap-videos.xml': enforceNonWwwXml(generateVideosSitemapXml(videos, resolvedHost, siteLogo, siteTitle)),
    'sitemap-static.xml': enforceNonWwwXml(
      generateStaticSitemapXml(
        resolvedHost,
        {
          latestAppDate,
          latestNewsDate,
          latestVideoDate,
          settingsDate
        },
        siteLogo,
        siteTitle
      )
    ),
    'sitemap-developers.xml': enforceNonWwwXml(generateDevelopersSitemapXml(resolvedHost, latestDevDate, siteLogo, siteTitle, developers))
  };
}
