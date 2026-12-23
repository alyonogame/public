import staticData from '../src/lib/staticData.json';

const EDGE_CLD_TRANSFORM_REGEX =
  /\/upload\/(?:(?:(?:w|h|c|f|q|b|g|r|e|t|ar|dpr|fl|bo|co|l|u|o|a|x|y|z|dn|dl|cs|pg|ac|af|br|du|eo|fps|ki|so|sp|vc|vs)_[a-zA-Z0-9_.:%-]+)(?:,(?:(?:w|h|c|f|q|b|g|r|e|t|ar|dpr|fl|bo|co|l|u|o|a|x|y|z|dn|dl|cs|pg|ac|af|br|du|eo|fps|ki|so|sp|vc|vs)_[a-zA-Z0-9_.:%-]+))*\/)*/;

function getEdgeSizedLogoUrl(url, size = 192) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) return '';
  if (trimmed.includes('res.cloudinary.com') && trimmed.includes('/upload/')) {
    const cleanUrl = trimmed.replace(EDGE_CLD_TRANSFORM_REGEX, '/upload/');
    if (size > 0) {
      return cleanUrl.replace('/upload/', `/upload/f_png,q_auto:best,w_${size},h_${size},c_pad,b_transparent/`);
    }
    return cleanUrl.replace('/upload/', '/upload/f_png,q_auto:best/');
  }
  return trimmed;
}

function getEdgeHeaderLogoUrl(url, size = 240) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) return '';
  if (trimmed.includes('res.cloudinary.com') && trimmed.includes('/upload/')) {
    const cleanUrl = trimmed.replace(EDGE_CLD_TRANSFORM_REGEX, '/upload/');
    if (size > 0) {
      return cleanUrl.replace('/upload/', `/upload/f_auto,q_auto:best,w_${size},h_${size},c_fit/`);
    }
    return cleanUrl.replace('/upload/', '/upload/f_auto,q_auto:best/');
  }
  return trimmed;
}

