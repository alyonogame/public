import { getOgImageUrl } from '../seo/utils';

export { getOgImageUrl };

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function getBrandCandidates(dynamicBrand?: string): string[] {
  const candidates = new Set<string>();

  if (dynamicBrand && typeof dynamicBrand === 'string' && dynamicBrand.trim()) {
    candidates.add(dynamicBrand.trim());
  }

  try {
    if (typeof window !== 'undefined' && (window as any).__INITIAL_DATA__?.settings?.site_title) {
      const st = String((window as any).__INITIAL_DATA__.settings.site_title).trim();
      if (st) candidates.add(st);
    }
  } catch {}

  try {
    if (typeof process !== 'undefined' && process.env?.VITE_SITE_NAME) {
      const envSite = String(process.env.VITE_SITE_NAME).trim();
      if (envSite) candidates.add(envSite);
    }
  } catch {}

  try {
    if (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_SITE_NAME) {
      const metaSite = String((import.meta as any).env.VITE_SITE_NAME).trim();
      if (metaSite) candidates.add(metaSite);
    }
  } catch {}

  return Array.from(candidates).filter(b => b.length >= 2);
}

export function stripBrandSuffix(rawTitle: string, dynamicBrand?: string): string {
  if (!rawTitle) return '';
  let result = rawTitle.trim();
  const brands = getBrandCandidates(dynamicBrand);

  let changed = true;
  while (changed) {
    changed = false;
    for (const brand of brands) {
      const escaped = escapeRegex(brand);
      const suffixPattern = new RegExp(`(?:\\s*[\\-|–—•:]\\s*${escaped})+$`, 'i');
      if (suffixPattern.test(result)) {
        const stripped = result.replace(suffixPattern, '').trim();
        if (stripped.length > 0) {
          result = stripped;
          changed = true;
        }
      }
    }
  }

  return result;
}

export function formatPageTitle(rawTitle?: string, fallbackTitle: string = '', dynamicBrand?: string): string {
  if (!rawTitle || !rawTitle.trim()) return fallbackTitle;
  // If title contains multiple lines or linebreaks, take only the primary first line
  const firstLine = rawTitle.split(/\r?\n/)[0] || rawTitle;
  let clean = firstLine.trim().replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();

  // Strip any automatically appended trailing brand suffix (e.g. "| Brand", "- Brand")
  clean = stripBrandSuffix(clean, dynamicBrand);

  // Clean any leading or trailing stray separator punctuation without removing Admin-authored words
  clean = clean.replace(/^[:\s\-|–—•]+/, '').replace(/[:\s\-|–—•]+$/, '').trim();

  return clean || fallbackTitle;
}

const SETTINGS_META_TITLE_KEYS = [
  'seo_title',
  'meta_title',
  'disclaimer_meta_title',
  'ethics_meta_title',
  'about_meta_title',
  'contact_meta_title',
  'privacy_meta_title',
  'terms_meta_title',
  'responsibility_meta_title',
  'report_removal_meta_title',
  'notice_meta_title',
  'developers_meta_title',
  'news_meta_title',
  'videos_meta_title',
  'faq_meta_title',
  'safety_meta_title',
  'new_apps_meta_title',
  'categories_meta_title'
];

export function cleanSettingsMetaTitles<T extends Record<string, any>>(settings: T): T {
  if (!settings || typeof settings !== 'object') return settings;
  const copy: any = { ...settings };
  const brand = typeof copy.site_title === 'string' ? copy.site_title.trim() : '';
  for (const key of SETTINGS_META_TITLE_KEYS) {
    if (typeof copy[key] === 'string' && copy[key].trim()) {
      copy[key] = formatPageTitle(copy[key], '', brand);
    }
  }
  if (copy.category_metadata && typeof copy.category_metadata === 'object' && !Array.isArray(copy.category_metadata)) {
    const cleanedCatMeta: Record<string, any> = {};
    for (const [catKey, entry] of Object.entries(copy.category_metadata)) {
      if (!entry || typeof entry !== 'object') continue;
      const e = entry as Record<string, any>;
      const cleanedEntry: Record<string, string> = {};
      if (typeof e.meta_title === 'string' && e.meta_title.trim()) {
        cleanedEntry.meta_title = formatPageTitle(e.meta_title, '', brand);
      }
      if (typeof e.meta_description === 'string' && e.meta_description.trim()) {
        cleanedEntry.meta_description = e.meta_description.trim();
      }
      if (typeof e.heading === 'string' && e.heading.trim()) {
        cleanedEntry.heading = e.heading.trim();
      }
      if (typeof e.description === 'string' && e.description.trim()) {
        cleanedEntry.description = e.description.trim();
      }
      if (Object.keys(cleanedEntry).length > 0) {
        cleanedCatMeta[catKey] = cleanedEntry;
      }
    }
    copy.category_metadata = cleanedCatMeta;
  }
  return copy as T;
}

