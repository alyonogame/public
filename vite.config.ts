import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {defineConfig, loadEnv} from 'vite';
import { normalizeOrigin } from './src/lib/urlNormalizer';

function adminAuthDevPlugin(env: Record<string, string>) {
  const devAdminSecret = crypto.randomBytes(32).toString('hex');

  const signDevAdminToken = (email: string): string => {
    const payload = Buffer.from(
      JSON.stringify({ email, iat: Date.now(), exp: Date.now() + 55 * 60 * 1000 })
    ).toString('base64url');
    const sig = crypto.createHmac('sha256', devAdminSecret).update(payload).digest('base64url');
    return `adm_dev_v1.${payload}.${sig}`;
  };

  const isValidDevAdminRequest = (req: any): boolean => {
    const authHeader = String(req.headers?.['authorization'] || '');
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token.startsWith('adm_dev_v1.')) return false;
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const [, payload, providedSig] = parts;
    const expectedSig = crypto.createHmac('sha256', devAdminSecret).update(payload).digest('base64url');
    const a = Buffer.from(providedSig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
    try {
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
      return Boolean(parsed && typeof parsed.exp === 'number' && parsed.exp > Date.now());
    } catch {
      return false;
    }
  };

  const isDevPublicReady = (item: any): boolean => {
    if (!item || typeof item !== 'object') return false;
    if (item.sync_to_public === false || item.sync_to_public === 'false') return false;
    if (item.is_published === false || item.is_published === 'false') return false;
    if (item.is_draft === true || item.is_hidden === true || item.hidden === true) return false;
    const status = String(item.status || '').trim().toLowerCase();
    if (status && ['draft', 'unpublished', 'hidden', 'private', 'archived', 'pending', 'deleted'].includes(status)) {
      return false;
    }
    return true;
  };

  const isSafeDevExternalUrl = (rawUrl: string): boolean => {
    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
      if (parsed.username || parsed.password) return false;
      const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
      if (
        !host ||
        host === 'localhost' ||
        host === '0.0.0.0' ||
        host === '::' ||
        host === '::1' ||
        host.endsWith('.localhost') ||
        host.endsWith('.local') ||
        host.endsWith('.internal')
      ) {
        return false;
      }
      const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
      if (ipv4) {
        const a = Number(ipv4[1]);
        const b = Number(ipv4[2]);
        if (a === 127 || a === 10 || a === 0 || a >= 224) return false;
        if (a === 169 && b === 254) return false;
        if (a === 192 && b === 168) return false;
        if (a === 172 && b >= 16 && b <= 31) return false;
        if (a === 100 && b >= 64 && b <= 127) return false;
      }
      if (host.includes(':') && (/^f[cd][0-9a-f]{2}:/i.test(host) || /^fe[89ab][0-9a-f]:/i.test(host) || host.startsWith('::ffff:'))) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  };

  const rejectUnauthorized = (res: any) => {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ authorized: false, valid: false, status: 'ERROR', error: 'UNAUTHORIZED' }));
  };

  return {
    name: 'admin-auth-dev-api',
    configureServer(server: any) {
      server.middlewares.use((req: any, res: any, next: any) => {
        if (req.method === 'POST' && req.url === '/api/v1/admin/login') {
          let body = '';
          req.on('data', (chunk: any) => { body += chunk; });
          req.on('end', () => {
            try {
              const { email, password } = JSON.parse(body || '{}');
              const cfgEmail = (env.ADMIN_EMAIL || env.VITE_ADMIN_EMAIL || process.env.ADMIN_EMAIL || process.env.VITE_ADMIN_EMAIL || '').toLowerCase().trim();
              const cfgPass = (env.ADMIN_PASSWORD || env.VITE_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD || process.env.VITE_ADMIN_PASSWORD || '').trim();
              const inputEmail = String(email || '').toLowerCase().trim();
              const inputPass = String(password || '').trim();

              if (cfgEmail && inputEmail === cfgEmail && cfgPass && inputPass === cfgPass) {
                const token = signDevAdminToken(inputEmail);
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({
                  ok: true,
                  success: true,
                  token,
                  session: {
                    idToken: token,
                    refreshToken: 'DEV_SESSION',
                    email: inputEmail,
                    expiresAt: Date.now() + 55 * 60 * 1000
                  }
                }));
                return;
              }
              res.writeHead(401, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ ok: false, error: 'INVALID_CREDENTIALS' }));
              return;
            } catch (e) {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ ok: false, error: 'BAD_REQUEST' }));
              return;
            }
          });
          return;
        }

        if (req.url === '/api/v1/admin/verify' || req.url === '/api/v1/admin/verify-session') {
          if (isValidDevAdminRequest(req)) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ authorized: true, valid: true, authenticated: true, role: 'admin' }));
          } else {
            rejectUnauthorized(res);
          }
          return;
        }

        if (req.url && req.url.startsWith('/api/v1/admin/community/app-counts')) {
          if (!isValidDevAdminRequest(req)) {
            rejectUnauthorized(res);
            return;
          }
          const isForce = req.url.includes('force=true');
          const fetchFirestore = async () => {
            const apiKey =
              env.VITE_COMMUNITY_FIREBASE_API_KEY ||
              process.env.VITE_COMMUNITY_FIREBASE_API_KEY ||
              env.VITE_FIREBASE_API_KEY ||
              process.env.VITE_FIREBASE_API_KEY ||
              '';
            const projectId =
              env.VITE_COMMUNITY_FIREBASE_PROJECT_ID ||
              process.env.VITE_COMMUNITY_FIREBASE_PROJECT_ID ||
              env.VITE_FIREBASE_PROJECT_ID ||
              process.env.VITE_FIREBASE_PROJECT_ID ||
              '';
            if (!apiKey || !projectId) {
              return null;
            }
            const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/community_store/catalog_stats?key=${apiKey}`;
            const fRes = await fetch(url);
            if (fRes.ok) {
              const j: any = await fRes.json();
              if (j && j.fields) {
                const parseField = (f: any): any => {
                  if (!f) return null;
                  if ('stringValue' in f) return f.stringValue;
                  if ('integerValue' in f) return parseInt(f.integerValue, 10);
                  if ('doubleValue' in f) return parseFloat(f.doubleValue);
                  if ('booleanValue' in f) return f.booleanValue;
                  if ('mapValue' in f) {
                    const resMap: any = {};
                    for (const [k, v] of Object.entries(f.mapValue?.fields || {})) {
                      resMap[k] = parseField(v);
                    }
                    return resMap;
                  }
                  return null;
                };
                const parsed: any = {};
                for (const [k, v] of Object.entries(j.fields)) {
                  parsed[k] = parseField(v);
                }
                return {
                  globalStats: {
                    total: parsed.totalReviews || 0,
                    published: parsed.publishedReviews || 0,
                    pending: parsed.pendingReviews || 0,
                    rejected: parsed.rejectedReviews || 0,
                    flagged: parsed.flaggedReviews || 0,
                    averageRating: parsed.averageRating || 0
                  },
                  appCounts: parsed.appCounts || {}
                };
              }
            }
            throw new Error('Fallback');
          };

          if (isForce) {
            fetchFirestore().then(data => {
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify(data));
            }).catch(() => {
              const statsPath = path.resolve(__dirname, 'src/lib/communityCatalogStats.json');
              const data = fs.existsSync(statsPath) ? JSON.parse(fs.readFileSync(statsPath, 'utf8')) : {};
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ globalStats: data, appCounts: data.appCounts || {} }));
            });
            return;
          }

          try {
            const statsPath = path.resolve(__dirname, 'src/lib/communityCatalogStats.json');
            const data = fs.existsSync(statsPath) ? JSON.parse(fs.readFileSync(statsPath, 'utf8')) : {};
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ globalStats: data, appCounts: data.appCounts || {} }));
            return;
          } catch(e) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ globalStats: {}, appCounts: {} }));
            return;
          }
        }

        if (req.url && req.url.startsWith('/api/v1/public/community/stats')) {
          try {
            const parts = req.url.split('?')[0].split('/');
            const appId = decodeURIComponent(parts[parts.length - 1] || '').toLowerCase().trim();
            const statsPath = path.resolve(__dirname, 'src/lib/communityCatalogStats.json');
            const data = fs.existsSync(statsPath) ? JSON.parse(fs.readFileSync(statsPath, 'utf8')) : {};
            const appCounts = data.appCounts || {};
            const stat = appCounts[appId] || Object.entries(appCounts).find(([k]) => k.toLowerCase() === appId)?.[1];

            if (stat) {
              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({
                success: true,
                stats: {
                  totalReviews: Number((stat as any).total ?? (stat as any).published ?? 0),
                  averageRating: Number((stat as any).avgRating ?? 4.5),
                  starCounts: (stat as any).starCounts || { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
                }
              }));
              return;
            }

            // Fallback: check static reviews
            const revsPath = path.resolve(__dirname, 'src/lib/communityStaticReviews.json');
            const revsData = fs.existsSync(revsPath) ? JSON.parse(fs.readFileSync(revsPath, 'utf8')) : {};
            const revs = revsData[appId] || [];
            const count = Array.isArray(revs) ? revs.length : 0;
            let sum = 0;
            if (Array.isArray(revs)) {
              revs.forEach((r: any) => { sum += Number(r.rating) || 5; });
            }
            const avg = count > 0 ? Math.round((sum / count) * 10) / 10 : 4.5;

            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              success: true,
              stats: {
                totalReviews: count,
                averageRating: avg,
                starCounts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
              }
            }));
            return;
          } catch (_) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: true, stats: { totalReviews: 0, averageRating: 4.5 } }));
            return;
          }
        }

        if (req.url && req.url.startsWith('/api/v1/public/')) {
          const staticPath = path.resolve(__dirname, 'src/lib/staticData.json');
          const staticData = fs.existsSync(staticPath) ? JSON.parse(fs.readFileSync(staticPath, 'utf8')) : {};

          if (req.url.startsWith('/api/v1/public/news/')) {
            const slug = decodeURIComponent(req.url.replace('/api/v1/public/news/', '').split('?')[0] || '').toLowerCase().trim();
            const newsList = (staticData.news || []).filter(isDevPublicReady);
            const found = newsList.find((n: any) => {
              const s = String(n.slug || n.id || '').toLowerCase().trim();
              return s === slug || String(n.id || '').toLowerCase().trim() === slug;
            });
            res.writeHead(found ? 200 : 404, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(found ? { status: 'OK', news: found } : { status: 'NOT_FOUND', error: 'News not found' }));
            return;
          }

          if (req.url === '/api/v1/public/news' || req.url.startsWith('/api/v1/public/news?')) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ status: 'OK', news: (staticData.news || []).filter(isDevPublicReady) }));
            return;
          }

          const REDACTED_DEV_LINK_KEYS = [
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
            'download_link',
          ];
          const sanitizeDevApp = (a: any) => {
            if (!a || typeof a !== 'object') return a;
            const hasSecure = Boolean(
              a.has_secure_link ||
              a.link_configured ||
              a.more_information_url ||
              a.download_url ||
              a.encrypted_link ||
              a.encrypted_download_url ||
              a.link ||
              a.raw_link ||
              a.direct_url ||
              a.apk_url ||
              a.mirror_url ||
              a.secure_link ||
              a.download_link ||
              (a.url && !String(a.url).includes('com.example'))
            );
            const copy = { ...a, has_secure_link: hasSecure, link_configured: hasSecure };
            for (const k of REDACTED_DEV_LINK_KEYS) delete copy[k];
            return copy;
          };
          const sanitizeDevSettings = (rawSettings: any, turnstileKey: string) => {
            const copy = { ...(rawSettings || {}) };
            delete copy.turnstile_secret_key;
            delete copy.admin_password;
            delete copy.admin_totp_secret;
            delete copy.cloudinary_api_secret;
            delete copy.cloudinary_api_key;
            delete copy.gemini_api_key;
            delete copy._rest_admin_bypass;
            if (turnstileKey && /^0x4[A-Za-z0-9_-]{17,24}$/.test(turnstileKey)) {
              copy.turnstile_site_key = turnstileKey;
            } else {
              delete copy.turnstile_site_key;
            }
            return copy;
          };

          if (req.url.startsWith('/api/v1/public/app/')) {
            const slug = decodeURIComponent(req.url.replace('/api/v1/public/app/', '').split('?')[0] || '').toLowerCase().trim();
            const appsList = (staticData.apps || []).filter(isDevPublicReady);
            const found = appsList.find((a: any) => {
              const s = String(a.slug || a.id || '').toLowerCase().trim();
              return s === slug || String(a.id || '').toLowerCase().trim() === slug;
            });
            res.writeHead(found ? 200 : 404, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(found ? { status: 'OK', app: sanitizeDevApp(found) } : { status: 'NOT_FOUND', error: 'App not found' }));
            return;
          }

          const envTurnstileSiteKey = (
            env.VITE_TURNSTILE_SITE_KEY ||
            env.TURNSTILE_SITE_KEY ||
            env.CF_TURNSTILE_SITE_KEY ||
            env.CLOUDFLARE_TURNSTILE_SITE_KEY ||
            process.env.VITE_TURNSTILE_SITE_KEY ||
            process.env.TURNSTILE_SITE_KEY ||
            process.env.CF_TURNSTILE_SITE_KEY ||
            process.env.CLOUDFLARE_TURNSTILE_SITE_KEY ||
            ''
          ).trim().replace(/^["'`]+|["'`]+$/g, '').trim();

          if (req.url === '/api/v1/public/settings' || req.url.startsWith('/api/v1/public/settings?')) {
            const mergedSettings = sanitizeDevSettings(staticData.settings, envTurnstileSiteKey);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ status: 'OK', settings: mergedSettings }));
            return;
          }

          if (req.url === '/api/v1/public/videos' || req.url.startsWith('/api/v1/public/videos?')) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ status: 'OK', videos: (staticData.videos || []).filter(isDevPublicReady) }));
            return;
          }

          if (req.url === '/api/v1/public/developers' || req.url.startsWith('/api/v1/public/developers?')) {
            const developers = staticData.settings?.developers || staticData.developers || [];
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ status: 'OK', developers }));
            return;
          }

          if (req.url === '/api/v1/public/faqs' || req.url.startsWith('/api/v1/public/faqs?')) {
            const faqs = staticData.settings?.website_faqs || [];
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ status: 'OK', faqs }));
            return;
          }

          if (req.url === '/api/v1/public/backup-data' || req.url.startsWith('/api/v1/public/backup-data?')) {
            const safeApps = (staticData.apps || []).filter(isDevPublicReady).map(sanitizeDevApp);
            const safeSettings = sanitizeDevSettings(staticData.settings, envTurnstileSiteKey);
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              apps: safeApps,
              settings: safeSettings,
              news: (staticData.news || []).filter(isDevPublicReady),
              videos: (staticData.videos || []).filter(isDevPublicReady),
              reviews: [],
            }));
            return;
          }
        }

        if (req.url && (req.url.startsWith('/sitemap') || req.url === '/robots.txt' || req.url === '/rss.xml')) {
          const staticPath = path.resolve(__dirname, 'src/lib/staticData.json');
          const staticData = fs.existsSync(staticPath) ? JSON.parse(fs.readFileSync(staticPath, 'utf8')) : {};
          const reqHostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000').split(',')[0].trim();
          const reqProto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
          const rawConfiguredHost = (env.PUBLIC_DOMAIN || env.VITE_PUBLIC_DOMAIN || process.env.PUBLIC_DOMAIN || process.env.VITE_PUBLIC_DOMAIN || '').trim();
          const configuredHost = rawConfiguredHost ? normalizeOrigin(rawConfiguredHost) : '';
          const HOST = configuredHost || `${reqProto}://${reqHostHeader}`;

          if (req.url === '/robots.txt') {
            import('./src/lib/sitemapGenerator').then(({ buildRobotsTxt }) => {
              res.writeHead(200, {
                'Content-Type': 'text/plain; charset=utf-8',
                'X-Robots-Tag': 'noindex',
                'X-Content-Type-Options': 'nosniff',
              });
              res.end(buildRobotsTxt(HOST));
            });
            return;
          }

          if (req.url === '/sitemap_index.xml' || req.url === '/sitemap-index.xml' || req.url === '/sitemapindex.xml') {
            res.writeHead(301, {
              Location: `${HOST}/sitemap.xml`,
              'X-Robots-Tag': 'noindex, follow',
            });
            res.end();
            return;
          }

          const xmlDevHeaders = {
            'Content-Type': 'application/xml; charset=utf-8',
            'X-Robots-Tag': 'noindex, follow',
            'X-Content-Type-Options': 'nosniff',
            'Vary': 'Accept-Encoding',
          };

          if (req.url === '/rss.xml') {
            import('./src/lib/sitemapGenerator').then(({ generateRssFeedXml }) => {
              res.writeHead(200, xmlDevHeaders);
              res.end(generateRssFeedXml(staticData, HOST));
            });
            return;
          }

          if (req.url === '/sitemap.xml') {
            import('./src/lib/sitemapGenerator').then(({ generateMasterSitemapXml }) => {
              res.writeHead(200, xmlDevHeaders);
              res.end(generateMasterSitemapXml(staticData.apps || [], staticData.news || [], staticData.videos || [], HOST, staticData.settings || {}));
            });
            return;
          }

          if (req.url === '/sitemap-categories.xml' || req.url === '/sitemap_categories.xml') {
            import('./src/lib/sitemapGenerator').then(({ generateCategoriesSitemapXml }) => {
              res.writeHead(200, xmlDevHeaders);
              res.end(generateCategoriesSitemapXml(staticData.apps || [], staticData.settings || {}, HOST));
            });
            return;
          }

          if (req.url === '/sitemap-news.xml' || req.url === '/sitemap_news.xml') {
            import('./src/lib/sitemapGenerator').then(({ generateNewsSitemapXml }) => {
              res.writeHead(200, xmlDevHeaders);
              res.end(generateNewsSitemapXml(staticData.news || [], HOST));
            });
            return;
          }

          if (req.url === '/sitemap-apps.xml' || req.url === '/sitemap_apps.xml') {
            import('./src/lib/sitemapGenerator').then(({ generateAppsSitemapXml }) => {
              res.writeHead(200, xmlDevHeaders);
              res.end(generateAppsSitemapXml(staticData.apps || [], HOST));
            });
            return;
          }

          if (req.url === '/sitemap-static.xml' || req.url === '/sitemap_static.xml') {
            import('./src/lib/sitemapGenerator').then(({ generateStaticSitemapXml, getLatestItemDate, formatSitemapDate, STABLE_BASELINE_DATE }) => {
              const settingsDate = formatSitemapDate(staticData.settings?.last_updated || staticData.settings?.updated_at, STABLE_BASELINE_DATE);
              res.writeHead(200, xmlDevHeaders);
              res.end(generateStaticSitemapXml(HOST, {
                latestAppDate: getLatestItemDate(staticData.apps || [], settingsDate),
                latestNewsDate: getLatestItemDate(staticData.news || [], settingsDate),
                latestVideoDate: getLatestItemDate(staticData.videos || [], settingsDate),
                settingsDate,
              }));
            });
            return;
          }

          if (req.url === '/sitemap-videos.xml' || req.url === '/sitemap_videos.xml') {
            import('./src/lib/sitemapGenerator').then(({ generateVideosSitemapXml }) => {
              res.writeHead(200, xmlDevHeaders);
              res.end(generateVideosSitemapXml(staticData.videos || [], HOST));
            });
            return;
          }

          if (req.url === '/sitemap-developers.xml' || req.url === '/sitemap_developers.xml') {
            import('./src/lib/sitemapGenerator').then(({ generateDevelopersSitemapXml, getLatestItemDate, formatSitemapDate, getMaxSitemapDate, STABLE_BASELINE_DATE }) => {
              const developers = staticData.settings?.developers || [];
              const settingsDate = formatSitemapDate(staticData.settings?.last_updated || staticData.settings?.updated_at, STABLE_BASELINE_DATE);
              const latestDate = getMaxSitemapDate(getLatestItemDate(developers, settingsDate), settingsDate);
              res.writeHead(200, xmlDevHeaders);
              res.end(generateDevelopersSitemapXml(HOST, latestDate, '', String(staticData.settings?.site_title || ''), developers));
            });
            return;
          }
        }

        if (req.url && req.url.startsWith('/api/v1/admin/community/aistudio-settings')) {
          if (!isValidDevAdminRequest(req)) {
            rejectUnauthorized(res);
            return;
          }
          const dataDir = path.resolve(__dirname, '.data');
          const persistentBrainPath = path.join(dataDir, 'aiStudioBrain.json');
          const seedBrainPath = path.resolve(__dirname, 'src/lib/aiStudioBrain.json');

          const redactBrainForResponse = (rawData: any) => {
            if (!rawData || typeof rawData !== 'object') return null;
            const cfg = rawData.config && typeof rawData.config === 'object' ? { ...rawData.config } : null;
            if (cfg && 'apiKey' in cfg) {
              const rawKey = String(cfg.apiKey || '').trim();
              delete cfg.apiKey;
              cfg.hasCustomKey = rawKey.length >= 20;
            }
            return { ...rawData, config: cfg };
          };

          if (req.method === 'POST') {
            let body = '';
            req.on('data', (chunk: any) => { body += chunk; });
            req.on('end', () => {
              try {
                const payload = JSON.parse(body || '{}');
                let existing: any = {};
                if (fs.existsSync(persistentBrainPath)) {
                  try { existing = JSON.parse(fs.readFileSync(persistentBrainPath, 'utf8')); } catch (_) {}
                } else if (fs.existsSync(seedBrainPath)) {
                  try { existing = JSON.parse(fs.readFileSync(seedBrainPath, 'utf8')); } catch (_) {}
                }
                const nextConfig = {
                  ...(existing.config || {}),
                  ...(payload.config || {}),
                };
                if (payload.clearKey === true) {
                  nextConfig.apiKey = '';
                } else if (!payload.config?.apiKey || !String(payload.config.apiKey).trim()) {
                  nextConfig.apiKey = existing.config?.apiKey || '';
                }
                const merged = { ...existing, ...payload, config: nextConfig, updatedAt: new Date().toISOString() };
                if (!fs.existsSync(dataDir)) {
                  fs.mkdirSync(dataDir, { recursive: true });
                }
                fs.writeFileSync(persistentBrainPath, JSON.stringify(merged, null, 2), { encoding: 'utf8', mode: 0o600 });
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: true, message: 'Settings saved permanently.' }));
              } catch (e: any) {
                res.writeHead(500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: false, error: e?.message }));
              }
            });
            return;
          }

          if (req.method === 'GET') {
            try {
              if (fs.existsSync(persistentBrainPath)) {
                const data = JSON.parse(fs.readFileSync(persistentBrainPath, 'utf8'));
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: true, data: redactBrainForResponse(data) }));
                return;
              }
              if (fs.existsSync(seedBrainPath)) {
                const data = JSON.parse(fs.readFileSync(seedBrainPath, 'utf8'));
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: true, data: redactBrainForResponse(data) }));
                return;
              }
            } catch (_) {}
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: true, data: null }));
            return;
          }
        }

        if (req.url && req.url.startsWith('/api/v1/admin/upload/signature')) {
          if (!isValidDevAdminRequest(req)) {
            rejectUnauthorized(res);
            return;
          }
          const timestamp = Math.round(Date.now() / 1000);
          const cloudName = (env.CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME || '').trim();
          const apiKey = (env.CLOUDINARY_API_KEY || process.env.CLOUDINARY_API_KEY || '').trim();
          const apiSecret = (env.CLOUDINARY_API_SECRET || process.env.CLOUDINARY_API_SECRET || '').trim();

          if (!cloudName || !apiKey || !apiSecret) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ status: 'ERROR', error: 'Cloudinary environment variables not configured' }));
            return;
          }

          const folder = (env.CLOUDINARY_FOLDER || process.env.CLOUDINARY_FOLDER || 'app_uploads').trim();
          const strToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
          const signature = crypto.createHash('sha1').update(strToSign).digest('hex');

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            status: 'OK',
            success: true,
            cloud_name: cloudName,
            api_key: apiKey,
            timestamp,
            signature,
            folder
          }));
          return;
        }

        if (req.method === 'POST' && req.url === '/api/v1/admin/upload') {
          if (!isValidDevAdminRequest(req)) {
            rejectUnauthorized(res);
            return;
          }
          let body = '';
          req.on('data', (chunk: any) => { body += chunk; });
          req.on('end', async () => {
            try {
              const parsed = JSON.parse(body || '{}');
              const imagePayload = parsed.image_base64 || parsed.file || parsed.image_url || parsed.url;
              if (!imagePayload) {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ status: 'ERROR', error: 'Missing image payload' }));
                return;
              }

              const timestamp = Math.round(Date.now() / 1000);
              const cloudName = (env.CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME || '').trim();
              const apiKey = (env.CLOUDINARY_API_KEY || process.env.CLOUDINARY_API_KEY || '').trim();
              const apiSecret = (env.CLOUDINARY_API_SECRET || process.env.CLOUDINARY_API_SECRET || '').trim();

              if (!cloudName || !apiKey || !apiSecret) {
                res.writeHead(500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ status: 'ERROR', error: 'Cloudinary credentials not configured' }));
                return;
              }

              const folder = (env.CLOUDINARY_FOLDER || process.env.CLOUDINARY_FOLDER || 'app_uploads').trim();
              const strToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
              const signature = crypto.createHash('sha1').update(strToSign).digest('hex');

              let fileBlob: Blob;
              let fileName = `upload_${Date.now()}`;

              if (typeof imagePayload === 'string' && imagePayload.startsWith('data:image/')) {
                const match = imagePayload.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
                if (match) {
                  const mimeType = match[1];
                  const buffer = Buffer.from(match[2], 'base64');
                  fileBlob = new Blob([buffer], { type: `image/${mimeType}` });
                  fileName = `upload_${Date.now()}.${mimeType === 'jpeg' ? 'jpg' : mimeType}`;
                } else {
                  fileBlob = new Blob([Buffer.from(imagePayload)], { type: 'image/png' });
                }
              } else if (typeof imagePayload === 'string' && imagePayload.startsWith('http')) {
                if (!isSafeDevExternalUrl(imagePayload)) {
                  res.writeHead(400, { 'Content-Type': 'application/json' });
                  res.end(JSON.stringify({ status: 'ERROR', error: 'Invalid or restricted external image URL' }));
                  return;
                }
                const formData = new FormData();
                formData.append('file', imagePayload);
                formData.append('api_key', apiKey);
                formData.append('timestamp', String(timestamp));
                formData.append('signature', signature);
                formData.append('folder', folder);

                const cRes = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
                  method: 'POST',
                  body: formData
                });
                const cData: any = await cRes.json();
                if (!cRes.ok || !cData.secure_url) {
                  res.writeHead(cRes.status || 500, { 'Content-Type': 'application/json' });
                  res.end(JSON.stringify({ status: 'ERROR', error: cData.error?.message || 'Upload failed' }));
                  return;
                }
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ status: 'OK', success: true, secure_url: cData.secure_url, url: cData.secure_url, width: cData.width, height: cData.height }));
                return;
              } else {
                fileBlob = new Blob([Buffer.from(String(imagePayload))], { type: 'image/png' });
              }

              const formData = new FormData();
              formData.append('file', fileBlob, fileName);
              formData.append('api_key', apiKey);
              formData.append('timestamp', String(timestamp));
              formData.append('signature', signature);
              formData.append('folder', folder);

              const cRes = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`, {
                method: 'POST',
                body: formData
              });
              const cData: any = await cRes.json();
              if (!cRes.ok || !cData.secure_url) {
                res.writeHead(cRes.status || 500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ status: 'ERROR', error: cData.error?.message || 'Upload failed' }));
                return;
              }

              res.writeHead(200, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({
                status: 'OK',
                success: true,
                secure_url: cData.secure_url,
                url: cData.secure_url,
                width: cData.width,
                height: cData.height,
                format: cData.format,
                bytes: cData.bytes
              }));
              return;
            } catch (err: any) {
              res.writeHead(500, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ status: 'ERROR', error: err.message || 'Server error' }));
              return;
            }
          });
          return;
        }

        next();
      });
    },
    async transformIndexHtml(html: string) {
      // Return pristine html; server.ts handles all route-isolated SEO injection cleanly via injectSeoTags
      return html;
    }
  };
}

export default defineConfig(({mode}) => {
  if (mode === 'production') {
    process.env.NODE_ENV = 'production';
  }
  const env = loadEnv(mode, '.', '');

  const pickEnv = (...keys: string[]): string => {
    for (const k of keys) {
      const val = (env[k] ?? process.env[k] ?? '').trim().replace(/^["'`]+|["'`]+$/g, '').trim();
      if (val && !val.startsWith('YOUR_') && !val.includes('replace_with_')) {
        return val;
      }
    }
    return '';
  };

  const hasAdminDashboard = fs.existsSync(path.resolve(__dirname, 'src/pages/AdminDashboard.tsx'));
  const hasPublicHome = fs.existsSync(path.resolve(__dirname, 'src/pages/Home.tsx'));
  // Isolate Cloudflare Pages / Vercel production builds of the monorepo public repo so Admin bundles & env vars
  // are never shipped to the public site, while preserving Admin in AI Studio dev, local builds, and Admin-only repos.
  const isHostedPublicMonorepoBuild =
    mode === 'production' &&
    hasPublicHome &&
    hasAdminDashboard &&
    (process.env.CF_PAGES === '1' || process.env.VERCEL === '1' || process.env.PUBLIC_ONLY_BUILD === '1') &&
    process.env.VITE_ENABLE_ADMIN !== 'true' &&
    process.env.ENABLE_ADMIN !== 'true';
  const isAdminBuild = hasAdminDashboard && !isHostedPublicMonorepoBuild;

  const primaryProjectId = isAdminBuild ? pickEnv('VITE_FIREBASE_PROJECT_ID', 'FIREBASE_PROJECT_ID') : '';
  const primaryApiKey = isAdminBuild ? pickEnv('VITE_FIREBASE_API_KEY', 'FIREBASE_API_KEY') : '';
  const primaryAppId = isAdminBuild ? pickEnv('VITE_FIREBASE_APP_ID', 'FIREBASE_APP_ID') : '';
  const primaryAuthDomain = isAdminBuild ? (pickEnv('VITE_FIREBASE_AUTH_DOMAIN', 'FIREBASE_AUTH_DOMAIN') || (primaryProjectId ? `${primaryProjectId}.firebaseapp.com` : '')) : '';
  const primaryStorageBucket = isAdminBuild ? (pickEnv('VITE_FIREBASE_STORAGE_BUCKET', 'FIREBASE_STORAGE_BUCKET') || (primaryProjectId ? `${primaryProjectId}.appspot.com` : '')) : '';
  const primaryMessagingSenderId = isAdminBuild ? pickEnv('VITE_FIREBASE_MESSAGING_SENDER_ID', 'FIREBASE_MESSAGING_SENDER_ID', 'FIREBASE_MESSAGING_ID') : '';
  const primaryDatabaseId = isAdminBuild ? (pickEnv('VITE_FIREBASE_DATABASE_ID', 'FIREBASE_DATABASE_ID') || '(default)') : '';

  const communityProjectId = pickEnv('VITE_COMMUNITY_FIREBASE_PROJECT_ID', 'COMMUNITY_FIREBASE_PROJECT_ID');
  const communityApiKey = pickEnv('VITE_COMMUNITY_FIREBASE_API_KEY', 'COMMUNITY_FIREBASE_API_KEY');
  const communityAppId = pickEnv('VITE_COMMUNITY_FIREBASE_APP_ID', 'COMMUNITY_FIREBASE_APP_ID');
  const communityAuthDomain = pickEnv('VITE_COMMUNITY_FIREBASE_AUTH_DOMAIN', 'COMMUNITY_FIREBASE_AUTH_DOMAIN') || (communityProjectId ? `${communityProjectId}.firebaseapp.com` : '');
  const communityStorageBucket = pickEnv('VITE_COMMUNITY_FIREBASE_STORAGE_BUCKET', 'COMMUNITY_FIREBASE_STORAGE_BUCKET') || (communityProjectId ? `${communityProjectId}.appspot.com` : '');
  const communityMessagingSenderId = pickEnv('VITE_COMMUNITY_FIREBASE_MESSAGING_SENDER_ID', 'COMMUNITY_FIREBASE_MESSAGING_SENDER_ID', 'VITE_COMMUNITY_FIREBASE_MESSAGING_ID');
  const communityDatabaseId = pickEnv('VITE_COMMUNITY_FIREBASE_DATABASE_ID', 'COMMUNITY_FIREBASE_DATABASE_ID') || '(default)';

  const rawTurnstileCandidates = [
    pickEnv('VITE_TURNSTILE_SITE_KEY'),
    pickEnv('TURNSTILE_SITE_KEY'),
    pickEnv('CF_TURNSTILE_SITE_KEY'),
    pickEnv('CLOUDFLARE_TURNSTILE_SITE_KEY'),
    pickEnv('PUBLIC_TURNSTILE_SITE_KEY'),
    pickEnv('NEXT_PUBLIC_TURNSTILE_SITE_KEY'),
    pickEnv('VITE_TURNSTILE_KEY'),
    pickEnv('TURNSTILE_KEY'),
    pickEnv('CLOUDFLARE_TURNSTILE_KEY'),
  ];
  const turnstileSiteKey =
    rawTurnstileCandidates
      .map((k) => {
        const s = String(k || '')
          .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
          .trim()
          .replace(/^[A-Za-z0-9_]+\s*=\s*/, '')
          .replace(/^["'`]+|["'`]+$/g, '')
          .trim();
        const m = s.match(/(0x4[A-Za-z0-9_-]{16,25})/);
        return m ? m[1] : '';
      })
      .find((k) => /^0x4[A-Za-z0-9_-]{16,25}$/.test(k)) || '';

  const resolvedBuildEnv: Record<string, string> = {
    VITE_PUBLIC_DOMAIN: (pickEnv('VITE_PUBLIC_DOMAIN', 'PUBLIC_DOMAIN') || '').replace(/^(https?:\/\/)(?:www\.|admin\.|masterworld\.)+/i, '$1').replace(/^(?:www\.|admin\.|masterworld\.)+/i, ''),
    PUBLIC_DOMAIN: (pickEnv('PUBLIC_DOMAIN', 'VITE_PUBLIC_DOMAIN') || '').replace(/^(https?:\/\/)(?:www\.|admin\.|masterworld\.)+/i, '$1').replace(/^(?:www\.|admin\.|masterworld\.)+/i, ''),
    VITE_SITE_NAME: pickEnv('VITE_SITE_NAME', 'SITE_NAME'),
    VITE_SITE_LOGO_URL: pickEnv('VITE_SITE_LOGO_URL', 'SITE_LOGO_URL'),
    VITE_SITE_FAVICON_URL: pickEnv('VITE_SITE_FAVICON_URL', 'SITE_FAVICON_URL'),
    VITE_SUPPORT_EMAIL: pickEnv('VITE_SUPPORT_EMAIL', 'SUPPORT_EMAIL'),
    VITE_TURNSTILE_SITE_KEY: turnstileSiteKey,
    TURNSTILE_SITE_KEY: turnstileSiteKey,
    VITE_COMMUNITY_FIREBASE_PROJECT_ID: communityProjectId,
    COMMUNITY_FIREBASE_PROJECT_ID: communityProjectId,
    VITE_COMMUNITY_FIREBASE_API_KEY: communityApiKey,
    COMMUNITY_FIREBASE_API_KEY: communityApiKey,
    VITE_COMMUNITY_FIREBASE_APP_ID: communityAppId,
    COMMUNITY_FIREBASE_APP_ID: communityAppId,
    VITE_COMMUNITY_FIREBASE_AUTH_DOMAIN: communityAuthDomain,
    COMMUNITY_FIREBASE_AUTH_DOMAIN: communityAuthDomain,
    VITE_COMMUNITY_FIREBASE_STORAGE_BUCKET: communityStorageBucket,
    COMMUNITY_FIREBASE_STORAGE_BUCKET: communityStorageBucket,
    VITE_COMMUNITY_FIREBASE_MESSAGING_SENDER_ID: communityMessagingSenderId,
    COMMUNITY_FIREBASE_MESSAGING_SENDER_ID: communityMessagingSenderId,
    VITE_COMMUNITY_FIREBASE_DATABASE_ID: communityDatabaseId,
    COMMUNITY_FIREBASE_DATABASE_ID: communityDatabaseId,
    ...(isAdminBuild
      ? {
          VITE_ADMIN_PATH: pickEnv('VITE_ADMIN_PATH', 'ADMIN_PATH') || 'masterworld',
          ADMIN_PATH: pickEnv('ADMIN_PATH', 'VITE_ADMIN_PATH') || 'masterworld',
          VITE_ADMIN_EMAIL: pickEnv('VITE_ADMIN_EMAIL', 'ADMIN_EMAIL'),
          VITE_FIREBASE_PROJECT_ID: primaryProjectId,
          FIREBASE_PROJECT_ID: primaryProjectId,
          VITE_FIREBASE_API_KEY: primaryApiKey,
          FIREBASE_API_KEY: primaryApiKey,
          VITE_FIREBASE_APP_ID: primaryAppId,
          FIREBASE_APP_ID: primaryAppId,
          VITE_FIREBASE_AUTH_DOMAIN: primaryAuthDomain,
          FIREBASE_AUTH_DOMAIN: primaryAuthDomain,
          VITE_FIREBASE_STORAGE_BUCKET: primaryStorageBucket,
          FIREBASE_STORAGE_BUCKET: primaryStorageBucket,
          VITE_FIREBASE_MESSAGING_SENDER_ID: primaryMessagingSenderId,
          FIREBASE_MESSAGING_SENDER_ID: primaryMessagingSenderId,
          VITE_FIREBASE_DATABASE_ID: primaryDatabaseId,
          FIREBASE_DATABASE_ID: primaryDatabaseId,
          VITE_CLOUDINARY_CLOUD_NAME: pickEnv('VITE_CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_CLOUD_NAME'),
          CLOUDINARY_CLOUD_NAME: pickEnv('CLOUDINARY_CLOUD_NAME', 'VITE_CLOUDINARY_CLOUD_NAME'),
          VITE_CLOUDINARY_UPLOAD_PRESET: pickEnv('VITE_CLOUDINARY_UPLOAD_PRESET', 'CLOUDINARY_UPLOAD_PRESET', 'CLOUDINARY_UPLOAD_FOLDER', 'CLOUDINARY_FOLDER') || 'uploads',
          VITE_GITHUB_OWNER: pickEnv('VITE_GITHUB_OWNER', 'GITHUB_OWNER'),
          GITHUB_OWNER: pickEnv('GITHUB_OWNER', 'VITE_GITHUB_OWNER'),
          VITE_GITHUB_PUBLIC_REPO: pickEnv('VITE_GITHUB_PUBLIC_REPO', 'GITHUB_PUBLIC_REPO', 'VITE_GITHUB_REPO', 'GITHUB_REPO'),
          GITHUB_PUBLIC_REPO: pickEnv('GITHUB_PUBLIC_REPO', 'VITE_GITHUB_PUBLIC_REPO', 'GITHUB_REPO', 'VITE_GITHUB_REPO'),
          VITE_GITHUB_ADMIN_REPO: pickEnv('VITE_GITHUB_ADMIN_REPO', 'GITHUB_ADMIN_REPO'),
          GITHUB_ADMIN_REPO: pickEnv('GITHUB_ADMIN_REPO', 'VITE_GITHUB_ADMIN_REPO'),
          VITE_GITHUB_BRANCH: pickEnv('VITE_GITHUB_BRANCH', 'GITHUB_BRANCH') || 'main',
          GITHUB_BRANCH: pickEnv('GITHUB_BRANCH', 'VITE_GITHUB_BRANCH') || 'main',
        }
      : {}),
  };

  const publicRedirectsPath = path.resolve(__dirname, 'public/_redirects');
  const bundledPublicRedirects =
    isAdminBuild && fs.existsSync(publicRedirectsPath)
      ? fs.readFileSync(publicRedirectsPath, 'utf8')
      : '';

  const optionalPublicBundlePaths = [
    '.npmrc',
    'tsconfig.json',
    'src/AppPublic.tsx',
    'src/vite-env.d.ts',
    'src/index.css',
    'src/types.ts',
    'src/typesPublic.ts',
    'src/lib/communityFirebase.ts',
    'src/lib/contactUtils.ts',
    'src/lib/defaultLegalContent.ts',
    'src/lib/lazyWithRetry.ts',
    'src/lib/routePreloader.ts',
    'src/lib/utilsPublic.ts',
    'src/seo/firebaseConfig.ts',
    'src/hooks/useReviews.ts',
    'src/hooks/useSEO.ts',
    'src/hooks/useScrollDirection.ts',
    'src/pages/Home.tsx',
    'src/pages/AppDetails.tsx',
    'src/pages/NewsPage.tsx',
    'src/pages/NewsDetailPage.tsx',
    'src/pages/VideosPage.tsx',
    'src/pages/VideoDetailPage.tsx',
    'src/pages/Developers.tsx',
    'src/pages/About.tsx',
    'src/pages/Contact.tsx',
    'src/pages/Terms.tsx',
    'src/pages/Privacy.tsx',
    'src/pages/Disclaimer.tsx',
    'src/pages/Ethics.tsx',
    'src/pages/Notice.tsx',
    'src/pages/Responsibility.tsx',
    'src/pages/ReportRemoval.tsx',
    'src/pages/FaqPage.tsx',
    'src/pages/GatewayPage.tsx',
    'src/pages/SafetyStatus.tsx',
    'src/components/FallbackRouteMatcher.tsx',
    'src/components/GlobalErrorBoundary.tsx',
    'src/components/LanguageSelector.tsx',
    'src/components/LightSearch.tsx',
    'src/components/NeutralSyncButton.tsx',
    'src/components/PlayStoreUI.tsx',
    'src/components/ReportAppModal.tsx',
    'src/components/SupportWidget.tsx',
    'src/components/Ticker.tsx',
    'src/components/UserReviews.tsx',
    'src/components/WebsiteTitleHero.tsx',
    'src/components/playstore/PlayStoreTabs.tsx',
    'src/components/playstore/AppListItems.tsx',
    'src/components/playstore/FeaturedBanner.tsx',
    'src/components/playstore/PromotionSection.tsx',
    'src/components/public/LegalPageLayout.tsx',
    'src/components/public/home/HomeCategoryGrid.tsx',
    'src/components/public/home/HomeSearchResults.tsx',
    'src/components/public/PublicHeader.tsx',
    'src/components/public/PublicFooter.tsx',
    'src/components/public/PublicBackToTop.tsx',
    'src/components/public/TopProgressBar.tsx',
    'src/components/public/YouTubePlayer.tsx',
    'src/components/public/MobileMenuModal.tsx',
    'src/components/public/HomeFaqSection.tsx',
    'src/components/public/HomeFilterBar.tsx',
    'src/components/public/NewAdditions.tsx',
    'src/components/public/AppHeader.tsx',
    'src/components/public/AppActionButtons.tsx',
    'src/components/public/AppAboutSection.tsx',
    'src/components/public/AppDetailsSkeleton.tsx',
    'src/components/public/AppFaqSection.tsx',
    'src/components/public/AppSafetyBoxes.tsx',
    'src/components/public/AppScreenshots.tsx',
    'src/components/public/AppSpecsBar.tsx',
    'src/components/public/ReviewForm.tsx',
    'src/components/public/ReviewItem.tsx',
    'src/components/public/ReviewScoreSummary.tsx',
    'src/components/public/appDetails/AppNotFound.tsx',
    'src/components/public/appDetails/AppSimilarCarousel.tsx',
    'src/components/public/appDetails/AppDetailsNavigation.tsx',
    'src/components/public/appDetails/appDetailsSchemas.ts',
    'src/components/public/news/newsUtils.ts',
    'src/components/public/news/NewsCard.tsx',
    'src/components/public/news/NewsPagination.tsx',
    'src/components/public/newsDetails/NewsArticleHeader.tsx',
    'src/components/public/newsDetails/NewsRelatedAppBox.tsx',
  ];
  const bundledOptionalPublicFiles: Record<string, string> = {};
  if (isAdminBuild) {
    for (const relPath of optionalPublicBundlePaths) {
      const fullPath = path.resolve(__dirname, relPath);
      if (fs.existsSync(fullPath)) {
        const content = fs.readFileSync(fullPath, 'utf8');
        bundledOptionalPublicFiles[relPath] = content;
        if (relPath === 'src/AppPublic.tsx') {
          bundledOptionalPublicFiles['src/App.tsx'] = content;
        }
      }
    }
  }

  const publicCssIsolationPlugin = !isAdminBuild
    ? {
        name: 'public-css-source-isolation',
        enforce: 'pre' as const,
        transform(code: string, id: string) {
          if (id.replace(/\\/g, '/').endsWith('/src/index.css') && code.includes('@import "tailwindcss";')) {
            const adminExcludes = [
              '@source not "./components/admin";',
              '@source not "./pages/AdminDashboard.tsx";',
              '@source not "./pages/AdminLogin.tsx";',
              '@source not "./AppAdmin.tsx";',
              '@source not "./hooks/useAdminAuth.ts";',
              '@source not "./hooks/useAdminApps.ts";',
              '@source not "./hooks/useAdminSettings.ts";',
              '@source not "./hooks/useGitHubSync.ts";',
            ].join('\n');
            return code.replace('@import "tailwindcss";', `@import "tailwindcss";\n${adminExcludes}`);
          }
          return null;
        },
      }
    : null;

  return {
    plugins: [react(), ...(publicCssIsolationPlugin ? [publicCssIsolationPlugin] : []), tailwindcss(), adminAuthDevPlugin(env)],
    envPrefix: ['VITE_'],
    define: {
      __ADMIN_ENABLED__: isAdminBuild,
      __BUNDLED_PUBLIC_REDIRECTS__: JSON.stringify(bundledPublicRedirects),
      __BUNDLED_OPTIONAL_PUBLIC_FILES__: JSON.stringify(bundledOptionalPublicFiles),
      __APP_BUILD_ENV__: JSON.stringify(resolvedBuildEnv),
      'process.env.NODE_ENV': JSON.stringify(mode === 'production' ? 'production' : (process.env.NODE_ENV || 'development')),
      'process.env.ADMIN_PATH': JSON.stringify(resolvedBuildEnv.ADMIN_PATH || ''),
      'process.env.VITE_ADMIN_PATH': JSON.stringify(resolvedBuildEnv.VITE_ADMIN_PATH || ''),
      'process.env.VITE_TURNSTILE_SITE_KEY': JSON.stringify(turnstileSiteKey),
      'process.env.TURNSTILE_SITE_KEY': JSON.stringify(turnstileSiteKey),
      'import.meta.env.VITE_TURNSTILE_SITE_KEY': JSON.stringify(turnstileSiteKey),
      'import.meta.env.TURNSTILE_SITE_KEY': JSON.stringify(turnstileSiteKey),
      'process.env.FIREBASE_PROJECT_ID': JSON.stringify(primaryProjectId),
      'process.env.VITE_FIREBASE_PROJECT_ID': JSON.stringify(primaryProjectId),
      'process.env.FIREBASE_APP_ID': JSON.stringify(primaryAppId),
      'process.env.VITE_FIREBASE_APP_ID': JSON.stringify(primaryAppId),
      'process.env.FIREBASE_API_KEY': JSON.stringify(primaryApiKey),
      'process.env.VITE_FIREBASE_API_KEY': JSON.stringify(primaryApiKey),
      'process.env.FIREBASE_AUTH_DOMAIN': JSON.stringify(primaryAuthDomain),
      'process.env.VITE_FIREBASE_AUTH_DOMAIN': JSON.stringify(primaryAuthDomain),
      'process.env.FIREBASE_DATABASE_ID': JSON.stringify(primaryDatabaseId),
      'process.env.VITE_FIREBASE_DATABASE_ID': JSON.stringify(primaryDatabaseId),
      'process.env.FIREBASE_STORAGE_BUCKET': JSON.stringify(primaryStorageBucket),
      'process.env.VITE_FIREBASE_STORAGE_BUCKET': JSON.stringify(primaryStorageBucket),
      'process.env.FIREBASE_MESSAGING_ID': JSON.stringify(primaryMessagingSenderId),
      'process.env.VITE_COMMUNITY_FIREBASE_PROJECT_ID': JSON.stringify(communityProjectId),
      'process.env.COMMUNITY_FIREBASE_PROJECT_ID': JSON.stringify(communityProjectId),
      'process.env.VITE_COMMUNITY_FIREBASE_API_KEY': JSON.stringify(communityApiKey),
      'process.env.COMMUNITY_FIREBASE_API_KEY': JSON.stringify(communityApiKey),
      'process.env.VITE_COMMUNITY_FIREBASE_APP_ID': JSON.stringify(communityAppId),
      'process.env.COMMUNITY_FIREBASE_APP_ID': JSON.stringify(communityAppId),
    },

    optimizeDeps: {
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'react-router-dom',
        'clsx',
        'tailwind-merge',
        'lucide-react',
        'crypto-js',
        'dompurify',
        'lenis',
        'otpauth',
        'framer-motion',
        'react-markdown',
        'firebase/app',
        'firebase/auth',
        'firebase/firestore',
        'firebase/storage',
        'jspdf',
        'recharts'
      ],
      force: false
    },

    resolve: {
      dedupe: ['react', 'react-dom', 'react-is'],
      alias: [
        { find: /^react$/, replacement: path.resolve(__dirname, 'node_modules/react') },
        { find: /^react-dom$/, replacement: path.resolve(__dirname, 'node_modules/react-dom') },
        { find: /^react-dom\/client$/, replacement: path.resolve(__dirname, 'node_modules/react-dom/client') },
        { find: /^react\/jsx-runtime$/, replacement: path.resolve(__dirname, 'node_modules/react/jsx-runtime') },
        { find: /^react\/jsx-dev-runtime$/, replacement: path.resolve(__dirname, 'node_modules/react/jsx-dev-runtime') },
        { find: '@', replacement: path.resolve(__dirname, '.') },
        { find: 'react-helmet-async', replacement: path.resolve(__dirname, 'src/lib/react-helmet-async-shim.tsx') },
        { find: 'react-i18next', replacement: path.resolve(__dirname, 'src/i18n.ts') },

        // Fallback aliases for Dex or Masterworld repositories where certain files are removed
        { 
          find: /.*\/seo\/renderers(?:\/index)?$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/seo/renderers/index.ts')) 
            ? path.resolve(__dirname, 'src/seo/renderers/index.ts') 
            : path.resolve(__dirname, 'src/lib/dummyRenderers.ts') 
        },
        { 
          find: /.*\/pages\/AdminDashboard$/, 
          replacement: isAdminBuild 
            ? path.resolve(__dirname, 'src/pages/AdminDashboard.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/pages\/AdminLogin$/, 
          replacement: isAdminBuild && fs.existsSync(path.resolve(__dirname, 'src/pages/AdminLogin.tsx')) 
            ? path.resolve(__dirname, 'src/pages/AdminLogin.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/AppAdmin$/, 
          replacement: isAdminBuild && fs.existsSync(path.resolve(__dirname, 'src/AppAdmin.tsx')) 
            ? path.resolve(__dirname, 'src/AppAdmin.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/AppPublic$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/AppPublic.tsx')) 
            ? path.resolve(__dirname, 'src/AppPublic.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/pages\/Home$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/pages/Home.tsx')) 
            ? path.resolve(__dirname, 'src/pages/Home.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/pages\/NewsPage$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/pages/NewsPage.tsx')) 
            ? path.resolve(__dirname, 'src/pages/NewsPage.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/pages\/NewsDetailPage$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/pages/NewsDetailPage.tsx')) 
            ? path.resolve(__dirname, 'src/pages/NewsDetailPage.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/pages\/VideosPage$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/pages/VideosPage.tsx')) 
            ? path.resolve(__dirname, 'src/pages/VideosPage.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/pages\/VideoDetailPage$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/pages/VideoDetailPage.tsx')) 
            ? path.resolve(__dirname, 'src/pages/VideoDetailPage.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/pages\/Developers$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/pages/Developers.tsx')) 
            ? path.resolve(__dirname, 'src/pages/Developers.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/pages\/About$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/pages/About.tsx')) 
            ? path.resolve(__dirname, 'src/pages/About.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/pages\/Contact$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/pages/Contact.tsx')) 
            ? path.resolve(__dirname, 'src/pages/Contact.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/pages\/Privacy$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/pages/Privacy.tsx')) 
            ? path.resolve(__dirname, 'src/pages/Privacy.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/pages\/Terms$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/pages/Terms.tsx')) 
            ? path.resolve(__dirname, 'src/pages/Terms.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/pages\/Responsibility$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/pages/Responsibility.tsx')) 
            ? path.resolve(__dirname, 'src/pages/Responsibility.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/pages\/Notice$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/pages/Notice.tsx')) 
            ? path.resolve(__dirname, 'src/pages/Notice.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/pages\/Ethics$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/pages/Ethics.tsx')) 
            ? path.resolve(__dirname, 'src/pages/Ethics.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/pages\/Disclaimer$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/pages/Disclaimer.tsx')) 
            ? path.resolve(__dirname, 'src/pages/Disclaimer.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/pages\/ReportRemoval$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/pages/ReportRemoval.tsx')) 
            ? path.resolve(__dirname, 'src/pages/ReportRemoval.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/pages\/SafetyStatus$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/pages/SafetyStatus.tsx')) 
            ? path.resolve(__dirname, 'src/pages/SafetyStatus.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/pages\/FaqPage$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/pages/FaqPage.tsx')) 
            ? path.resolve(__dirname, 'src/pages/FaqPage.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/pages\/AppDetails$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/pages/AppDetails.tsx')) 
            ? path.resolve(__dirname, 'src/pages/AppDetails.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/pages\/GatewayPage$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/pages/GatewayPage.tsx')) 
            ? path.resolve(__dirname, 'src/pages/GatewayPage.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/components\/AdminLogin$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/components/AdminLogin.tsx')) 
            ? path.resolve(__dirname, 'src/components/AdminLogin.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/components\/NewsTab$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/components/NewsTab.tsx')) 
            ? path.resolve(__dirname, 'src/components/NewsTab.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/components\/SecurityTab$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/components/SecurityTab.tsx')) 
            ? path.resolve(__dirname, 'src/components/SecurityTab.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/components\/FirebaseStatusPanel$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/components/FirebaseStatusPanel.tsx')) 
            ? path.resolve(__dirname, 'src/components/FirebaseStatusPanel.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/components\/AppsTab$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/components/AppsTab.tsx')) 
            ? path.resolve(__dirname, 'src/components/AppsTab.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/components\/UserReviews$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/components/UserReviews.tsx')) 
            ? path.resolve(__dirname, 'src/components/UserReviews.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/components\/ReportAppModal$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/components/ReportAppModal.tsx')) 
            ? path.resolve(__dirname, 'src/components/ReportAppModal.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/services\/adminAuthService$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/services/adminAuthService.ts')) 
            ? path.resolve(__dirname, 'src/services/adminAuthService.ts') 
            : path.resolve(__dirname, 'src/lib/dummyAdmin.ts') 
        },
        { 
          find: /.*\/lib\/githubSync$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/lib/githubSync.ts')) 
            ? path.resolve(__dirname, 'src/lib/githubSync.ts') 
            : path.resolve(__dirname, 'src/lib/dummyAdmin.ts') 
        },
        { 
          find: /.*\/lib\/secureStorage$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/lib/secureStorage.ts')) 
            ? path.resolve(__dirname, 'src/lib/secureStorage.ts') 
            : path.resolve(__dirname, 'src/lib/dummyAdmin.ts') 
        },
        { 
          find: /.*\/lib\/totp$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/lib/totp.ts')) 
            ? path.resolve(__dirname, 'src/lib/totp.ts') 
            : path.resolve(__dirname, 'src/lib/dummyAdmin.ts') 
        },
        { 
          find: /.*\/lib\/cryptoUtils(\.ts)?$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/lib/cryptoUtils.ts')) 
            ? path.resolve(__dirname, 'src/lib/cryptoUtils.ts') 
            : path.resolve(__dirname, 'src/lib/secureVault.ts') 
        },
        { 
          find: /.*\/lib\/secureVault$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/lib/secureVault.ts')) 
            ? path.resolve(__dirname, 'src/lib/secureVault.ts') 
            : path.resolve(__dirname, 'src/lib/dummyAdmin.ts') 
        },
        { 
          find: /.*\/components\/ClearanceButton$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/components/ClearanceButton.tsx')) 
            ? path.resolve(__dirname, 'src/components/ClearanceButton.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/lib\/lightFallback$/, 
          replacement: path.resolve(__dirname, 'src/lib/lightFallback.ts')
        },
        { 
          find: /.*\/lib\/routePreloader$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/lib/routePreloader.ts'))
            ? path.resolve(__dirname, 'src/lib/routePreloader.ts')
            : path.resolve(__dirname, 'src/lib/dummyRoutePreloader.ts')
        },
        { 
          find: /.*\/pages\/GatewayPage$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/pages/GatewayPage.tsx')) 
            ? path.resolve(__dirname, 'src/pages/GatewayPage.tsx') 
            : path.resolve(__dirname, 'src/lib/dummyComponent.tsx') 
        },
        { 
          find: /.*\/lib\/adminCommunityFirebase$/, 
          replacement: fs.existsSync(path.resolve(__dirname, 'src/lib/adminCommunityFirebase.ts')) 
            ? path.resolve(__dirname, 'src/lib/adminCommunityFirebase.ts') 
            : path.resolve(__dirname, 'src/lib/communityFirebase.ts') 
        }
      ],
    },

    esbuild: {
      drop: mode === 'production' ? ['debugger', 'console'] : [],
      legalComments: 'none',
    },

    build: {
      chunkSizeWarningLimit: 2500,
      target: 'es2022',
      minify: 'esbuild',
      cssMinify: true,
      sourcemap: false,
      cssCodeSplit: false,
      modulePreload: {
        polyfill: false
      },
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('staticData')) {
              return 'catalog-data';
            }
            if (id.includes('node_modules')) {
              // Group heavy animation and firebase into async standalone chunks
              if (id.includes('firebase')) {
                return 'vendor-firebase';
              }
              if (id.includes('framer-motion') || id.includes('motion')) {
                return 'vendor-motion';
              }
              if (id.includes('lucide-react')) {
                return 'vendor-icons';
              }
              // Group core app runtime together so browser executes in 1 parallel network request
              if (
                /\bnode_modules\/(react|react-dom|scheduler|react-router|@remix-run)\//.test(id)
              ) {
                return 'vendor-core';
              }
            }
          }
        }
      }
    },
    server: {
      ...(process.env.DISABLE_HMR === 'true' ? { hmr: false, ws: false } : {}),
      watch: {
        ignored: [
          '**/.data/**',
          '**/.git/**',
          '**/dist/**',
          '**/.playwright-cli/**',
          '**/.aistudio/**',
          '**/public/assets/**',
          '**/aiStudioBrain.json',
          '**/*.log',
          '**/server_requests.log'
        ]
      }
    },
  };
});
