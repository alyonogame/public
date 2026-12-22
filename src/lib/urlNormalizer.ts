/**
 * Single Source of Truth for URL, Origin, Pathname & Slug Normalization.
 *
 * Enforces the repository-wide canonical standard:
 * - Zero trailing slashes on every non-root path (e.g. /app/my-app, NOT /app/my-app/)
 * - Root homepage preserves RFC 3986 path '/' (e.g. https://domain/)
 * - Duplicate slashes collapsed ('//app//my-app///' -> '/app/my-app')
 * - Lowercase, non-www, HTTPS origin for all non-local hosts
 * - Zero hardcoded domain names (domain-agnostic master clone)
 */

export const TRAILING_SLASH = false as const;

const LOCAL_HOST_CHECK = (hostname: string): boolean => {
  const h = hostname.toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h.endsWith('.local');
};

/**
 * Normalizes a host/origin string to canonical lowercase non-www HTTPS origin (no trailing slash).
 * Preserves http/port for localhost, 127.0.0.1, and *.local development hosts.
 */
export function normalizeOrigin(rawOrigin?: string): string {
  if (!rawOrigin || typeof rawOrigin !== 'string') return '';
  let value = rawOrigin.trim().replace(/^["']+|["']+$/g, '').replace(/\/+$/, '');
  if (!value) return '';

  if (!/^https?:\/\//i.test(value)) {
    value = `https://${value}`;
  }

  try {
    const parsed = new URL(value);
    const cleanHost = parsed.hostname.toLowerCase().replace(/^(?:www\.|admin\.|masterworld\.)+/i, '');
    const isLocal = LOCAL_HOST_CHECK(cleanHost);
    const protocol = isLocal ? parsed.protocol : 'https:';
    return `${protocol}//${cleanHost}${parsed.port ? `:${parsed.port}` : ''}`;
  } catch {
    return value
      .replace(/^http:\/\/(?!localhost|127\.0\.0\.1)/i, 'https://')
      .replace(/^(https?:\/\/)?(?:www\.|admin\.|masterworld\.)+/i, '$1')
      .replace(/\/+$/, '');
  }
}

/**
 * Upgrades external http:// URLs (non-local) to https://.
 */
export function upgradeUrlToHttps(rawUrl?: string): string {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^http:\/\/(?!localhost(?::|\/|$)|127\.0\.0\.1(?::|\/|$)|\[::1\])/i.test(trimmed)) {
    return trimmed.replace(/^http:\/\//i, 'https://');
  }
  return trimmed;
}

/**
 * Normalizes any URL pathname to the strict no-trailing-slash canonical form:
 * - Strips query (?...) and hash (#...)
 * - Ensures single leading '/'
 * - Collapses repeated slashes ('//app//slug///' -> '/app/slug')
 * - Strips ALL trailing slashes on every non-root path
 * - Root path always returns '/'
 */
export function normalizePathname(rawPath?: string): string {
  if (!rawPath || typeof rawPath !== 'string') return '/';
  let clean = rawPath.trim().split('?')[0].split('#')[0];
  if (!clean) return '/';
  if (!clean.startsWith('/')) clean = `/${clean}`;
  clean = clean.replace(/\/{2,}/g, '/');
  if (clean.length > 1 && clean.endsWith('/')) {
    clean = clean.replace(/\/+$/, '') || '/';
  }
  return clean;
}

/**
 * Returns true if the given pathname violates the canonical URL rule
 * (contains duplicate slashes or a trailing slash on a non-root path).
 */
export function hasNonCanonicalUrlPath(pathname?: string): boolean {
  if (!pathname || typeof pathname !== 'string') return false;
  const pathOnly = pathname.split('?')[0].split('#')[0];
  if (!pathOnly) return false;
  if (pathOnly.includes('//')) return true;
  if (pathOnly.length > 1 && pathOnly.endsWith('/')) return true;
  return false;
}

/**
 * Sanitizes a user/admin-entered slug into a strict lowercase ASCII hyphenated slug.
 * Never allows leading, trailing, or internal slashes, spaces, or unsafe URL characters.
 */
export function sanitizeSlug(rawSlug?: string): string {
  if (!rawSlug || typeof rawSlug !== 'string') return '';
  return rawSlug
    .toLowerCase()
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Normalizes a slug segment for rendering/lookup of existing records without breaking
 * legacy identifiers containing dots or underscores, while strictly stripping all slashes.
 */
export function normalizeUrlSlugSegment(rawSlug?: string): string {
  if (!rawSlug || typeof rawSlug !== 'string') return '';
  return rawSlug
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/\/+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-{2,}/g, '-')
    .toLowerCase();
}

/**
 * Builds a canonical relative path for known entity types (always NO trailing slash).
 */
export function buildCanonicalPath(
  type: 'app' | 'news' | 'video' | 'category',
  rawSlug?: string
): string {
  const seg = type === 'category' ? sanitizeSlug(rawSlug) : normalizeUrlSlugSegment(rawSlug);
  if (!seg) return '/';
  return `/${type === 'video' ? 'videos' : type}/${seg}`;
}

/**
 * Builds a single canonical URL string from an optional raw URL, fallback path, and origin.
 * Guarantees:
 * - https:// (except localhost / 127.0.0.1 / *.local)
 * - non-www hostname
 * - collapsed slashes
 * - NO trailing slash on non-root paths
 * - root URL ends with '/' (RFC 3986)
 * - strips query strings and hash fragments
 */
export function buildCanonicalUrl(options: {
  rawUrl?: string;
  fallbackPath?: string;
  origin?: string;
}): string {
  const cleanOrigin = normalizeOrigin(options.origin);
  const rawInput = (options.rawUrl || '').trim();
  const fallbackPath = normalizePathname(options.fallbackPath || '/');
  const candidate = rawInput || (cleanOrigin ? `${cleanOrigin}${fallbackPath}` : fallbackPath);

  if (!cleanOrigin) {
    const withoutQuery = candidate.split('?')[0].split('#')[0];
    if (/^https?:\/\//i.test(withoutQuery)) {
      try {
        const parsed = new URL(withoutQuery);
        const originPart = normalizeOrigin(parsed.origin);
        return `${originPart}${normalizePathname(parsed.pathname)}`;
      } catch {
        // fall through to relative normalization
      }
    }
    return normalizePathname(withoutQuery);
  }

  try {
    const parsed = new URL(candidate, cleanOrigin);
    const targetOrigin = new URL(cleanOrigin);
    const cleanHost = targetOrigin.hostname.toLowerCase().replace(/^(?:www\.|admin\.|masterworld\.)+/i, '');
    const isLocal = LOCAL_HOST_CHECK(cleanHost);
    const protocol = isLocal ? targetOrigin.protocol : 'https:';
    const port = targetOrigin.port ? `:${targetOrigin.port}` : '';
    const pathname = normalizePathname(parsed.pathname);
    return `${protocol}//${cleanHost}${port}${pathname}`;
  } catch {
    const stripped = candidate.split('?')[0].split('#')[0];
    if (/^https?:\/\//i.test(stripped)) {
      const pathPart = stripped.replace(/^https?:\/\/[^/]+/i, '');
      return `${cleanOrigin}${normalizePathname(pathPart)}`;
    }
    return `${cleanOrigin}${normalizePathname(stripped)}`;
  }
}

/**
 * Computes a single-hop 301 canonical redirect target for incoming HTTP requests.
 * Combines protocol upgrade (http -> https), www stripping, duplicate-slash collapse,
 * and trailing-slash removal into ONE redirect hop (zero redirect chains).
 * Returns null if the request URL is already canonical.
 */
export function buildRedirectLocation(
  rawUrl: string,
  options?: {
    enforceHttps?: boolean;
    stripWww?: boolean;
    skipTrailingSlashPaths?: string[];
  }
): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }

  const originalHost = parsed.hostname.toLowerCase();
  const isLocal = LOCAL_HOST_CHECK(originalHost);
  const enforceHttps = options?.enforceHttps !== false && !isLocal;
  const stripWww = options?.stripWww !== false;
  const skipPrefixes = options?.skipTrailingSlashPaths || ['/api/'];

  const targetProtocol = enforceHttps ? 'https:' : parsed.protocol;
  const targetHost = stripWww ? originalHost.replace(/^www\./i, '') : originalHost;

  const isSkippedPath = skipPrefixes.some((prefix) =>
    parsed.pathname.toLowerCase().startsWith(prefix.toLowerCase())
  );
  const targetPathname = isSkippedPath ? parsed.pathname : normalizePathname(parsed.pathname);

  const needsRedirect =
    parsed.protocol !== targetProtocol ||
    originalHost !== targetHost ||
    parsed.pathname !== targetPathname;

  if (!needsRedirect) return null;

  const port = parsed.port ? `:${parsed.port}` : '';
  return `${targetProtocol}//${targetHost}${port}${targetPathname}${parsed.search}`;
}