declare const __APP_BUILD_ENV__: Record<string, string> | undefined;

export function normalizeNonWwwDomain(domain: string): string {
  if (!domain) return '';
  let d = domain.trim().replace(/^["']+|["']+$/g, '').replace(/\/+$/, '');
  if (!d) return '';
  const hasHttp = /^https?:\/\//i.test(d);
  if (!hasHttp) d = `https://${d}`;
  try {
    const parsed = new URL(d);
    parsed.hostname = parsed.hostname.toLowerCase().replace(/^(?:www\.|admin\.|masterworld\.)+/i, '');
    const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    const protocol = isLocal ? parsed.protocol : 'https:';
    return `${protocol}//${parsed.hostname}${parsed.port ? `:${parsed.port}` : ''}`;
  } catch {
    return d
      .replace(/^http:\/\/(?!localhost|127\.0\.0\.1)/i, 'https://')
      .replace(/^(https?:\/\/)?(?:www\.|admin\.|masterworld\.)+/i, '$1');
  }
}

export function getConfiguredPrimaryDomain(): string {
  try {
    if (typeof __APP_BUILD_ENV__ !== 'undefined' && __APP_BUILD_ENV__) {
      const d = (__APP_BUILD_ENV__.PUBLIC_DOMAIN || __APP_BUILD_ENV__.VITE_PUBLIC_DOMAIN || '').trim();
      if (d) return normalizeNonWwwDomain(d);
    }
  } catch {
    // ignore
  }
  if (typeof process !== 'undefined' && process.env) {
    const d = (
      process.env.PUBLIC_DOMAIN ||
      process.env.VITE_PUBLIC_DOMAIN ||
      process.env.SITE_DOMAIN ||
      process.env.DOMAIN ||
      ''
    ).trim();
    if (d) return normalizeNonWwwDomain(d);
  }
  try {
    const metaEnv = import.meta.env as Record<string, any> | undefined;
    if (metaEnv) {
      const d = String(metaEnv.VITE_PUBLIC_DOMAIN || metaEnv.PUBLIC_DOMAIN || '').trim();
      if (d) return normalizeNonWwwDomain(d);
    }
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return normalizeNonWwwDomain(window.location.origin);
  }
  return '';
}

export function getCleanCanonicalUrl(rawUrl?: string, fallbackPath: string = '/', overrideDomain?: string): string {
  const primaryDomain = (overrideDomain ? normalizeNonWwwDomain(overrideDomain) : '') || getConfiguredPrimaryDomain();
  let input = (rawUrl || '').trim();

  if (!input) {
    const cleanPath = fallbackPath.split('?')[0].split('#')[0];
    const formattedPath = cleanPath.startsWith('/') ? cleanPath : `/${cleanPath}`;
    input = primaryDomain ? `${primaryDomain}${formattedPath}` : formattedPath;
  }

  if (!primaryDomain) {
    let clean = input.split('?')[0].split('#')[0];
    clean = clean
      .replace(/^http:\/\/(?!localhost|127\.0\.0\.1)/i, 'https://')
      .replace(/^(https?:\/\/)(?:www\.|admin\.|masterworld\.)+/i, '$1');
    if (clean.length > 1 && clean.endsWith('/')) {
      clean = clean.slice(0, -1);
    }
    return clean;
  }

  try {
    const parsed = new URL(input, primaryDomain);
    const targetDomain = new URL(primaryDomain);

    parsed.hostname = targetDomain.hostname.toLowerCase().replace(/^(?:www\.|admin\.|masterworld\.)+/i, '');
    const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
    parsed.protocol = isLocal ? targetDomain.protocol : 'https:';

    let pathname = parsed.pathname;
    if (pathname.length > 1 && pathname.endsWith('/')) {
      pathname = pathname.slice(0, -1);
    }

    return `${parsed.origin}${pathname}`;
  } catch {
    let clean = input.split('?')[0].split('#')[0];
    clean = clean
      .replace(/^http:\/\/(?!localhost|127\.0\.0\.1)/i, 'https://')
      .replace(/^https?:\/\/[^\/]+/i, primaryDomain)
      .replace(/^(https?:\/\/)(?:www\.|admin\.|masterworld\.)+/i, '$1');
    if (clean.length > 1 && clean.endsWith('/')) {
      clean = clean.slice(0, -1);
    }
    return clean || primaryDomain;
  }
}

export function cleanFaqQuestion(q?: string): string {
  if (!q || typeof q !== 'string') return '';
  return q
    .trim()
    .replace(/^(?:Q\s*[:.-]?\s*|\d+\s*[:.)-]\s*|Q\d+\s*[:.)-]?\s*)+/i, '')
    .trim();
}