function escapeEdgeHtml(unsafe) {
  return String(unsafe || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function isPngBytesEdge(bytes) {
  return Boolean(
    bytes &&
      bytes.byteLength > 64 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
  );
}

function wrapPngInIcoEdge(pngBytes, size = 48) {
  const len = pngBytes.byteLength;
  const ico = new Uint8Array(22 + len);
  const view = new DataView(ico.buffer);
  view.setUint16(0, 0, true); // Reserved = 0
  view.setUint16(2, 1, true); // Type = 1 (ICO)
  view.setUint16(4, 1, true); // Count = 1
  const dim = size >= 256 || size <= 0 ? 0 : size;
  ico[6] = dim;
  ico[7] = dim;
  ico[8] = 0;
  ico[9] = 0;
  view.setUint16(10, 1, true); // Planes = 1
  view.setUint16(12, 32, true); // BitCount = 32
  view.setUint32(14, len, true); // BytesInRes
  view.setUint32(18, 22, true); // ImageOffset = 22
  ico.set(pngBytes, 22);
  return ico;
}

function fromEdgeRestValueFull(field) {
  if (!field || typeof field !== 'object') return undefined;
  if ('stringValue' in field) return field.stringValue;
  if ('integerValue' in field) return Number(field.integerValue);
  if ('doubleValue' in field) return Number(field.doubleValue);
  if ('booleanValue' in field) return Boolean(field.booleanValue);
  if ('nullValue' in field) return null;
  if ('timestampValue' in field) return field.timestampValue;
  if ('arrayValue' in field) return (field.arrayValue?.values || []).map(fromEdgeRestValueFull);
  if ('mapValue' in field) return fromEdgeRestDocFull(field.mapValue?.fields || {});
  return undefined;
}

function fromEdgeRestDocFull(fields) {
  if (!fields || typeof fields !== 'object') return {};
  const out = {};
  for (const [k, v] of Object.entries(fields)) {
    const val = fromEdgeRestValueFull(v);
    if (val !== undefined) out[k] = val;
  }
  return out;
}

const SENSITIVE_EDGE_KEYS = new Set([
  'turnstile_secret_key',
  'cloudinary_api_secret',
  'cloudinary_api_key',
  'gemini_api_key',
  'admin_password',
  'admin_totp_secret',
  '_rest_admin_bypass'
]);

const REDACTED_EDGE_LINK_KEYS = [
  'more_information_url',
  'download_url',
  'encrypted_link',
  'encrypted_download_url',
  'encrypted_links',
  'link',
  'url',
  'raw_link',
  'direct_url',
  'apk_url',
  'mirror_url',
  'secure_link',
  'download_link'
];

function isEdgePublicItem(item) {
  if (!item || typeof item !== 'object') return false;
  if (!item.slug && !item.id) return false;
  if (item.sync_to_public === false || item.sync_to_public === 'false' || item.sync_to_public === 0 || item.sync_to_public === '0') return false;
  if (item.is_published === false || item.is_published === 'false') return false;
  if (item.is_draft === true || item.is_draft === 'true') return false;
  if (item.is_hidden === true || item.is_hidden === 'true') return false;
  if (typeof item.status === 'string') {
    const st = item.status.trim().toLowerCase();
    if (st === 'draft' || st === 'unpublished' || st === 'hidden' || st === 'archived') return false;
  }
  return true;
}

function normalizeEdgeSlugSegment(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch (_) {}
  return decoded
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/\/+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-{2,}/g, '-')
    .toLowerCase();
}

function sanitizeEdgeCategorySlug(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch (_) {}
  return decoded
    .toLowerCase()
    .trim()
    .replace(/^\/+|\/+$/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function resolveEdgeAppSlug(rawSlug, appsList) {
  if (!rawSlug || !Array.isArray(appsList) || appsList.length === 0) return null;
  let decoded = String(rawSlug);
  try {
    decoded = decodeURIComponent(decoded);
  } catch (_) {}
  let clean = decoded.replace(/^\/+|\/+$/g, '').toLowerCase().trim();
  clean = clean.replace(/[-_]+$/g, '');
  if (!clean) return null;

  const getField = (a, k) => (a && a[k] !== undefined ? String(a[k]) : '');

  let matched = appsList.find((a) => getField(a, 'slug').toLowerCase().trim() === clean);
  if (matched) return matched;

  matched = appsList.find((a) => getField(a, 'id').toLowerCase().trim() === clean);
  if (matched) return matched;

  matched = appsList.find((a) => {
    const sn = a && a.serial_number;
    return sn !== undefined && sn !== null && String(sn).trim().toLowerCase() === clean;
  });
  if (matched) return matched;

  const normalizedClean = clean.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (normalizedClean) {
    matched = appsList.find(
      (a) => getField(a, 'slug').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') === normalizedClean
    );
    if (matched) return matched;

    matched = appsList.find(
      (a) => getField(a, 'id').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') === normalizedClean
    );
    if (matched) return matched;

    matched = appsList.find(
      (a) => getField(a, 'name').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') === normalizedClean
    );
    if (matched) return matched;
  }

  return null;
}

function resolveEdgeGenericSlug(rawSlug, list) {
  if (!rawSlug || !Array.isArray(list) || list.length === 0) return null;
  let decoded = String(rawSlug);
  try {
    decoded = decodeURIComponent(decoded);
  } catch (_) {}
  const clean = decoded.replace(/^\/+|\/+$/g, '').toLowerCase().trim();
  if (!clean) return null;

  let matched = list.find((it) => String(it?.slug || '').toLowerCase().trim() === clean);
  if (matched) return matched;

  matched = list.find((it) => String(it?.id || '').toLowerCase().trim() === clean);
  if (matched) return matched;

  const normalizedClean = clean.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  if (normalizedClean) {
    matched = list.find(
      (it) =>
        String(it?.slug || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') === normalizedClean ||
        String(it?.id || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') === normalizedClean
    );
    if (matched) return matched;
  }

  return null;
}

function sanitizeEdgePublicApp(app) {
  if (!app || typeof app !== 'object') return app;
  const hasSecureLink = Boolean(
    app.has_secure_link ||
      app.link_configured ||
      app.more_information_url ||
      app.download_url ||
      app.encrypted_link ||
      app.encrypted_download_url ||
      app.link ||
      app.raw_link ||
      app.direct_url ||
      app.apk_url ||
      app.mirror_url ||
      app.secure_link ||
      app.download_link ||
      (app.url && !String(app.url).includes('com.example'))
  );
  const copy = { ...app, has_secure_link: hasSecureLink, link_configured: hasSecureLink };
  for (const key of REDACTED_EDGE_LINK_KEYS) {
    delete copy[key];
  }
  return copy;
}

async function fetchEdgeFirestoreDocFull(projectId, databaseId, apiKey, docId) {
  const dbs = databaseId && databaseId !== '(default)' ? [databaseId, '(default)'] : ['(default)'];
  for (const dbId of dbs) {
    try {
      const readUrl = new URL(`https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents/store_data/${encodeURIComponent(docId)}`);
      if (apiKey) readUrl.searchParams.set('key', apiKey);
      const res = await fetch(readUrl.toString(), { headers: { Accept: 'application/json' } });
      if (res.ok) {
        const json = await res.json().catch(() => null);
        if (json && json.fields) {
          return { fields: json.fields, data: fromEdgeRestDocFull(json.fields) };
        }
      }
    } catch (_) {}
  }
  return null;
}

async function fetchEdgeSettingsDoc(projectId, databaseId, apiKey, docId) {
  const doc = await fetchEdgeFirestoreDocFull(projectId, databaseId, apiKey, docId);
  return doc ? doc.fields : null;
}

async function getEdgePublicSettings(envObj) {
  const base = (staticData && staticData.settings) || {};
  const now = Date.now();
  if (globalThis.__EDGE_MW_SETTINGS_CACHE__ && now < globalThis.__EDGE_MW_SETTINGS_CACHE__.expiresAt) {
    return globalThis.__EDGE_MW_SETTINGS_CACHE__.data;
  }
  const projectId = String(envObj?.VITE_FIREBASE_PROJECT_ID || envObj?.FIREBASE_PROJECT_ID || '').trim();
  const apiKey = String(envObj?.VITE_FIREBASE_API_KEY || envObj?.FIREBASE_API_KEY || '').trim();
  const databaseId = String(envObj?.VITE_FIREBASE_DATABASE_ID || envObj?.FIREBASE_DATABASE_ID || '(default)').trim() || '(default)';
  let merged = { ...base };
  const applyFields = (fields) => {
    if (!fields) return;
    for (const [k, f] of Object.entries(fields)) {
      if (SENSITIVE_EDGE_KEYS.has(k)) continue;
      const val = fromEdgeRestValueFull(f);
      if (val !== undefined && val !== '') {
        merged[k] = val;
      }
    }
  };
  if (projectId) {
    const [pubFields, settingsFields] = await Promise.all([
      fetchEdgeSettingsDoc(projectId, databaseId, apiKey, 'public_settings'),
      fetchEdgeSettingsDoc(projectId, databaseId, apiKey, 'settings')
    ]);
    // Apply public_settings first as baseline, then authoritative settings second (ignoring empty strings)
    applyFields(pubFields);
    applyFields(settingsFields);
  }
  if (!String(merged.logo_url || '').trim() && String(merged.favicon_url || '').trim()) {
    merged.logo_url = merged.favicon_url;
  }
  if (!String(merged.favicon_url || '').trim() && String(merged.logo_url || '').trim()) {
    merged.favicon_url = merged.logo_url;
  }
  globalThis.__EDGE_MW_SETTINGS_CACHE__ = { data: merged, expiresAt: now + 60 * 1000 };
  return merged;
}

async function getEdgePublicCatalog(envObj, forceRefresh = false) {
  const now = Date.now();
  const lastForced = Number(globalThis.__EDGE_MW_LAST_FORCE_REFRESH__ || 0);
  const bypassCache = Boolean(forceRefresh && (now - lastForced) > 3000);
  if (bypassCache) {
    globalThis.__EDGE_MW_LAST_FORCE_REFRESH__ = now;
  }
  if (!bypassCache && globalThis.__EDGE_MW_CATALOG_CACHE__ && now < globalThis.__EDGE_MW_CATALOG_CACHE__.expiresAt) {
    return globalThis.__EDGE_MW_CATALOG_CACHE__.data;
  }

  let apps = Array.isArray(staticData?.apps) ? staticData.apps.filter(isEdgePublicItem).map(sanitizeEdgePublicApp) : [];
  let news = Array.isArray(staticData?.news) ? staticData.news.filter(isEdgePublicItem) : [];
  let videos = Array.isArray(staticData?.videos) ? staticData.videos.filter(isEdgePublicItem) : [];
  const baseSettings = await getEdgePublicSettings(envObj);
  const settings = { ...baseSettings };
  for (const k of SENSITIVE_EDGE_KEYS) delete settings[k];

  const projectId = String(envObj?.VITE_FIREBASE_PROJECT_ID || envObj?.FIREBASE_PROJECT_ID || '').trim();
  const apiKey = String(envObj?.VITE_FIREBASE_API_KEY || envObj?.FIREBASE_API_KEY || '').trim();
  const databaseId = String(envObj?.VITE_FIREBASE_DATABASE_ID || envObj?.FIREBASE_DATABASE_ID || '(default)').trim() || '(default)';

  if (projectId) {
    try {
      const [metaDoc, c0Doc, c1Doc, c2Doc, newsDoc, videosDoc] = await Promise.all([
        fetchEdgeFirestoreDocFull(projectId, databaseId, apiKey, 'apps_meta'),
        fetchEdgeFirestoreDocFull(projectId, databaseId, apiKey, 'apps_chunk_0'),
        fetchEdgeFirestoreDocFull(projectId, databaseId, apiKey, 'apps_chunk_1'),
        fetchEdgeFirestoreDocFull(projectId, databaseId, apiKey, 'apps_chunk_2'),
        fetchEdgeFirestoreDocFull(projectId, databaseId, apiKey, 'news'),
        fetchEdgeFirestoreDocFull(projectId, databaseId, apiKey, 'videos'),
      ]);

      const chunkItems = [];
      for (const cd of [c0Doc, c1Doc, c2Doc]) {
        if (cd?.data && Array.isArray(cd.data.items)) {
          chunkItems.push(...cd.data.items);
        }
      }

      const rawNumChunks = Number(metaDoc?.data?.numChunks || 0);
      const totalChunks = Number.isFinite(rawNumChunks) && rawNumChunks > 3 ? Math.min(rawNumChunks, 16) : 0;
      if (totalChunks > 3) {
        const extraPromises = [];
        for (let i = 3; i < totalChunks; i++) {
          extraPromises.push(fetchEdgeFirestoreDocFull(projectId, databaseId, apiKey, `apps_chunk_${i}`));
        }
        const extraDocs = await Promise.all(extraPromises);
        for (const cd of extraDocs) {
          if (cd?.data && Array.isArray(cd.data.items)) {
            chunkItems.push(...cd.data.items);
          }
        }
      } else if (c2Doc?.data && Array.isArray(c2Doc.data.items) && c2Doc.data.items.length > 0 && !metaDoc) {
        for (let i = 3; i < 8; i++) {
          const nextChunk = await fetchEdgeFirestoreDocFull(projectId, databaseId, apiKey, `apps_chunk_${i}`);
          if (!nextChunk?.data || !Array.isArray(nextChunk.data.items) || nextChunk.data.items.length === 0) break;
          chunkItems.push(...nextChunk.data.items);
        }
      }

      if (chunkItems.length > 0) {
        apps = chunkItems.filter(isEdgePublicItem).map(sanitizeEdgePublicApp);
      }
      if (newsDoc?.data && Array.isArray(newsDoc.data.items) && newsDoc.data.items.length > 0) {
        news = newsDoc.data.items.filter(isEdgePublicItem);
      }
      if (videosDoc?.data && Array.isArray(videosDoc.data.items) && videosDoc.data.items.length > 0) {
        videos = videosDoc.data.items.filter(isEdgePublicItem);
      }
    } catch (_) {}
  }

  const catalog = {
    apps,
    news,
    videos,
    settings,
    firestoreConfigured: Boolean(projectId),
  };
  globalThis.__EDGE_MW_CATALOG_CACHE__ = {
    data: catalog,
    expiresAt: now + (apps.length > 0 ? 60 * 1000 : 15 * 1000),
  };
  return catalog;
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const rawHost = url.hostname.toLowerCase();

  // 1. Single-hop 301 Canonical Redirect: enforce https:// (non-local), non-www, collapsed slashes, NO trailing slash (except /), and single-hop legacy aliases
  const rawMethod = (context.request.method || 'GET').toUpperCase();
  const isSafeRedirectMethod = rawMethod === 'GET' || rawMethod === 'HEAD';
  const isEdgeLocalHost =
    rawHost === 'localhost' ||
    rawHost === '127.0.0.1' ||
    rawHost === '[::1]' ||
    rawHost.endsWith('.local');

  const rawPathname = url.pathname || '/';
  const isApiPath = rawPathname.toLowerCase().startsWith('/api/');

  let targetProtocol = url.protocol;
  if (!isEdgeLocalHost && targetProtocol !== 'https:') {
    targetProtocol = 'https:';
  }
  const targetHost = rawHost.startsWith('www.') ? rawHost.replace(/^www\./i, '') : rawHost;
  let targetPathname = rawPathname;
  if (!isApiPath) {
    targetPathname = rawPathname.replace(/\/{2,}/g, '/');
    if (targetPathname.length > 1 && targetPathname.endsWith('/')) {
      targetPathname = targetPathname.replace(/\/+$/, '') || '/';
    }

    if (isSafeRedirectMethod && !rawHost.startsWith('admin.') && !rawHost.startsWith('masterworld.')) {
      const lowerNorm = targetPathname.toLowerCase();
      if (lowerNorm === '/developer' || lowerNorm.startsWith('/developer/')) {
        targetPathname = '/developers';
      } else if (lowerNorm === '/faqs') {
        targetPathname = '/faq';
      } else if (lowerNorm === '/video') {
        targetPathname = '/videos';
      } else if (lowerNorm.startsWith('/video/')) {
        const seg = normalizeEdgeSlugSegment(targetPathname.slice('/video/'.length));
        targetPathname = seg ? `/videos/${seg}` : '/videos';
      } else if (lowerNorm === '/blogs' || lowerNorm.startsWith('/blogs/') || lowerNorm === '/blog' || lowerNorm.startsWith('/blog/')) {
        targetPathname = '/';
      } else if (lowerNorm.startsWith('/apps/') || lowerNorm.startsWith('/game/') || lowerNorm.startsWith('/apk/')) {
        const rawRest = targetPathname.replace(/^\/(?:apps|game|apk)\//i, '');
        const seg = normalizeEdgeSlugSegment(rawRest);
        targetPathname = seg ? `/app/${seg}` : '/';
      } else if (lowerNorm.startsWith('/categories/')) {
        const seg = sanitizeEdgeCategorySlug(targetPathname.slice('/categories/'.length));
        targetPathname = seg ? `/category/${seg}` : '/categories';
      } else if (
        lowerNorm === '/sitemap_index.xml' ||
        lowerNorm === '/sitemap-index.xml' ||
        lowerNorm === '/sitemapindex.xml'
      ) {
        targetPathname = '/sitemap.xml';
      }
    }
  }

  const needsCanonicalRedirect =
    (targetProtocol !== url.protocol || targetHost !== rawHost) ||
    (isSafeRedirectMethod && !isApiPath && targetPathname !== rawPathname);

  if (needsCanonicalRedirect) {
    const portPart = url.port ? `:${url.port}` : '';
    const locationUrl = `${targetProtocol}//${targetHost}${portPart}${targetPathname}${url.search}`;
    const lowerTarget = targetPathname.toLowerCase();
    const isPrivateRedirect =
      lowerTarget.startsWith('/moreinfo') ||
      lowerTarget.startsWith('/admin') ||
      lowerTarget.startsWith('/login') ||
      lowerTarget.startsWith('/masterworld');
    const isSitemapAliasRedirect = lowerTarget === '/sitemap.xml';
    return new Response(null, {
      status: 301,
      headers: {
        Location: locationUrl,
        'Cache-Control': isPrivateRedirect
          ? 'no-store, private, max-age=0'
          : (isSitemapAliasRedirect ? 'public, max-age=3600' : 'public, max-age=31536000'),
        ...(isPrivateRedirect
          ? { 'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet' }
          : (isSitemapAliasRedirect ? { 'X-Robots-Tag': 'noindex, follow' } : {})),
        'Access-Control-Allow-Origin': '*'
      }
    });
  }

  const pathname = url.pathname;
  const lowerPath = pathname.toLowerCase();

  // 1a. Hard-block accidental exposure of Node server artifacts, sourcemaps, or dotfiles on Cloudflare Pages
  if (
    lowerPath === '/server.cjs' ||
    lowerPath === '/server.cjs.map' ||
    lowerPath.startsWith('/.env') ||
    lowerPath.startsWith('/.git')
  ) {
    return new Response('Not Found', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store, max-age=0',
        'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet',
        'X-Content-Type-Options': 'nosniff'
      }
    });
  }

  // 1b. Edge Brand Icon & Web App Manifest Resolution (Ensures /sitemap*.xml tab icons & PWA manifest always show the high-res brand logo)
  const isIconOrManifest =
    lowerPath === '/favicon.ico' ||
    lowerPath === '/favicon.png' ||
    lowerPath === '/favicon.svg' ||
    lowerPath === '/favicon-16x16.png' ||
    lowerPath === '/favicon-32x32.png' ||
    lowerPath === '/favicon-48x48.png' ||
    lowerPath === '/favicon-96x96.png' ||
    lowerPath === '/favicon-144x144.png' ||
    lowerPath === '/apple-touch-icon.png' ||
    lowerPath === '/apple-touch-icon-precomposed.png' ||
    lowerPath === '/android-chrome-192x192.png' ||
    lowerPath === '/android-chrome-512x512.png' ||
    lowerPath === '/logo.png' ||
    lowerPath === '/site.webmanifest';

  if (isIconOrManifest && !rawHost.startsWith('admin.') && !rawHost.startsWith('masterworld.')) {
    const envObj = context.env || {};
    const settings = await getEdgePublicSettings(envObj);
    const rawLogo = String(
      settings.logo_url ||
        settings.favicon_url ||
        envObj.VITE_SITE_LOGO_URL ||
        envObj.VITE_SITE_FAVICON_URL ||
        ''
    ).trim();
    const rawFavicon = String(
      settings.favicon_url ||
        settings.logo_url ||
        envObj.VITE_SITE_FAVICON_URL ||
        envObj.VITE_SITE_LOGO_URL ||
        rawLogo
    ).trim();

    const hasCustomBrand = Boolean(
      (rawFavicon && (rawFavicon.startsWith('http://') || rawFavicon.startsWith('https://'))) ||
      (rawLogo && (rawLogo.startsWith('http://') || rawLogo.startsWith('https://')))
    );

    if (lowerPath === '/site.webmanifest') {
      const siteTitle = String(settings.site_title || envObj.VITE_SITE_NAME || '').trim();
      const manifestJson = JSON.stringify(
        {
          id: '/',
          start_url: '/',
          scope: '/',
          name: siteTitle,
          short_name: siteTitle,
          display: 'standalone',
          orientation: 'portrait',
          lang: 'en-IN',
          icons: hasCustomBrand
            ? [
                { src: '/favicon-48x48.png', sizes: '48x48', type: 'image/png', purpose: 'any' },
                { src: '/favicon-96x96.png', sizes: '96x96', type: 'image/png', purpose: 'any' },
                { src: '/favicon-144x144.png', sizes: '144x144', type: 'image/png', purpose: 'any' },
                { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
                { src: '/android-chrome-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
                { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
                { src: '/android-chrome-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
              ]
            : [],
          theme_color: '#2563eb',
          background_color: '#ffffff',
          shortcuts: [{ name: 'News', url: '/news' }]
        },
        null,
        2
      );
      return new Response(manifestJson, {
        status: 200,
        headers: {
          'Content-Type': 'application/manifest+json; charset=utf-8',
          'Cache-Control': hasCustomBrand ? 'public, max-age=3600, s-maxage=3600' : 'public, max-age=60, s-maxage=60',
          'X-Robots-Tag': 'noindex',
          'X-Content-Type-Options': 'nosniff',
          'Access-Control-Allow-Origin': '*'
        }
      });
    }

    const tryStaticBrandIcon = async () => {
      try {
        const assetRes = await context.next();
        const assetCt = (assetRes.headers.get('content-type') || '').toLowerCase();
        if (assetRes.ok && (assetCt.startsWith('image/') || assetCt.includes('icon'))) {
          const iconHeaders = new Headers(assetRes.headers);
          iconHeaders.set(
            'Content-Type',
            lowerPath === '/favicon.ico' ? 'image/x-icon' : (assetCt || 'image/png')
          );
          iconHeaders.set('Cache-Control', 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=86400');
          iconHeaders.set('Access-Control-Allow-Origin', '*');
          iconHeaders.set('Timing-Allow-Origin', '*');
          iconHeaders.delete('X-Robots-Tag');
          return new Response(assetRes.body, {
            status: 200,
            headers: iconHeaders
          });
        }
      } catch (_) {}
      return null;
    };

    if (!hasCustomBrand) {
      const staticIconFallback = await tryStaticBrandIcon();
      if (staticIconFallback) return staticIconFallback;
      return new Response(null, {
        status: 204,
        headers: {
          'Cache-Control': 'no-store',
          'Access-Control-Allow-Origin': '*'
        }
      });
    }

    if (rawFavicon.startsWith('http://') || rawFavicon.startsWith('https://')) {
      let size = 192;
      let sourceUrl = rawFavicon;
      if (lowerPath === '/favicon-16x16.png') size = 16;
      else if (lowerPath === '/favicon-32x32.png') size = 32;
      else if (lowerPath === '/favicon-48x48.png' || lowerPath === '/favicon.ico') size = 48;
      else if (lowerPath === '/favicon-96x96.png') size = 96;
      else if (lowerPath === '/favicon-144x144.png') size = 144;
      else if (lowerPath === '/apple-touch-icon.png' || lowerPath === '/apple-touch-icon-precomposed.png') size = 180;
      else if (lowerPath === '/android-chrome-192x192.png' || lowerPath === '/favicon.png' || lowerPath === '/favicon.svg') size = 192;
      else if (lowerPath === '/android-chrome-512x512.png') size = 512;
      else if (lowerPath === '/logo.png') {
        size = 512;
        sourceUrl = rawLogo || rawFavicon;
      }

      const isSafeEdgeExternalUrl = (candidate) => {
        try {
          const u = new URL(candidate);
          if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
          const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
          if (
            !h ||
            h === 'localhost' ||
            h === '0.0.0.0' ||
            h === '::1' ||
            h.endsWith('.local') ||
            h.endsWith('.internal') ||
            /^127\./.test(h) ||
            /^10\./.test(h) ||
            /^169\.254\./.test(h) ||
            /^192\.168\./.test(h) ||
            /^172\.(1[6-9]|2\d|3[0-1])\./.test(h) ||
            /^f[cd][0-9a-f]{2}:/i.test(h) ||
            /^fe80:/i.test(h)
          ) {
            return false;
          }
          return true;
        } catch (_) {
          return false;
        }
      };

      const targetIconUrl = getEdgeSizedLogoUrl(sourceUrl, size);
      if (targetIconUrl && isSafeEdgeExternalUrl(targetIconUrl)) {
        try {
          const iconRes = await fetch(targetIconUrl, {
            cf: { cacheEverything: true, cacheTtl: 86400 }
          });
          if (iconRes.ok) {
            const upstreamContentType = iconRes.headers.get('content-type') || 'image/png';
            if (lowerPath === '/favicon.ico') {
              const rawBytes = new Uint8Array(await iconRes.arrayBuffer());
              if (rawBytes.byteLength > 64) {
                const isIco = rawBytes[0] === 0 && rawBytes[1] === 0 && rawBytes[2] === 1 && rawBytes[3] === 0;
                const bodyBytes = isPngBytesEdge(rawBytes) ? wrapPngInIcoEdge(rawBytes, 48) : rawBytes;
                const contentType = isPngBytesEdge(rawBytes) || isIco ? 'image/x-icon' : upstreamContentType;
                return new Response(bodyBytes, {
                  status: 200,
                  headers: {
                    'Content-Type': contentType,
                    'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=86400',
                    'Access-Control-Allow-Origin': '*',
                    'Timing-Allow-Origin': '*'
                  }
                });
              }
            }
            return new Response(iconRes.body, {
              status: 200,
              headers: {
                'Content-Type': upstreamContentType,
                'Cache-Control': 'public, max-age=86400, s-maxage=86400, stale-while-revalidate=86400',
                'Access-Control-Allow-Origin': '*',
                'Timing-Allow-Origin': '*'
              }
            });
          }
        } catch (_) {}
      }
      const staticIconFallback = await tryStaticBrandIcon();
      if (staticIconFallback) return staticIconFallback;
    }
  }

  const response = await context.next();

  // Do not rewrite Admin portal responses or API routes
  if (
    rawHost.startsWith('admin.') ||
    rawHost.startsWith('masterworld.') ||
    pathname.startsWith('/api/')
  ) {
    return response;
  }

  // Enforce strict no-store, crawler/desktop/cloud 404 block, and SPA template fallback on /moreinfo gateway routes at the edge
  if (pathname.toLowerCase().startsWith('/moreinfo')) {
    const ua = (context.request.headers.get('user-agent') || '').toLowerCase();
    const chMobile = (context.request.headers.get('sec-ch-ua-mobile') || '').trim();
    const chPlat = (context.request.headers.get('sec-ch-ua-platform') || '')
      .trim()
      .replace(/^"|"$/g, '')
      .toLowerCase();
    const asn = Number(context.request.cf?.asn || 0);
    const asOrg = String(context.request.cf?.asOrganization || '').toLowerCase();

    const isIpadDesktopMode = /macintosh/.test(ua) && /mobile\//.test(ua) && /safari\//.test(ua);

    const isCrawlerOrBot =
      /googlebot|bingbot|yandexbot|baiduspider|duckduckbot|slurp|ahrefsbot|semrushbot|dotbot|mj12bot|petalbot|bytespider|gptbot|claudebot|perplexitybot|ccbot|curl\/|wget\/|python|scrapy|httpx|aiohttp|headlesschrome|puppeteer|playwright|selenium|phantomjs|webdriver/.test(
        ua
      );

    const isDesktopOrDesktopMode =
      chMobile === '?0' ||
      /^(windows|chrome os|chromium os|linux)$/.test(chPlat) ||
      (chPlat === 'macos' && !isIpadDesktopMode) ||
      /windows nt|win64|wow64|cros|x11;\s*linux\s+(x86_64|i[3-6]86)|linux\s+(x86_64|i[3-6]86)/.test(
        ua
      ) ||
      (/macintosh/.test(ua) && !isIpadDesktopMode) ||
      (!/android|iphone|ipad|ipod/.test(ua) && !isIpadDesktopMode);

    const NEVER_BLOCK_EDGE_ASNS = new Set([
      13335, 20940, 54113, 15169, 55836, 133982, 132717, 45609, 24560, 9498,
      134898, 132165, 45271, 9829, 18101, 45820, 4758, 24309, 17488, 45117,
      133203, 136154, 58674, 134888
    ]);

    const isCloudServerAsn =
      asn > 0 &&
      !NEVER_BLOCK_EDGE_ASNS.has(asn) &&
      ([16509, 14618, 396982, 8075, 14061, 24940, 16276, 63949, 20473, 12876, 31898].includes(
        asn
      ) ||
        /amazon|aws|digitalocean|hetzner|ovh|linode|vultr|choopa|contabo|leaseweb|alibaba|tencent|azure|microsoft/.test(
          asOrg
        ));

    if (isCrawlerOrBot || isDesktopOrDesktopMode || isCloudServerAsn) {
      const disguised404Html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>404 — Page Not Found</title><meta name="robots" content="noindex,nofollow,noarchive,nosnippet"><style>body{margin:0;font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#fafafa;color:#18181b;text-align:center;padding:24px}.box{max-width:380px}.badge{width:64px;height:64px;border-radius:16px;background:#f4f4f5;color:#71717a;display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:20px;margin-bottom:20px}h1{font-size:22px;margin:0 0 8px}p{font-size:14px;color:#71717a;margin:0 0 24px;line-height:1.5}a{display:inline-block;padding:10px 24px;background:#2563eb;color:#fff;text-decoration:none;border-radius:14px;font-weight:600;font-size:14px}</style></head><body><div class="box"><div class="badge">404</div><h1>404 — Page Not Found</h1><p>The page you are looking for does not exist or is unavailable.</p><a href="/">Home</a></div></body></html>`;
      return new Response(disguised404Html, {
        status: 404,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store, no-cache, must-revalidate, private, max-age=0',
          'CDN-Cache-Control': 'no-store, private',
          'Cloudflare-CDN-Cache-Control': 'no-store, private',
          'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet',
          'Referrer-Policy': 'no-referrer',
          'X-Content-Type-Options': 'nosniff',
          'X-Frame-Options': 'DENY'
        }
      });
    }

    let gatewayRes = response;
    if (context.env && context.env.ASSETS) {
      const gwUrl = new URL('/gateway.html', url.origin);
      const gwAssetRes = await context.env.ASSETS.fetch(new Request(gwUrl.toString(), context.request)).catch(() => null);
      if (gwAssetRes && gwAssetRes.ok) {
        gatewayRes = gwAssetRes;
      } else if (gatewayRes.status === 404) {
        const tplUrl = new URL('/template.html', url.origin);
        const tplRes = await context.env.ASSETS.fetch(new Request(tplUrl.toString(), context.request)).catch(() => null);
        if (tplRes && tplRes.ok) {
          gatewayRes = tplRes;
        } else {
          const idxUrl = new URL('/index.html', url.origin);
          const idxRes = await context.env.ASSETS.fetch(new Request(idxUrl.toString(), context.request)).catch(() => null);
          if (idxRes && idxRes.ok) {
            gatewayRes = idxRes;
          }
        }
      }
    }

    const headers = new Headers(gatewayRes.headers);
    headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, private, max-age=0');
    headers.set('CDN-Cache-Control', 'no-store, private');
    headers.set('Cloudflare-CDN-Cache-Control', 'no-store, private');
    headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
    headers.set('Referrer-Policy', 'no-referrer');
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('X-Frame-Options', 'DENY');
    headers.set('Cross-Origin-Resource-Policy', 'same-origin');
    headers.set('Vary', 'Accept-Encoding, User-Agent');

    // Inject live Cloudflare Pages runtime Turnstile Site Key directly into /moreinfo HTML at the Edge
    // so even when the site is compiled into static code or env vars are marked Encrypted/Secret,
    // the browser receives the exact 24-character 0x4... Site Key at 0ms on page load.
    const envObj = context.env || {};
    const rawEdgeCandidates = [
      envObj.VITE_TURNSTILE_SITE_KEY,
      envObj.TURNSTILE_SITE_KEY,
      envObj.CF_TURNSTILE_SITE_KEY,
      envObj.CLOUDFLARE_TURNSTILE_SITE_KEY,
      envObj.PUBLIC_TURNSTILE_SITE_KEY,
      envObj.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
      envObj.VITE_TURNSTILE_KEY,
      envObj.TURNSTILE_KEY,
    ];
    let edgeSiteKey = '';
    for (const raw of rawEdgeCandidates) {
      if (typeof raw !== 'string') continue;
      const cleaned = raw
        .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
        .trim()
        .replace(/^[A-Za-z0-9_]+\s*=\s*/, '')
        .replace(/^["'`]+|["'`]+$/g, '')
        .trim();
      const m = cleaned.match(/^(0x4[A-Za-z0-9_-]{16,25})$/);
      if (m) {
        edgeSiteKey = m[1];
        break;
      }
    }

    const gwContentType = (gatewayRes.headers.get('content-type') || '').toLowerCase();
    if (gwContentType.includes('text/html')) {
      let htmlText = await gatewayRes.text();
      // Safety net: if fallback template.html was served with an unpruned >40KB inline stylesheet,
      // swap it back to the immutable cached stylesheet URL so slow mobile clients never re-download 308KB uncached CSS.
      htmlText = htmlText.replace(
        /<style\b[^>]*id=["']vite-inline-css["'][^>]*data-full-css=["']([^"']+)["'][^>]*>([\s\S]*?)<\/style>/gi,
        (fullMatch, fullCssHref, cssBody) => {
          if (typeof cssBody === 'string' && cssBody.length > 40000 && fullCssHref) {
            return `<link id="vite-inline-css" rel="stylesheet" href="${fullCssHref}">`;
          }
          return fullMatch;
        }
      );

      // Strip public SEO, social tags, JSON-LD, manifest, opensearch, RSS, non-gateway preloads, and external fonts on /moreinfo
      htmlText = htmlText
        .replace(/<title[\s\S]*?<\/title>/gi, '')
        .replace(/<meta\s+[^>]*name=["'](?:description|keywords|robots|googlebot|bingbot|referrer|application-name|thumbnail)["'][^>]*\/?>/gi, '')
        .replace(/<meta\s+[^>]*property=["'](?:og|article):[^"']+["'][^>]*\/?>/gi, '')
        .replace(/<meta\s+[^>]*name=["']twitter:[^"']+["'][^>]*\/?>/gi, '')
        .replace(/<link\s+[^>]*rel=["'](?:canonical|manifest|alternate|search|image_src)["'][^>]*\/?>/gi, '')
        .replace(/<link\s+[^>]*href=["']https?:\/\/(?:fonts\.googleapis\.com|fonts\.gstatic\.com|res\.cloudinary\.com)[^"']*["'][^>]*\/?>/gi, '')
        .replace(/<noscript>\s*<link\s+[^>]*fonts\.googleapis\.com[^>]*\/?>\s*<\/noscript>/gi, '')
        .replace(/<link\s+[^>]*rel=["']modulepreload["'][^>]*href=["'][^"']*(?:vendor-icons|App-)[^"']*["'][^>]*\/?>/gi, '')
        .replace(/<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, '');

      const hasTurnstileScript = /challenges\.cloudflare\.com\/turnstile\/v0\/api\.js/i.test(htmlText);
      const hasTurnstilePreconnect = /rel=["']preconnect["'][^>]*challenges\.cloudflare\.com/i.test(htmlText);

      const gatewayHeadTags = [
        '<title>Verification Portal</title>',
        '<meta name="description" content="Verification Portal">',
        '<meta name="referrer" content="no-referrer">',
        '<meta name="robots" content="noindex, nofollow, noarchive, nosnippet, noimageindex, notranslate">',
        !hasTurnstilePreconnect ? '<link rel="preconnect" href="https://challenges.cloudflare.com" crossorigin>' : '',
        !hasTurnstilePreconnect ? '<link rel="dns-prefetch" href="https://challenges.cloudflare.com">' : '',
        !hasTurnstileScript ? '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script>' : '',
        edgeSiteKey ? `<script>window.__CF_EDGE_TURNSTILE_SITE_KEY__=${JSON.stringify(edgeSiteKey)};</script>` : '',
      ].filter(Boolean).join('');

      const injectedHtml = htmlText.includes('</head>')
        ? htmlText.replace('</head>', `${gatewayHeadTags}</head>`)
        : `${gatewayHeadTags}${htmlText}`;
      headers.delete('content-length');
      headers.delete('etag');
      return new Response(injectedHtml, {
        status: gatewayRes.ok ? 200 : gatewayRes.status,
        statusText: gatewayRes.ok ? 'OK' : gatewayRes.statusText,
        headers
      });
    }

    return new Response(gatewayRes.body, {
      status: gatewayRes.ok ? 200 : gatewayRes.status,
      statusText: gatewayRes.ok ? 'OK' : gatewayRes.statusText,
      headers
    });
  }

  const bareHost = rawHost.replace(/^(?:www\.|admin\.|masterworld\.)+/i, '');
  const isLocal =
    bareHost === 'localhost' ||
    bareHost === '127.0.0.1' ||
    bareHost === '[::1]' ||
    bareHost.endsWith('.local');
  if ((isLocal || !bareHost) && response.status !== 404) {
    return response;
  }

  const portPart = url.port ? `:${url.port}` : '';
  const canonicalOrigin = isLocal ? `${url.protocol}//${rawHost}${portPart}` : `https://${bareHost}`;
  const escapedBareHost = bareHost.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const contentType = (response.headers.get('content-type') || '').toLowerCase();

  // 2. Canonical 301 redirects for legacy sitemap index aliases
  if (
    lowerPath === '/sitemap_index.xml' ||
    lowerPath === '/sitemap-index.xml' ||
    lowerPath === '/sitemapindex.xml'
  ) {
    return new Response(null, {
      status: 301,
      headers: {
        Location: `${canonicalOrigin}/sitemap.xml`,
        'X-Robots-Tag': 'noindex, follow',
        'Cache-Control': 'public, max-age=3600',
      }
    });
  }

  // 2b. Dynamic Edge Normalization for XML Sitemaps, GZ Sitemaps, RSS, OpenSearch, Robots.txt, LLMs.txt & AI Catalog
  const isGzXml = lowerPath.endsWith('.xml.gz');
  const effectiveLowerPath = isGzXml ? lowerPath.slice(0, -3) : lowerPath;

  const isSeoAsset =
    isGzXml ||
    lowerPath.endsWith('.xml') ||
    lowerPath === '/robots.txt' ||
    lowerPath === '/llms.txt' ||
    lowerPath === '/ai-catalog.json' ||
    lowerPath === '/.well-known/ai-catalog.json';

  if (isSeoAsset) {
    let text = '';
    const isXmlAsset = effectiveLowerPath.endsWith('.xml');
    const isJsonAsset = effectiveLowerPath.endsWith('.json');
    const isPlainTextAsset = effectiveLowerPath === '/robots.txt' || effectiveLowerPath === '/llms.txt';
    const resolvedContentType = isGzXml
      ? 'application/gzip'
      : isXmlAsset
        ? 'application/xml; charset=utf-8'
        : isJsonAsset
          ? 'application/json; charset=utf-8'
          : 'text/plain; charset=utf-8';

    const EDGE_BASELINE_DATE = '2026-09-01T00:00:00+00:00';
    const nowEdgeMs = Date.now();
    const parseEdgeDateMs = (val) => {
      if (!val) return null;
      try {
        if (typeof val === 'object' && val !== null) {
          if (typeof val.seconds === 'number') return val.seconds * 1000;
          if (typeof val._seconds === 'number') return val._seconds * 1000;
        }
        if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
          return val > 1e11 ? val : val * 1000;
        }
        if (typeof val === 'string' && val.trim()) {
          const p = Date.parse(val.trim());
          if (!Number.isNaN(p) && p > 0) return p;
        }
      } catch (_) {}
      return null;
    };
    const formatEdgeDate = (val, fallback = EDGE_BASELINE_DATE) => {
      const ms = parseEdgeDateMs(val);
      if (ms === null || ms > nowEdgeMs + 300000) return fallback;
      return new Date(ms).toISOString().replace(/\.\d{3}Z$/, '+00:00');
    };
    const resolveEdgeItemDate = (item, fallback = EDGE_BASELINE_DATE) => {
      if (!item || typeof item !== 'object') return fallback;
      for (const raw of [item.updated_at, item.published_at, item.publish_date, item.created_at, item.added_date, item.date]) {
        const ms = parseEdgeDateMs(raw);
        if (ms !== null && ms <= nowEdgeMs + 300000) {
          return new Date(ms).toISOString().replace(/\.\d{3}Z$/, '+00:00');
        }
      }
      return fallback;
    };
    const getEdgeLatestDate = (items, fallback = EDGE_BASELINE_DATE) => {
      let maxMs = 0;
      for (const item of items || []) {
        const d = resolveEdgeItemDate(item, '');
        if (!d) continue;
        const ms = Date.parse(d);
        if (!Number.isNaN(ms) && ms > maxMs) maxMs = ms;
      }
      return maxMs > 0 ? new Date(maxMs).toISOString().replace(/\.\d{3}Z$/, '+00:00') : fallback;
    };
    const getEdgeMaxDate = (...dates) => {
      let maxMs = 0;
      let best = EDGE_BASELINE_DATE;
      for (const d of dates) {
        const ms = parseEdgeDateMs(d);
        if (ms !== null && ms <= nowEdgeMs + 300000 && ms > maxMs) {
          maxMs = ms;
          best = new Date(ms).toISOString().replace(/\.\d{3}Z$/, '+00:00');
        }
      }
      return best;
    };
    const escapeEdgeXml = (unsafe) =>
      String(unsafe || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    const escapeEdgeCdata = (unsafe) => String(unsafe || '').replace(/\]\]>/g, ']]]]><![CDATA[>');
    const normalizeEdgeXmlPath = (pathPart, fallback = '/') => {
      let clean = String(pathPart || '').trim();
      if (!clean) clean = fallback || '/';
      if (!clean.startsWith('/')) clean = `/${clean}`;
      clean = clean.replace(/\/{2,}/g, '/');
      if (clean.length > 1 && clean.endsWith('/')) {
        clean = clean.replace(/\/+$/, '') || '/';
      }
      return clean;
    };
    const isValidEdgeXmlText = (rawText) => {
      if (!rawText || typeof rawText !== 'string') return false;
      const trimmed = rawText.replace(/^\uFEFF?\s+/, '');
      if (!trimmed) return false;
      if (/^(?:<!doctype\b|<html\b)/i.test(trimmed)) return false;
      if (effectiveLowerPath === '/rss.xml') {
        return /^(?:<\?xml\b[\s\S]*?)?<rss\b/i.test(trimmed.slice(0, 512));
      }
      if (effectiveLowerPath === '/opensearch.xml') {
        return /^(?:<\?xml\b[\s\S]*?)?<OpenSearchDescription\b/i.test(trimmed.slice(0, 512));
      }
      return /^(?:<\?xml\b[\s\S]*?)?<(?:urlset|sitemapindex|rss|OpenSearchDescription)\b/i.test(trimmed.slice(0, 512));
    };

    const isEdgePublic = (item) => {
      if (!item || typeof item !== 'object') return false;
      if (!item.slug && !item.id) return false;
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

    let apps = (staticData?.apps || []).filter(isEdgePublic);
    let news = (staticData?.news || []).filter(isEdgePublic);
    let videos = (staticData?.videos || []).filter(isEdgePublic);
    let resolvedSettings = staticData?.settings || {};

    let rawGzFallbackBuffer = null;
    if (response.ok && !contentType.includes('text/html')) {
      if (isGzXml) {
        try {
          const buf = await response.arrayBuffer();
          if (typeof DecompressionStream === 'function' && buf.byteLength > 0) {
            const ds = new DecompressionStream('gzip');
            const decompressedStream = new Response(buf).body.pipeThrough(ds);
            const candidateText = await new Response(decompressedStream).text();
            if (isValidEdgeXmlText(candidateText)) {
              text = candidateText;
            }
          } else if (buf.byteLength > 0) {
            rawGzFallbackBuffer = buf;
          }
        } catch (_) {}
      } else {
        const candidateText = await response.text();
        if (isXmlAsset) {
          if (isValidEdgeXmlText(candidateText)) {
            text = candidateText;
          }
        } else if (isJsonAsset) {
          const trimmedJson = candidateText.replace(/^\uFEFF?\s+/, '');
          if (trimmedJson.startsWith('{') || trimmedJson.startsWith('[')) {
            text = candidateText;
          }
        } else if (isPlainTextAsset) {
          const trimmedTxt = candidateText.replace(/^\uFEFF?\s+/, '');
          if (!/^(?:<!doctype\b|<html\b)/i.test(trimmedTxt)) {
            text = candidateText;
          }
        }
      }
    }

    const cleanEdgeSlug = (raw) => normalizeEdgeSlugSegment(raw);
    const isCatalogDrivenSeoPath = effectiveLowerPath.startsWith('/sitemap') || effectiveLowerPath === '/rss.xml';
    const hasPlaceholderOrigin = isCatalogDrivenSeoPath && /https?:\/\/example\.com/i.test(text);

    const needsRemoteCatalogForSeo =
      (!text && effectiveLowerPath !== '/robots.txt' && effectiveLowerPath !== '/opensearch.xml') ||
      hasPlaceholderOrigin ||
      (apps.length === 0 && news.length === 0 && videos.length === 0 && isCatalogDrivenSeoPath) ||
      (effectiveLowerPath === '/sitemap.xml' && (!text.includes('sitemap-apps.xml') || !text.includes('sitemap-news.xml') || !text.includes('sitemap-videos.xml'))) ||
      (effectiveLowerPath === '/sitemap-apps.xml' && !text.includes('/app/')) ||
      (effectiveLowerPath === '/sitemap-news.xml' && !text.includes('/news/')) ||
      (effectiveLowerPath === '/sitemap-videos.xml' && !text.includes('/videos/')) ||
      (effectiveLowerPath === '/sitemap-categories.xml' && !text.includes('/category/')) ||
      (effectiveLowerPath === '/rss.xml' && !text.includes('<item>'));

    if (needsRemoteCatalogForSeo) {
      const liveCatalog = await getEdgePublicCatalog(context.env || {});
      if (liveCatalog.apps.length > 0) apps = liveCatalog.apps;
      if (liveCatalog.news.length > 0) news = liveCatalog.news;
      if (liveCatalog.videos.length > 0) videos = liveCatalog.videos;
      if (liveCatalog.settings && Object.keys(liveCatalog.settings).length > 0) {
        resolvedSettings = liveCatalog.settings;
      }
    }

    const developers = Array.isArray(resolvedSettings?.developers) ? resolvedSettings.developers : [];
    const settingsDate = formatEdgeDate(resolvedSettings?.last_updated || resolvedSettings?.updated_at, EDGE_BASELINE_DATE);
    const latestAppDate = getEdgeLatestDate(apps, settingsDate);
    const latestNewsDate = getEdgeLatestDate(news, settingsDate);
    const latestVideoDate = getEdgeLatestDate(videos, settingsDate);
    const latestStaticDate = getEdgeMaxDate(settingsDate, latestAppDate, latestNewsDate, latestVideoDate);
    const latestDevDate = getEdgeMaxDate(getEdgeLatestDate(developers, settingsDate), settingsDate);

    // Self-heal if static file was missing, HTML-poisoned, placeholder-ridden, or stale relative to live Firestore catalog
    const shouldRegenerateSeo =
      (!text && effectiveLowerPath !== '/opensearch.xml') ||
      (isCatalogDrivenSeoPath && /https?:\/\/example\.com/i.test(text)) ||
      (effectiveLowerPath === '/sitemap.xml' && (
        !text.includes('<sitemapindex') ||
        (apps.length > 0 && !text.includes('sitemap-apps.xml')) ||
        (news.length > 0 && !text.includes('sitemap-news.xml')) ||
        (videos.length > 0 && !text.includes('sitemap-videos.xml'))
      )) ||
      (effectiveLowerPath === '/sitemap-apps.xml' && (apps.length > 0 ? !text.includes('/app/') : !text.includes('<url>'))) ||
      (effectiveLowerPath === '/sitemap-news.xml' && (news.length > 0 ? !text.includes('/news/') : !text.includes('<url>'))) ||
      (effectiveLowerPath === '/sitemap-videos.xml' && (videos.length > 0 ? !text.includes('/videos/') : !text.includes('<url>'))) ||
      (effectiveLowerPath === '/sitemap-categories.xml' && !text.includes('<url>')) ||
      (effectiveLowerPath === '/sitemap-static.xml' && !text.includes('<url>')) ||
      (effectiveLowerPath === '/sitemap-developers.xml' && !text.includes('<url>')) ||
      (effectiveLowerPath === '/rss.xml' && (!text.includes('<rss') || ((apps.length > 0 || news.length > 0) && !text.includes('<item>'))));

    if (shouldRegenerateSeo) {
      if (effectiveLowerPath === '/sitemap.xml') {
        const idxEntries = [];
        if (apps.length > 0) idxEntries.push(`  <sitemap><loc>${canonicalOrigin}/sitemap-apps.xml</loc><lastmod>${latestAppDate}</lastmod></sitemap>`);
        idxEntries.push(`  <sitemap><loc>${canonicalOrigin}/sitemap-categories.xml</loc><lastmod>${getEdgeMaxDate(latestAppDate, settingsDate)}</lastmod></sitemap>`);
        idxEntries.push(`  <sitemap><loc>${canonicalOrigin}/sitemap-static.xml</loc><lastmod>${latestStaticDate}</lastmod></sitemap>`);
        if (news.length > 0) idxEntries.push(`  <sitemap><loc>${canonicalOrigin}/sitemap-news.xml</loc><lastmod>${latestNewsDate}</lastmod></sitemap>`);
        if (videos.length > 0) idxEntries.push(`  <sitemap><loc>${canonicalOrigin}/sitemap-videos.xml</loc><lastmod>${latestVideoDate}</lastmod></sitemap>`);
        idxEntries.push(`  <sitemap><loc>${canonicalOrigin}/sitemap-developers.xml</loc><lastmod>${latestDevDate}</lastmod></sitemap>`);
        text = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${idxEntries.join('\n')}\n</sitemapindex>\n`;
      } else if (effectiveLowerPath === '/sitemap-apps.xml') {
        const urlEntries = apps.map(a => {
          const cleanSlugVal = cleanEdgeSlug(a.slug || a.id);
          if (!cleanSlugVal) return '';
          const s = encodeURI(cleanSlugVal);
          const img = a.og_image_url || a.icon_url || '';
          const title = escapeEdgeXml(a.seo_title || a.name || 'Application');
          const imgTag = img ? `\n    <image:image>\n      <image:loc>${escapeEdgeXml(img)}</image:loc>\n      <image:title>${title}</image:title>\n    </image:image>` : '';
          return `  <url>\n    <loc>${canonicalOrigin}/app/${escapeEdgeXml(s)}</loc>\n    <lastmod>${resolveEdgeItemDate(a, settingsDate)}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>${imgTag}\n  </url>`;
        }).filter(Boolean);
        if (urlEntries.length === 0) {
          urlEntries.push(`  <url>\n    <loc>${canonicalOrigin}/</loc>\n    <lastmod>${settingsDate}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>`);
        }
        text = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urlEntries.join('\n')}\n</urlset>\n`;
      } else if (effectiveLowerPath === '/sitemap-categories.xml') {
        const catSet = new Map();
        const registerCat = (rawCat) => {
          const trimmed = String(rawCat || '').trim();
          const lower = trimmed.toLowerCase();
          if (!trimmed || lower === 'all' || lower === 'all apps' || lower === 'home' || lower === 'apps' || lower === 'categories' || lower === 'top charts') return;
          const slug = sanitizeEdgeCategorySlug(trimmed);
          if (slug && !catSet.has(slug)) catSet.set(slug, trimmed);
        };
        for (const c of (resolvedSettings?.categories || [])) registerCat(c);
        for (const a of apps) {
          for (const part of String(a.category || '').split(',')) registerCat(part);
        }
        const catDate = getEdgeMaxDate(latestAppDate, settingsDate);
        const catEntries = [
          `  <url>\n    <loc>${canonicalOrigin}/categories</loc>\n    <lastmod>${catDate}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.85</priority>\n  </url>`,
          `  <url>\n    <loc>${canonicalOrigin}/new-apps</loc>\n    <lastmod>${catDate}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.85</priority>\n  </url>`,
          ...Array.from(catSet.keys()).map((slug) =>
            `  <url>\n    <loc>${canonicalOrigin}/category/${slug}</loc>\n    <lastmod>${catDate}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.85</priority>\n  </url>`
          )
        ].join('\n');
        text = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${catEntries}\n</urlset>\n`;
      } else if (effectiveLowerPath === '/sitemap-news.xml') {
        const urlEntries = news.map(n => {
          const cleanSlugVal = cleanEdgeSlug(n.slug || n.id);
          if (!cleanSlugVal) return '';
          const s = encodeURI(cleanSlugVal);
          const img = n.og_image_url || n.image_url || n.logo_url || '';
          const title = escapeEdgeXml(n.title || 'News Article');
          const imgTag = img ? `\n    <image:image>\n      <image:loc>${escapeEdgeXml(img)}</image:loc>\n      <image:title>${title}</image:title>\n    </image:image>` : '';
          return `  <url>\n    <loc>${canonicalOrigin}/news/${escapeEdgeXml(s)}</loc>\n    <lastmod>${resolveEdgeItemDate(n, settingsDate)}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.8</priority>${imgTag}\n  </url>`;
        }).filter(Boolean);
        if (urlEntries.length === 0) {
          urlEntries.push(`  <url>\n    <loc>${canonicalOrigin}/news</loc>\n    <lastmod>${settingsDate}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.8</priority>\n  </url>`);
        }
        text = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urlEntries.join('\n')}\n</urlset>\n`;
      } else if (effectiveLowerPath === '/sitemap-static.xml') {
        const staticPages = [
          { p: '', d: latestStaticDate, pr: '1.0', cf: 'daily' },
          { p: 'news', d: getEdgeMaxDate(latestNewsDate, settingsDate), pr: '0.8', cf: 'daily' },
          { p: 'videos', d: getEdgeMaxDate(latestVideoDate, settingsDate), pr: '0.7', cf: 'weekly' },
          { p: 'about', d: settingsDate, pr: '0.5', cf: 'monthly' },
          { p: 'contact', d: settingsDate, pr: '0.5', cf: 'monthly' },
          { p: 'faq', d: settingsDate, pr: '0.5', cf: 'monthly' },
          { p: 'privacy', d: settingsDate, pr: '0.3', cf: 'monthly' },
          { p: 'terms', d: settingsDate, pr: '0.3', cf: 'monthly' },
          { p: 'disclaimer', d: settingsDate, pr: '0.3', cf: 'monthly' },
          { p: 'notice', d: settingsDate, pr: '0.3', cf: 'monthly' },
          { p: 'ethics', d: settingsDate, pr: '0.3', cf: 'monthly' },
          { p: 'responsibility', d: settingsDate, pr: '0.3', cf: 'monthly' },
          { p: 'report-removal', d: settingsDate, pr: '0.3', cf: 'monthly' }
        ];
        const urlEntries = staticPages.map(item => {
          const loc = item.p ? `${canonicalOrigin}/${item.p}` : `${canonicalOrigin}/`;
          return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${item.d}</lastmod>\n    <changefreq>${item.cf}</changefreq>\n    <priority>${item.pr}</priority>\n  </url>`;
        }).join('\n');
        text = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlEntries}\n</urlset>\n`;
      } else if (effectiveLowerPath === '/sitemap-videos.xml') {
        const vidEntries = videos.map((v) => {
          const cleanSlugVal = cleanEdgeSlug(v.slug || v.id);
          if (!cleanSlugVal) return '';
          const s = encodeURI(cleanSlugVal);
          return `  <url>\n    <loc>${canonicalOrigin}/videos/${escapeEdgeXml(s)}</loc>\n    <lastmod>${resolveEdgeItemDate(v, settingsDate)}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>`;
        }).filter(Boolean);
        if (vidEntries.length === 0) {
          vidEntries.push(`  <url>\n    <loc>${canonicalOrigin}/videos</loc>\n    <lastmod>${settingsDate}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>`);
        }
        text = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${vidEntries.join('\n')}\n</urlset>\n`;
      } else if (effectiveLowerPath === '/sitemap-developers.xml') {
        text = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${canonicalOrigin}/developers</loc>\n    <lastmod>${latestDevDate}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>\n</urlset>\n`;
      } else if (effectiveLowerPath === '/rss.xml') {
        const siteTitle = String(resolvedSettings?.site_title || '').trim();
        const feedTitle = siteTitle ? `${siteTitle} Updates` : 'Updates Feed';
        const feedDesc = String(resolvedSettings?.seo_description || 'Latest applications and news updates').trim();
        const feedItems = [
          ...news.map((n) => {
            const cleanSlugVal = cleanEdgeSlug(n.slug || n.id);
            if (!cleanSlugVal) return null;
            return {
              title: String(n.title || 'News Article').trim(),
              link: `${canonicalOrigin}/news/${escapeEdgeXml(encodeURI(cleanSlugVal))}`,
              desc: String(n.seo_description || n.description || '').replace(/<[^>]*>?/gm, ' ').replace(/\s+/g, ' ').trim().slice(0, 500),
              cat: String(n.category || 'News').trim(),
              ms: Date.parse(resolveEdgeItemDate(n, settingsDate))
            };
          }).filter(Boolean),
          ...apps.map((a) => {
            const cleanSlugVal = cleanEdgeSlug(a.slug || a.id);
            if (!cleanSlugVal) return null;
            return {
              title: String(a.name || 'Application').trim(),
              link: `${canonicalOrigin}/app/${escapeEdgeXml(encodeURI(cleanSlugVal))}`,
              desc: String(a.seo_description || a.short_description || '').replace(/<[^>]*>?/gm, ' ').replace(/\s+/g, ' ').trim().slice(0, 500),
              cat: String(a.category || 'Apps').trim(),
              ms: Date.parse(resolveEdgeItemDate(a, settingsDate))
            };
          }).filter(Boolean)
        ].sort((a, b) => b.ms - a.ms).slice(0, 50);
        const lastBuild = new Date(feedItems[0]?.ms || Date.parse(settingsDate)).toUTCString();
        const itemsXml = feedItems.map((it) => `    <item>\n      <title><![CDATA[${escapeEdgeCdata(it.title)}]]></title>\n      <link>${it.link}</link>\n      <guid isPermaLink="true">${it.link}</guid>\n      <category><![CDATA[${escapeEdgeCdata(it.cat)}]]></category>\n      <description><![CDATA[${escapeEdgeCdata(it.desc)}]]></description>\n      <pubDate>${new Date(it.ms).toUTCString()}</pubDate>\n    </item>`).join('\n');
        text = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n  <channel>\n    <title><![CDATA[${escapeEdgeCdata(feedTitle)}]]></title>\n    <link>${canonicalOrigin}/</link>\n    <atom:link href="${canonicalOrigin}/rss.xml" rel="self" type="application/rss+xml" />\n    <description><![CDATA[${escapeEdgeCdata(feedDesc)}]]></description>\n    <lastBuildDate>${lastBuild}</lastBuildDate>\n${itemsXml ? `${itemsXml}\n` : ''}  </channel>\n</rss>\n`;
      } else if (effectiveLowerPath === '/robots.txt') {
        text = `User-agent: Googlebot\nAllow: /\nAllow: /api/v1/public/\nAllow: /sitemap.xml\nAllow: /sitemap-*.xml\nAllow: /sitemap*.xml.gz\nAllow: /rss.xml\nDisallow: /api/\nDisallow: /admin/\nDisallow: /login/\nDisallow: /moreinfo/\nDisallow: /safety\nDisallow: /safety-status\nDisallow: /*?q=\nDisallow: /*?s=\n\nUser-agent: Googlebot-Image\nAllow: /\nDisallow: /admin/\nDisallow: /moreinfo/\n\nUser-agent: Google-Favicon\nAllow: /\n\nUser-agent: *\nAllow: /\nAllow: /api/v1/public/\nAllow: /sitemap.xml\nAllow: /sitemap-*.xml\nAllow: /sitemap*.xml.gz\nAllow: /rss.xml\nDisallow: /api/\nDisallow: /admin/\nDisallow: /login/\nDisallow: /moreinfo/\nDisallow: /safety\nDisallow: /safety-status\nDisallow: /*?q=\nDisallow: /*?s=\n\nSitemap: ${canonicalOrigin}/sitemap.xml\n`;
      }
    }

    if (text) {
      const hostVariantRegex = new RegExp(
        `https?:\\/\\/(?:www\\.|admin\\.|masterworld\\.)*${escapedBareHost}`,
        'gi'
      );
      text = text
        .replace(/^\uFEFF?\s+/, '')
        .replace(hostVariantRegex, canonicalOrigin)
        .replace(/https?:\/\/localhost(?::\d+)?/gi, canonicalOrigin)
        .replace(/https?:\/\/127\.0\.0\.1(?::\d+)?/gi, canonicalOrigin)
        .replace(/https?:\/\/example\.com(?=[/"'<])/gi, canonicalOrigin)
        .replace(/<loc>\s*https?:\/\/[^/<]+(\/[^<]*)?\s*<\/loc>/gi, (_, p) => `<loc>${canonicalOrigin}${normalizeEdgeXmlPath(p, '/')}</loc>`)
        .replace(
          /(<(?:loc|image:loc|video:thumbnail_loc)>\s*https?:\/\/)(?:www\.|admin\.|masterworld\.)+([^<\s]+\s*<\/(?:loc|image:loc|video:thumbnail_loc)>)/gi,
          '$1$2'
        );

      if (effectiveLowerPath === '/robots.txt') {
        text = text
          .replace(/^Sitemap:\s*https?:\/\/[^/\s]+\/([^\s]+)$/gm, `Sitemap: ${canonicalOrigin}/$1`)
          .replace(/^Sitemap:\s*\/([^\s]+)$/gm, `Sitemap: ${canonicalOrigin}/$1`);
      } else if (effectiveLowerPath === '/opensearch.xml') {
        text = text
          .replace(/template="(?:https?:\/\/[^/"]+)?\/\?(?:q|s)=\{searchTerms\}"/g, `template="${canonicalOrigin}/?q={searchTerms}"`)
          .replace(/<Image([^>]*)>(?:https?:\/\/[^/<]+)?(\/[^<]+)<\/Image>/gi, `<Image$1>${canonicalOrigin}$2</Image>`);
      } else if (effectiveLowerPath === '/rss.xml') {
        text = text
          .replace(/<(link|guid[^>]*?)>\s*https?:\/\/[^/<]+(\/[^<]*)?\s*<\/(link|guid)>/gi, (_, open, p, close) => `<${open}>${canonicalOrigin}${normalizeEdgeXmlPath(p, '/')}</${close}>`)
          .replace(/(<atom:link[^>]+href=["'])https?:\/\/[^/"']+(\/[^"']*)?(["'])/gi, (_, p1, p, p3) => `${p1}${canonicalOrigin}${normalizeEdgeXmlPath(p, '/rss.xml')}${p3}`);
      }

      // Compute deterministic ETag and extract exact max Last-Modified from XML for instant crawler conditional requests
      let h1 = 0x811c9dc5;
      let h2 = 0x9e3779b9;
      for (let i = 0; i < text.length; i++) {
        const c = text.charCodeAt(i);
        h1 ^= c;
        h1 = Math.imul(h1, 0x01000193);
        h2 ^= c + i;
        h2 = Math.imul(h2, 0x85ebca6b);
      }
      const edgeEtag = `W/"${text.length.toString(16)}-${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}"`;

      let edgeLastModHeader = '';
      if (isXmlAsset) {
        let maxXmlMs = 0;
        const lmRegex = /<(?:lastmod|lastBuildDate|pubDate)>([^<]+)<\/(?:lastmod|lastBuildDate|pubDate)>/gi;
        let lmMatch;
        while ((lmMatch = lmRegex.exec(text)) !== null) {
          const ms = Date.parse(lmMatch[1].trim());
          if (!Number.isNaN(ms) && ms > 0 && ms <= nowEdgeMs + 300000 && ms > maxXmlMs) {
            maxXmlMs = ms;
          }
        }
        if (maxXmlMs > 0) {
          edgeLastModHeader = new Date(maxXmlMs).toUTCString();
        }
      }

      const headers = new Headers();
      headers.set('Content-Type', resolvedContentType);
      headers.set('Cache-Control', 'public, max-age=0, s-maxage=60, must-revalidate');
      headers.set('CDN-Cache-Control', 'public, max-age=60, must-revalidate');
      headers.set('Cloudflare-CDN-Cache-Control', 'public, max-age=60, must-revalidate');
      headers.set('X-Robots-Tag', isXmlAsset ? 'noindex, follow' : 'noindex');
      headers.set('X-Content-Type-Options', 'nosniff');
      headers.set('Vary', 'Accept-Encoding');
      headers.set('ETag', edgeEtag);
      if (edgeLastModHeader) {
        headers.set('Last-Modified', edgeLastModHeader);
      }
      headers.set('Access-Control-Allow-Origin', '*');

      const reqIfNoneMatch = (context.request.headers.get('if-none-match') || '').trim();
      if (reqIfNoneMatch && (reqIfNoneMatch === edgeEtag || reqIfNoneMatch.replace(/^W\//, '') === edgeEtag.replace(/^W\//, ''))) {
        return new Response(null, { status: 304, statusText: 'Not Modified', headers });
      }

      if (isGzXml) {
        if (typeof CompressionStream === 'function') {
          const cs = new CompressionStream('gzip');
          const compressedStream = new Response(text).body.pipeThrough(cs);
          const gzOut = await new Response(compressedStream).arrayBuffer();
          return new Response(gzOut, {
            status: 200,
            statusText: 'OK',
            headers
          });
        }
        headers.set('Content-Type', 'application/xml; charset=utf-8');
        return new Response(text, {
          status: 200,
          statusText: 'OK',
          headers
        });
      }

      return new Response(text, {
        status: 200,
        statusText: 'OK',
        headers
      });
    } else if (isGzXml && rawGzFallbackBuffer) {
      const gzHeaders = new Headers(response.headers);
      gzHeaders.set('Content-Type', 'application/gzip');
      gzHeaders.set('Cache-Control', 'public, max-age=0, s-maxage=60, must-revalidate');
      gzHeaders.set('CDN-Cache-Control', 'public, max-age=60, must-revalidate');
      gzHeaders.set('Cloudflare-CDN-Cache-Control', 'public, max-age=60, must-revalidate');
      gzHeaders.set('X-Robots-Tag', 'noindex, follow');
      gzHeaders.set('X-Content-Type-Options', 'nosniff');
      gzHeaders.set('Vary', 'Accept-Encoding');
      gzHeaders.set('Access-Control-Allow-Origin', '*');
      return new Response(rawGzFallbackBuffer, {
        status: 200,
        statusText: 'OK',
        headers: gzHeaders
      });
    }
  }

  // 3. Dynamic Edge Normalization for HTML Canonical, OpenGraph & JSON-LD Schema URLs
  if (contentType.includes('text/html') && response.ok) {
    let html = await response.text();
    const hostVariantRegex = new RegExp(
      `https?:\\/\\/(?:www\\.|admin\\.|masterworld\\.)+${escapedBareHost}`,
      'gi'
    );
    const normalizedPathPart = (pathPart) => {
      let candidate = String(pathPart || pathname || '/').trim().split('?')[0].split('#')[0];
      if (!candidate) return '/';
      if (!candidate.startsWith('/')) candidate = `/${candidate}`;
      candidate = candidate.replace(/\/{2,}/g, '/');
      if (candidate.length > 1 && candidate.endsWith('/')) {
        candidate = candidate.replace(/\/+$/, '') || '/';
      }
      return candidate;
    };
    html = html
      .replace(hostVariantRegex, canonicalOrigin)
      .replace(/https?:\/\/localhost(?::\d+)?/gi, canonicalOrigin)
      .replace(/https?:\/\/example\.com(?=[/"'<])/gi, canonicalOrigin)
      .replace(
        /(<link[^>]+rel=["']canonical["'][^>]+href=["'])(?:https?:\/\/[^/"']+)?(\/[^"']*)?(["'])/gi,
        (_, p1, pathPart, p3) => `${p1}${canonicalOrigin}${normalizedPathPart(pathPart)}${p3}`
      )
      .replace(
        /(<meta[^>]+property=["']og:url["'][^>]+content=["'])(?:https?:\/\/[^/"']+)?(\/[^"']*)?(["'])/gi,
        (_, p1, pathPart, p3) => `${p1}${canonicalOrigin}${normalizedPathPart(pathPart)}${p3}`
      )
      .replace(
        /(<meta[^>]+name=["']twitter:url["'][^>]+content=["'])(?:https?:\/\/[^/"']+)?(\/[^"']*)?(["'])/gi,
        (_, p1, pathPart, p3) => `${p1}${canonicalOrigin}${normalizedPathPart(pathPart)}${p3}`
      )
      .replace(
        /(<link[^>]+rel=["']alternate["'][^>]+type=["']application\/rss\+xml["'][^>]+href=["'])(?:https?:\/\/[^/"']+)?(\/[^"']*)?(["'])/gi,
        (_, p1, pathPart, p3) => `${p1}${canonicalOrigin}${pathPart || '/rss.xml'}${p3}`
      )
      .replace(
        /(<link[^>]+rel=["'](?:(?:shortcut\s+)?icon|apple-touch-icon)["'][^>]+href=["'])(?:https?:\/\/[^/"']+)?(\/(?:favicon[^"']*|android-chrome-[^"']*|apple-touch-icon[^"']*|logo\.png))(["'])/gi,
        (_, p1, iconPath, p3) => `${p1}${canonicalOrigin}${iconPath}${p3}`
      );

    // Normalize Cloudinary og:image / twitter:image URLs to ensure .jpg extension for WhatsApp / Facebook / Twitter
    html = html.replace(
      /(<meta[^>]+(?:property=["']og:image(?::secure_url)?["']|name=["']twitter:image["'])[^>]+content=["'])(https:\/\/res\.cloudinary\.com\/[^"']+)(["'])/gi,
      (_, prefix, cldUrl, suffix) => {
        let normalized = cldUrl;
        if (normalized.includes('/upload/')) {
          normalized = normalized.replace(EDGE_CLD_TRANSFORM_REGEX, '/upload/w_1200,h_630,c_pad,b_auto,f_jpg,q_auto:good/');
          if (/\.(webp|png|jpeg|gif|avif)$/i.test(normalized)) {
            normalized = normalized.replace(/\.(webp|png|jpeg|gif|avif)$/i, '.jpg');
          } else if (!normalized.toLowerCase().endsWith('.jpg')) {
            normalized = `${normalized}.jpg`;
          }
        }
        return `${prefix}${normalized}${suffix}`;
      }
    );

    // 3b. Unified Brand Logo & Google Favicon Healing for HTML responses (runs identically for browsers and crawlers - zero cloaking)
    const headerFallbackBadgeRegex = /<div class="w-9 h-9 sm:w-10 sm:h-10 bg-blue-500 rounded-xl flex items-center justify-center text-white font-semibold text-sm sm:text-base">[^<]*<\/div>/i;
    const blankDataIconRegex = /<link\b[^>]*rel=["']icon["'][^>]*href=["']data:,["'][^>]*\/?>/i;
    const needsBrandingHeal =
      !lowerPath.startsWith('/moreinfo') &&
      !lowerPath.startsWith('/admin') &&
      !lowerPath.startsWith('/login') &&
      !lowerPath.startsWith('/masterworld') &&
      (headerFallbackBadgeRegex.test(html) || blankDataIconRegex.test(html) || /"logo_url"\s*:\s*""/.test(html));

    if (needsBrandingHeal) {
      const edgeSettings = await getEdgePublicSettings(context.env || {});
      const envObj = context.env || {};
      const edgeLogo = String(
        edgeSettings?.logo_url ||
          edgeSettings?.favicon_url ||
          envObj.VITE_SITE_LOGO_URL ||
          envObj.VITE_SITE_FAVICON_URL ||
          ''
      ).trim();
      const edgeFavicon = String(
        edgeSettings?.favicon_url ||
          edgeSettings?.logo_url ||
          envObj.VITE_SITE_FAVICON_URL ||
          envObj.VITE_SITE_LOGO_URL ||
          edgeLogo
      ).trim();
      const edgeTitle = String(edgeSettings?.site_title || envObj.VITE_SITE_NAME || '').trim();

      if (edgeLogo.startsWith('http://') || edgeLogo.startsWith('https://')) {
        const headerImgSrc = getEdgeHeaderLogoUrl(edgeLogo, 240);
        const footerImgSrc = getEdgeHeaderLogoUrl(edgeLogo, 160);
        const safeAlt = escapeEdgeHtml(edgeTitle || 'Official');
        const healedIconTags = [
          `<link data-rh="true" rel="icon" type="image/x-icon" href="${canonicalOrigin}/favicon.ico" sizes="any">`,
          `<link data-rh="true" rel="icon" type="image/png" sizes="48x48" href="${canonicalOrigin}/favicon-48x48.png">`,
          `<link data-rh="true" rel="icon" type="image/png" sizes="96x96" href="${canonicalOrigin}/favicon-96x96.png">`,
          `<link data-rh="true" rel="icon" type="image/png" sizes="144x144" href="${canonicalOrigin}/favicon-144x144.png">`,
          `<link data-rh="true" rel="icon" type="image/png" sizes="192x192" href="${canonicalOrigin}/android-chrome-192x192.png">`,
          `<link data-rh="true" rel="apple-touch-icon" sizes="180x180" href="${canonicalOrigin}/apple-touch-icon.png">`
        ].join('\n    ');

        if (blankDataIconRegex.test(html)) {
          html = html.replace(blankDataIconRegex, healedIconTags);
        }

        html = html.replace(
          headerFallbackBadgeRegex,
          `<img src="${escapeEdgeHtml(headerImgSrc)}" width="40" height="40" loading="eager" fetchpriority="high" decoding="async" class="w-9 h-9 sm:w-10 sm:h-10 object-contain drop-shadow-sm" alt="${safeAlt} Logo"/>`
        );

        html = html.replace(
          /(<footer\b[\s\S]*?<a href="\/" class="(?:text-base sm:text-lg font-bold|text-lg sm:text-xl font-black)[^>]*>\s*)(<span>)/i,
          `$1<img src="${escapeEdgeHtml(footerImgSrc)}" width="28" height="28" loading="lazy" decoding="async" alt="${safeAlt} Logo" class="w-6 h-6 sm:w-7 sm:h-7 object-contain shrink-0" />$2`
        );

        html = html.replace(
          /window\.__INITIAL_DATA__\s*=\s*(\{[\s\S]*?\});\s*(?=<\/script>)/i,
          (fullMatch, jsonStr) => {
            try {
              const parsed = JSON.parse(jsonStr);
              if (parsed && typeof parsed === 'object') {
                parsed.settings = parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {};
                if (!String(parsed.settings.logo_url || '').trim()) {
                  parsed.settings.logo_url = edgeLogo;
                }
                if (!String(parsed.settings.favicon_url || '').trim()) {
                  parsed.settings.favicon_url = edgeFavicon || edgeLogo;
                }
                if (edgeTitle && !String(parsed.settings.site_title || '').trim()) {
                  parsed.settings.site_title = edgeTitle;
                }
                return `window.__INITIAL_DATA__ = ${JSON.stringify(parsed).replace(/</g, '\\u003c')};`;
              }
            } catch (_) {}
            return fullMatch;
          }
        );
      }
    }

    // Optimize payload for pure Social Preview Scrapers (keep #server-critical-css intact; Applebot retains full CSS)
    const ua = (context.request.headers.get('user-agent') || '').toLowerCase();
    const isSocialScraper = /whatsapp|facebookexternalhit|facebot|twitterbot|telegrambot|linkedinbot|slackbot|discordbot|pinterest|skypeuripreview/i.test(ua);
    if (isSocialScraper) {
      // Remove heavy inlined CSS so social previewers read OpenGraph tags within the first 10 KB while retaining #server-critical-css
      html = html.replace(/<style\s+id=["']vite-inline-css["']>[\s\S]*?<\/style>/gi, '');
    }

    const headers = new Headers(response.headers);
    headers.delete('content-length');
    headers.delete('content-encoding');
    headers.delete('etag');

    const isSearchQueryUrl =
      (lowerPath === '/' || lowerPath === '') &&
      (url.searchParams.has('q') || url.searchParams.has('s'));
    const isPagesDevHost = rawHost.endsWith('.pages.dev');
    if (isPagesDevHost) {
      // Never allow Google or Bing to index Cloudflare Pages *.pages.dev preview subdomains (prevents duplicate-content cannibalization)
      headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
    } else if (isSearchQueryUrl) {
      headers.set('X-Robots-Tag', 'noindex, follow');
    }

    const isNoStorePath =
      lowerPath.startsWith('/moreinfo') ||
      lowerPath.startsWith('/admin') ||
      lowerPath.startsWith('/login') ||
      lowerPath.startsWith('/masterworld') ||
      lowerPath === '/safety' ||
      lowerPath === '/safety-status';
    if (!isNoStorePath) {
      headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
      headers.set('CDN-Cache-Control', 'public, max-age=60, must-revalidate');
      headers.set('Cloudflare-CDN-Cache-Control', 'public, max-age=60, must-revalidate');
      headers.set('Vary', 'Accept-Encoding');
      if (!isPagesDevHost && !isSearchQueryUrl) {
        const edgeCanonicalUrl = `${canonicalOrigin}${normalizedPathPart(pathname)}`;
        headers.set('Link', `<${edgeCanonicalUrl}>; rel="canonical"`);
      }
    }

    return new Response(html, {
      status: response.status,
      statusText: response.statusText,
      headers
    });
  }

  // 4. Smart Edge 404 Recovery (prevents false 404 on valid clean URLs during page refresh while keeping real 404 for bogus URLs)
  if (response.status === 404) {
    const isStaticAssetOrDotfile =
      /\.(js|mjs|css|map|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|eot|wasm|xml|gz|br|json|txt|webmanifest|pdf|apk|zip)$/i.test(lowerPath) ||
      lowerPath.startsWith('/assets/') ||
      lowerPath.startsWith('/cdn-cgi/') ||
      lowerPath.startsWith('/.');

    if (isSafeRedirectMethod && !isStaticAssetOrDotfile) {
      const envObj = context.env || {};
      const assetsBinding = envObj.ASSETS;

      // 4a. Case-folding recovery if a lowercase static asset exists in ASSETS
      if (lowerPath !== pathname && assetsBinding && typeof assetsBinding.fetch === 'function') {
        try {
          const lowerProbeUrl = new URL(lowerPath, url.origin);
          const lowerAssetRes = await assetsBinding.fetch(new Request(lowerProbeUrl.toString(), context.request)).catch(() => null);
          if (lowerAssetRes && lowerAssetRes.ok) {
            return new Response(null, {
              status: 301,
              headers: {
                Location: `${canonicalOrigin}${lowerPath}${url.search}`,
                'Cache-Control': 'public, max-age=31536000',
                'Access-Control-Allow-Origin': '*'
              }
            });
          }
        } catch (_) {}
      }

      const initialCatalog = await getEdgePublicCatalog(envObj);
      let settings = initialCatalog.settings || {};
      const isPagesDevHost = rawHost.endsWith('.pages.dev');

      const makePermanentRedirect = (targetPath) =>
        new Response(null, {
          status: 301,
          headers: {
            Location: `${canonicalOrigin}${targetPath}${url.search}`,
            'Cache-Control': 'public, max-age=3600',
            'Access-Control-Allow-Origin': '*'
          }
        });

      const slimAppForInitialData = (a) => {
        if (!a || typeof a !== 'object') return a;
        const copy = sanitizeEdgePublicApp(a);
        delete copy.description_html;
        delete copy.features_html;
        delete copy.changelog_html;
        copy._isTrimmed = true;
        return copy;
      };

      const fetchSpaTemplate = async () => {
        if (!assetsBinding || typeof assetsBinding.fetch !== 'function') return null;
        for (const tplPath of ['/template.html', '/index.spa.html', '/index.html']) {
          try {
            const tplUrl = new URL(tplPath, url.origin);
            const tplRes = await assetsBinding.fetch(new Request(tplUrl.toString(), { method: 'GET' })).catch(() => null);
            if (tplRes && tplRes.ok) {
              const ct = (tplRes.headers.get('content-type') || '').toLowerCase();
              if (!ct || ct.includes('text/html')) {
                return await tplRes.text();
              }
            }
          } catch (_) {}
        }
        return null;
      };

      const serveRecoveredSpa = async ({ title, description, canonicalPath, ogImage, initialData, noindex = false }) => {
        const templateHtml = await fetchSpaTemplate();
        if (!templateHtml) return null;

        const cleanTitle = escapeEdgeHtml(String(title || settings.site_title || 'Application Directory').trim());
        const cleanDesc = escapeEdgeHtml(String(description || settings.seo_description || '').replace(/<[^>]*>?/gm, ' ').replace(/\s+/g, ' ').trim().slice(0, 160));
        const canonicalUrl = `${canonicalOrigin}${canonicalPath}`;

        let finalOgImage = String(ogImage || settings.logo_url || '').trim();
        if (finalOgImage.includes('res.cloudinary.com') && finalOgImage.includes('/upload/')) {
          finalOgImage = finalOgImage.replace(EDGE_CLD_TRANSFORM_REGEX, '/upload/w_1200,h_630,c_pad,b_auto,f_jpg,q_auto:good/');
          if (/\.(webp|png|jpeg|gif|avif)$/i.test(finalOgImage)) {
            finalOgImage = finalOgImage.replace(/\.(webp|png|jpeg|gif|avif)$/i, '.jpg');
          } else if (!finalOgImage.toLowerCase().endsWith('.jpg')) {
            finalOgImage = `${finalOgImage}.jpg`;
          }
        }

        let html = templateHtml
          .replace(/<title[\s\S]*?<\/title>/gi, '')
          .replace(/<meta\s+[^>]*name=["'](?:description|robots)["'][^>]*\/?>/gi, '')
          .replace(/<meta\s+[^>]*property=["']og:(?:title|description|url|image|type)["'][^>]*\/?>/gi, '')
          .replace(/<meta\s+[^>]*name=["']twitter:(?:card|title|description|url|image)["'][^>]*\/?>/gi, '')
          .replace(/<link\s+[^>]*rel=["']canonical["'][^>]*\/?>/gi, '');

        const injectedHeadTags = [
          `<title>${cleanTitle}</title>`,
          cleanDesc ? `<meta name="description" content="${cleanDesc}">` : '',
          noindex || isPagesDevHost
            ? '<meta name="robots" content="noindex, nofollow, noarchive">'
            : '<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">',
          !noindex ? `<link rel="canonical" href="${escapeEdgeHtml(canonicalUrl)}">` : '',
          '<meta property="og:type" content="website">',
          `<meta property="og:title" content="${cleanTitle}">`,
          cleanDesc ? `<meta property="og:description" content="${cleanDesc}">` : '',
          `<meta property="og:url" content="${escapeEdgeHtml(canonicalUrl)}">`,
          finalOgImage ? `<meta property="og:image" content="${escapeEdgeHtml(finalOgImage)}">` : '',
          `<meta name="twitter:card" content="${finalOgImage ? 'summary_large_image' : 'summary'}">`,
          `<meta name="twitter:title" content="${cleanTitle}">`,
          cleanDesc ? `<meta name="twitter:description" content="${cleanDesc}">` : '',
          finalOgImage ? `<meta name="twitter:image" content="${escapeEdgeHtml(finalOgImage)}">` : '',
        ].filter(Boolean).join('\n    ');

        html = html.includes('</head>')
          ? html.replace('</head>', `    ${injectedHeadTags}\n  </head>`)
          : `${injectedHeadTags}\n${html}`;

        const hydratedInitialData =
          initialData && typeof initialData === 'object'
            ? { ...initialData, _ssrPath: initialData._ssrPath || canonicalPath }
            : { _ssrPath: canonicalPath };
        const serializedSsrPath = JSON.stringify(canonicalPath).replace(/</g, '\\u003c');
        const initScript = `<script>window.__SSR_PATH__ = ${serializedSsrPath}; window.__INITIAL_DATA__ = ${JSON.stringify(hydratedInitialData).replace(/</g, '\\u003c')};</script>`;
        if (html.includes('<!--INITIAL_DATA_SCRIPT-->')) {
          html = html.replace('<!--INITIAL_DATA_SCRIPT-->', initScript);
        } else if (/window\.__INITIAL_DATA__\s*=\s*\{[\s\S]*?\};/i.test(html)) {
          html = html.replace(/window\.__INITIAL_DATA__\s*=\s*\{[\s\S]*?\};/i, initScript.replace(/^<script>|<\/script>$/g, ''));
        } else if (html.includes('</head>')) {
          html = html.replace('</head>', `    ${initScript}\n  </head>`);
        }

        const edgeLogo = String(settings?.logo_url || settings?.favicon_url || envObj.VITE_SITE_LOGO_URL || '').trim();
        if (edgeLogo.startsWith('http://') || edgeLogo.startsWith('https://')) {
          const blankDataIconRegex = /<link\b[^>]*rel=["']icon["'][^>]*href=["']data:,["'][^>]*\/?>/i;
          if (blankDataIconRegex.test(html)) {
            html = html.replace(
              blankDataIconRegex,
              `<link data-rh="true" rel="icon" type="image/x-icon" href="${canonicalOrigin}/favicon.ico" sizes="any">`
            );
          }
        }

        const headers = new Headers();
        headers.set('Content-Type', 'text/html; charset=utf-8');
        headers.set('Vary', 'Accept-Encoding');
        headers.set('X-Content-Type-Options', 'nosniff');
        if (noindex) {
          headers.set('Cache-Control', 'no-store, no-cache, must-revalidate, private, max-age=0');
          headers.set('CDN-Cache-Control', 'no-store, private');
          headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
        } else {
          headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
          headers.set('CDN-Cache-Control', 'public, max-age=60, must-revalidate');
          headers.set('Cloudflare-CDN-Cache-Control', 'public, max-age=60, must-revalidate');
          if (isPagesDevHost) {
            headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
          } else {
            headers.set('Link', `<${canonicalUrl}>; rel="canonical"`);
          }
        }

        return new Response(rawMethod === 'HEAD' ? null : html, {
          status: 200,
          statusText: 'OK',
          headers
        });
      };

      const KNOWN_STATIC_ROUTES = new Set([
        '/', '/new-apps', '/categories', '/news', '/videos', '/developers',
        '/about', '/contact', '/privacy', '/terms', '/disclaimer',
        '/notice', '/ethics', '/responsibility', '/report-removal', '/faq',
        '/safety', '/safety-status'
      ]);

      // 4b. Route-specific 404 resolution & recovery (with single cache-bypass retry on miss)
      const resolveRecoveryForCatalog = async (catalog) => {
        settings = catalog.settings || {};
        if (lowerPath.startsWith('/app/')) {
          const reqSeg = pathname.slice('/app/'.length).replace(/^\/+|\/+$/g, '');
          let decodedSeg = reqSeg;
          try { decodedSeg = decodeURIComponent(reqSeg); } catch (_) {}
          const matchedApp = resolveEdgeAppSlug(decodedSeg, catalog.apps);
          if (matchedApp) {
            const canonicalSlug = normalizeEdgeSlugSegment(matchedApp.slug || matchedApp.id);
            if (canonicalSlug && canonicalSlug !== reqSeg) {
              return makePermanentRedirect(`/app/${canonicalSlug}`);
            }
            if (canonicalSlug) {
              const safeApp = sanitizeEdgePublicApp(matchedApp);
              const similarList = catalog.apps
                .filter((a) => String(a.id || a.slug) !== String(safeApp.id || safeApp.slug))
                .slice(0, 16)
                .map(slimAppForInitialData);
              const recovered = await serveRecoveredSpa({
                title: safeApp.seo_title || safeApp.meta_title || safeApp.name || 'Application',
                description: safeApp.seo_description || safeApp.meta_description || safeApp.description_html || '',
                canonicalPath: `/app/${canonicalSlug}`,
                ogImage: safeApp.og_image_url || safeApp.icon_url || '',
                initialData: { apps: [safeApp, ...similarList], settings, news: [], videos: [] },
              });
              if (recovered) return recovered;
            }
          }
        } else if (lowerPath.startsWith('/news/')) {
          const reqSeg = pathname.slice('/news/'.length).replace(/^\/+|\/+$/g, '');
          const matchedNews = resolveEdgeGenericSlug(reqSeg, catalog.news);
          if (matchedNews) {
            const canonicalSlug = normalizeEdgeSlugSegment(matchedNews.slug || matchedNews.id);
            if (canonicalSlug && canonicalSlug !== reqSeg) {
              return makePermanentRedirect(`/news/${canonicalSlug}`);
            }
            if (canonicalSlug) {
              const recovered = await serveRecoveredSpa({
                title: matchedNews.seo_title || matchedNews.meta_title || matchedNews.title || 'News',
                description: matchedNews.seo_description || matchedNews.meta_description || matchedNews.description || matchedNews.content || '',
                canonicalPath: `/news/${canonicalSlug}`,
                ogImage: matchedNews.og_image_url || matchedNews.image_url || matchedNews.logo_url || '',
                initialData: { apps: catalog.apps.slice(0, 16).map(slimAppForInitialData), settings, news: [matchedNews], videos: [] },
              });
              if (recovered) return recovered;
            }
          }
        } else if (lowerPath.startsWith('/videos/')) {
          const reqSeg = pathname.slice('/videos/'.length).replace(/^\/+|\/+$/g, '');
          const matchedVideo = resolveEdgeGenericSlug(reqSeg, catalog.videos);
          if (matchedVideo) {
            const canonicalSlug = normalizeEdgeSlugSegment(matchedVideo.slug || matchedVideo.id);
            if (canonicalSlug && canonicalSlug !== reqSeg) {
              return makePermanentRedirect(`/videos/${canonicalSlug}`);
            }
            if (canonicalSlug) {
              const recovered = await serveRecoveredSpa({
                title: matchedVideo.seo_title || matchedVideo.meta_title || matchedVideo.title || 'Video',
                description: matchedVideo.seo_description || matchedVideo.meta_description || matchedVideo.description || '',
                canonicalPath: `/videos/${canonicalSlug}`,
                ogImage: matchedVideo.thumbnail_url || '',
                initialData: { apps: catalog.apps.slice(0, 16).map(slimAppForInitialData), settings, news: [], videos: [matchedVideo] },
              });
              if (recovered) return recovered;
            }
          }
        } else if (lowerPath.startsWith('/category/')) {
          const reqSeg = pathname.slice('/category/'.length).replace(/^\/+|\/+$/g, '');
          const cleanCatSlug = sanitizeEdgeCategorySlug(reqSeg);
          if (cleanCatSlug) {
            if (cleanCatSlug !== reqSeg) {
              return makePermanentRedirect(`/category/${cleanCatSlug}`);
            }
            const catMap = new Map();
            const registerCat = (rawName) => {
              const label = String(rawName || '').trim();
              if (!label) return;
              const slugKey = sanitizeEdgeCategorySlug(label);
              if (slugKey && !catMap.has(slugKey)) catMap.set(slugKey, label);
            };
            for (const c of (settings?.categories || [])) registerCat(c);
            for (const a of catalog.apps) {
              for (const part of String(a?.category || '').split(',')) registerCat(part);
            }
            for (const std of ['All Apps', 'Games', 'Apps', 'Utilities', 'Entertainment', 'Arcade', 'Board', 'Casual']) {
              registerCat(std);
            }
            if (catMap.has(cleanCatSlug)) {
              const catLabel = catMap.get(cleanCatSlug);
              const recovered = await serveRecoveredSpa({
                title: `${catLabel} Apps`,
                description: settings.seo_description || `Browse ${catLabel} applications.`,
                canonicalPath: `/category/${cleanCatSlug}`,
                initialData: { apps: catalog.apps.map(slimAppForInitialData), settings, news: [], videos: [] },
              });
              if (recovered) return recovered;
            }
          }
        } else if (KNOWN_STATIC_ROUTES.has(lowerPath)) {
          if (pathname !== lowerPath) {
            return makePermanentRedirect(lowerPath);
          }
          const isNoindexStatic = lowerPath === '/safety' || lowerPath === '/safety-status';
          const recovered = await serveRecoveredSpa({
            title: settings.site_title || 'Application Directory',
            description: settings.seo_description || '',
            canonicalPath: lowerPath,
            noindex: isNoindexStatic,
            initialData: {
              apps: catalog.apps.map(slimAppForInitialData),
              settings,
              news: lowerPath === '/news' ? catalog.news : [],
              videos: lowerPath === '/videos' ? catalog.videos : [],
            },
          });
          if (recovered) return recovered;
        } else {
          // Root single-segment fallback (e.g. /boss-rummy -> 301 /app/boss-rummy)
          const trimmedRoot = pathname.replace(/^\/+|\/+$/g, '');
          if (trimmedRoot && !trimmedRoot.includes('/')) {
            const matchedApp = resolveEdgeAppSlug(trimmedRoot, catalog.apps);
            if (matchedApp) {
              const canonicalSlug = normalizeEdgeSlugSegment(matchedApp.slug || matchedApp.id);
              if (canonicalSlug) return makePermanentRedirect(`/app/${canonicalSlug}`);
            }
            const matchedNews = resolveEdgeGenericSlug(trimmedRoot, catalog.news);
            if (matchedNews) {
              const canonicalSlug = normalizeEdgeSlugSegment(matchedNews.slug || matchedNews.id);
              if (canonicalSlug) return makePermanentRedirect(`/news/${canonicalSlug}`);
            }
            const matchedVideo = resolveEdgeGenericSlug(trimmedRoot, catalog.videos);
            if (matchedVideo) {
              const canonicalSlug = normalizeEdgeSlugSegment(matchedVideo.slug || matchedVideo.id);
              if (canonicalSlug) return makePermanentRedirect(`/videos/${canonicalSlug}`);
            }
            const rootCatSlug = sanitizeEdgeCategorySlug(trimmedRoot);
            if (rootCatSlug) {
              const knownCats = new Set(['all-apps', 'games', 'apps', 'entertainment', 'arcade', 'board', 'casual']);
              for (const c of (settings?.categories || [])) knownCats.add(sanitizeEdgeCategorySlug(String(c)));
              for (const a of catalog.apps) {
                for (const part of String(a?.category || '').split(',')) knownCats.add(sanitizeEdgeCategorySlug(part));
              }
              if (knownCats.has(rootCatSlug)) {
                return makePermanentRedirect(`/category/${rootCatSlug}`);
              }
            }
          }
        }
        return null;
      };

      const recoveredFirstPass = await resolveRecoveryForCatalog(initialCatalog);
      if (recoveredFirstPass) return recoveredFirstPass;

      const freshCatalog = await getEdgePublicCatalog(envObj, true);
      if (freshCatalog && freshCatalog !== initialCatalog) {
        const recoveredRetry = await resolveRecoveryForCatalog(freshCatalog);
        if (recoveredRetry) return recoveredRetry;
      }
    }

    if (contentType.includes('text/html')) {
      const notFoundHeaders = new Headers(response.headers);
      notFoundHeaders.set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      notFoundHeaders.set('CDN-Cache-Control', 'no-store');
      notFoundHeaders.set('Cloudflare-CDN-Cache-Control', 'no-store');
      notFoundHeaders.set('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
      return new Response(response.body, {
        status: 404,
        statusText: 'Not Found',
        headers: notFoundHeaders
      });
    }
  }

  return response;
}