export function isPublicReadyApp(app: any): boolean {
  if (!app || typeof app !== 'object') return false;
  if (app.sync_to_public === false || app.sync_to_public === 'false' || app.sync_to_public === 0 || app.sync_to_public === '0') return false;
  if (app.is_published === false || app.is_published === 'false') return false;
  if (app.is_draft === true || app.is_draft === 'true') return false;
  if (app.is_hidden === true || app.is_hidden === 'true') return false;
  if (typeof app.status === 'string') {
    const st = app.status.trim().toLowerCase();
    if (st === 'draft' || st === 'unpublished' || st === 'hidden' || st === 'archived') return false;
  }
  return true;
}

export function isPublicReadyNews(newsItem: any): boolean {
  if (!newsItem || typeof newsItem !== 'object') return false;
  if (newsItem.sync_to_public === false || newsItem.sync_to_public === 'false' || newsItem.sync_to_public === 0 || newsItem.sync_to_public === '0') return false;
  if (newsItem.is_published === false || newsItem.is_published === 'false') return false;
  if (newsItem.is_draft === true || newsItem.is_draft === 'true') return false;
  if (typeof newsItem.status === 'string') {
    const st = newsItem.status.trim().toLowerCase();
    if (st === 'draft' || st === 'unpublished' || st === 'hidden' || st === 'archived') return false;
  }
  return true;
}

export function isValidPublicProductionDomain(rawHost: string): boolean {
  if (!rawHost || typeof rawHost !== 'string') return false;
  try {
    const normalized = normalizeNonWwwDomain(rawHost);
    if (!normalized) return false;
    const u = new URL(normalized);
    const h = u.hostname.toLowerCase();
    if (
      !h ||
      !h.includes('.') ||
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h === 'example.com' ||
      h.endsWith('.pages.dev') ||
      h.endsWith('.workers.dev') ||
      h.endsWith('.run.app') ||
      h.endsWith('.vercel.app') ||
      h.endsWith('.netlify.app') ||
      h.endsWith('.local') ||
      h.startsWith('admin.') ||
      h.startsWith('masterworld.')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function resolvePublicSiteDomain(settings?: any, _apps?: any[], _news?: any[]): string {
  const candidates: string[] = [];

  // 1. Explicit deployment environment variables take highest priority for Master-Clone portability
  try {
    if (typeof __APP_BUILD_ENV__ !== 'undefined' && __APP_BUILD_ENV__) {
      if (__APP_BUILD_ENV__.PUBLIC_DOMAIN) candidates.push(__APP_BUILD_ENV__.PUBLIC_DOMAIN);
      if (__APP_BUILD_ENV__.VITE_PUBLIC_DOMAIN) candidates.push(__APP_BUILD_ENV__.VITE_PUBLIC_DOMAIN);
    }
  } catch {}

  if (typeof process !== 'undefined' && process.env) {
    if (process.env.PUBLIC_DOMAIN) candidates.push(process.env.PUBLIC_DOMAIN);
    if (process.env.VITE_PUBLIC_DOMAIN) candidates.push(process.env.VITE_PUBLIC_DOMAIN);
    if (process.env.SITE_DOMAIN) candidates.push(process.env.SITE_DOMAIN);
    if (process.env.DOMAIN) candidates.push(process.env.DOMAIN);
  }

  try {
    const metaEnv = import.meta.env as Record<string, any> | undefined;
    if (metaEnv) {
      if (metaEnv.VITE_PUBLIC_DOMAIN) candidates.push(String(metaEnv.VITE_PUBLIC_DOMAIN));
      if (metaEnv.PUBLIC_DOMAIN) candidates.push(String(metaEnv.PUBLIC_DOMAIN));
    }
  } catch {}

  // 2. Live browser origin (when running on a valid production domain)
  if (typeof window !== 'undefined' && window.location?.origin) {
    if (isValidPublicProductionDomain(window.location.origin)) {
      candidates.push(window.location.origin);
    }
  }

  // 3. Admin-configured settings domain
  const settingDomains = [
    settings?.site_domain,
    settings?.domain,
    settings?.public_domain,
    settings?.canonical_domain,
  ].filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
  candidates.push(...settingDomains);

  for (const c of candidates) {
    if (isValidPublicProductionDomain(c)) {
      return normalizeNonWwwDomain(c);
    }
  }

  return '';
}

export const HOMEPAGE_APP_LIMIT = 100;

export function categoryToSlug(name?: string): string {
  if (!name || typeof name !== 'string') return '';
  return name
    .toLowerCase()
    .trim()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function isRootAllAppsCategory(name?: string): boolean {
  const lower = String(name || '').toLowerCase().trim();
  return lower === '' || lower === 'all apps' || lower === 'all' || lower === 'home' || lower === 'apps';
}

export function isSpecialCategoryTab(name?: string): boolean {
  const lower = String(name || '').toLowerCase().trim();
  return isRootAllAppsCategory(lower) || lower === 'categories' || lower === 'top charts';
}

export function getCategoryMetadata(
  categoryNameOrSlug?: string,
  settings?: any
): { meta_title?: string; meta_description?: string; heading?: string; description?: string } | null {
  if (!categoryNameOrSlug || !settings || typeof settings !== 'object') return null;
  const metaMap = settings.category_metadata;
  if (!metaMap || typeof metaMap !== 'object' || Array.isArray(metaMap)) return null;

  const raw = String(categoryNameOrSlug).trim();
  const slug = categoryToSlug(raw);
  const lower = raw.toLowerCase();

  const direct = metaMap[slug] || metaMap[raw] || metaMap[lower];
  if (direct && typeof direct === 'object') return direct;

  for (const [k, v] of Object.entries(metaMap)) {
    if (!v || typeof v !== 'object') continue;
    if (categoryToSlug(k) === slug || k.toLowerCase().trim() === lower) {
      return v as any;
    }
  }
  return null;
}

export function getAllPublicCategories(settings?: any, apps?: any[]): string[] {
  const seenSlugs = new Set<string>();
  const result: string[] = [];

  const pushIfValid = (raw: string) => {
    const trimmed = String(raw || '').trim();
    if (!trimmed || isSpecialCategoryTab(trimmed)) return;
    const slug = categoryToSlug(trimmed);
    if (!slug || seenSlugs.has(slug)) return;
    seenSlugs.add(slug);
    result.push(trimmed);
  };

  if (Array.isArray(settings?.categories)) {
    for (const c of settings.categories) {
      if (typeof c === 'string') pushIfValid(c);
    }
  }

  if (Array.isArray(apps)) {
    for (const app of apps) {
      if (!isPublicReadyApp(app)) continue;
      const rawCat = typeof app.category === 'string'
        ? app.category
        : (typeof app.category_name === 'string' ? app.category_name : '');
      if (!rawCat) continue;
      for (const part of rawCat.split(',')) {
        pushIfValid(part);
      }
    }
  }

  return result;
}

export function resolveCategoryNameFromSlug(
  rawSlug: string,
  settingsCategories?: string[],
  apps?: any[]
): string {
  const cleanSlug = categoryToSlug(decodeURIComponent(String(rawSlug || '')).replace(/^\/+|\/+$/g, ''));
  if (!cleanSlug) return 'All Apps';

  const candidates = getAllPublicCategories({ categories: settingsCategories || [] }, apps);
  const exact = candidates.find((c) => categoryToSlug(c) === cleanSlug);
  if (exact) return exact;

  return cleanSlug
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function appMatchesCategory(app: any, targetCategoryOrSlug: string): boolean {
  if (!app || !targetCategoryOrSlug) return false;
  const targetSlug = categoryToSlug(targetCategoryOrSlug);
  const targetLower = String(targetCategoryOrSlug).toLowerCase().trim();
  if (!targetSlug && !targetLower) return false;

  const rawCat = typeof app.category === 'string'
    ? app.category
    : (typeof app.category?.stringValue === 'string' ? app.category.stringValue : '');
  if (!rawCat) return false;

  const tokens = rawCat
    .split(',')
    .map((c: string) => c.trim())
    .filter(Boolean);

  return tokens.some((token: string) => {
    const tokenSlug = categoryToSlug(token);
    const tokenLower = token.toLowerCase();
    return (targetSlug && tokenSlug === targetSlug) || tokenLower === targetLower;
  });
}

export function formatCategoryExplanationHtml(raw?: string): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  // If Admin already entered HTML markup, pass it through for sanitization
  if (/<\/?(?:p|div|ul|ol|li|h[1-6]|br|strong|em|b|i|a|blockquote)\b/i.test(trimmed)) {
    return trimmed;
  }
  // Convert plain text paragraphs (blank line separated) into clean HTML paragraphs
  const escaped = trimmed
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return escaped
    .split(/\n{2,}/)
    .map((para) => `<p>${para.trim().replace(/\n/g, '<br />')}</p>`)
    .join('');
}



