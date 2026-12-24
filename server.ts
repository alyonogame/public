import express from 'express';
import dotenv from 'dotenv';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import fs from 'fs';

// Load local .env.local / .env files without overriding host-injected Secrets
const cwdRoot = process.cwd();
if (fs.existsSync(path.join(cwdRoot, '.env.local'))) {
  dotenv.config({ path: path.join(cwdRoot, '.env.local'), override: false });
}
if (fs.existsSync(path.join(cwdRoot, '.env'))) {
  dotenv.config({ path: path.join(cwdRoot, '.env'), override: false });
}

import { injectSeoTags, fetchStoreData, resolveAppSlug, cleanRootContainer } from './src/seoHelper';
import { normalizeNonWwwDomain, categoryToSlug } from './src/lib/seoUtils';
import { normalizePathname, normalizeUrlSlugSegment, hasNonCanonicalUrlPath } from './src/lib/urlNormalizer';
import { adminAuthRouter, requireAdminAuth } from './src/server/routes/adminAuthRoutes';
import { communityRouter } from './src/server/routes/communityRoutes';
import { reportRouter } from './src/server/routes/reportRoutes';
import { githubSyncRouter } from './src/server/routes/githubSyncRoutes';
import { seoRouter } from './src/server/routes/seoRoutes';
import { adminVaultRouter } from './src/server/routes/adminVaultRoutes';
import { publicApiRouter } from './src/server/routes/publicApiRoutes';
import { securityRouter } from './src/server/routes/securityRoutes';
import uploadRouter from './src/server/routes/uploadRoutes';
import { DEV_WATCH_IGNORED, resolveServerBindConfig } from './src/server/serverStartupConfig';
import { ensureRuntimeSecrets } from './src/server/security/runtimeSecrets';
import { getEnvOnlyTurnstileSiteKey } from './src/server/services/linkService';

async function startServer() {
  ensureRuntimeSecrets();
  const app = express();
  const { port: PORT, host: HOST } = resolveServerBindConfig();

  app.set('trust proxy', 1);

  const isProduction = process.env.NODE_ENV === 'production';

  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "https://challenges.cloudflare.com", "https://res.cloudinary.com", "https://static.cloudflareinsights.com", "https://apis.google.com"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        imgSrc: ["'self'", "data:", "blob:", "https:"],
        mediaSrc: ["'self'", "blob:", "https://res.cloudinary.com"],
        frameSrc: ["'self'", "https://challenges.cloudflare.com", "https://www.youtube-nocookie.com", "https://www.youtube.com", "https://accounts.google.com", "https://*.firebaseapp.com"],
        connectSrc: [
          "'self'",
          ...(isProduction ? [] : ["ws://localhost:*", "ws://127.0.0.1:*"]),
          "https://api.github.com",
          "https://res.cloudinary.com",
          "https://api.cloudinary.com",
          "https://challenges.cloudflare.com",
          "https://firestore.googleapis.com",
          "https://*.firebaseio.com",
          "https://identitytoolkit.googleapis.com",
          "https://securetoken.googleapis.com",
          "https://www.googleapis.com",
          "https://cloudflareinsights.com",
          "https://generativelanguage.googleapis.com",
        ],
        workerSrc: ["'self'", "blob:"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'self'", "https://aistudio.google.com", "https://*.google.com", "https://*.run.app"]
      }
    },
    crossOriginEmbedderPolicy: false,
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    crossOriginResourcePolicy: false,
    hsts: { maxAge: 31536000, includeSubDomains: true },
    frameguard: false,
    xssFilter: true,
    noSniff: true,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' }
  }));
  app.use((req, res, next) => {
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
    next();
  });

  app.use(compression({
    threshold: 256,
    level: 9,
    memLevel: 9,
    filter: (req, res) => {
      if (req.headers['x-no-compression']) {
        return false;
      }
      return compression.filter(req, res);
    }
  }));
  app.use(cookieParser());
  const rawConfiguredDomain = (process.env.PUBLIC_DOMAIN || process.env.VITE_PUBLIC_DOMAIN || '').trim().replace(/^["']+|["']+$/g, '');
  const configuredDomain = rawConfiguredDomain ? normalizeNonWwwDomain(rawConfiguredDomain) : '';
  const allowedOriginSet = new Set<string>();
  const registerAllowedOrigin = (candidate: string) => {
    try {
      const u = new URL(candidate);
      if (u.protocol === 'https:' || u.protocol === 'http:') {
        allowedOriginSet.add(u.origin.toLowerCase());
      }
    } catch {}
  };
  if (configuredDomain) {
    try {
      const parsed = new URL(configuredDomain);
      const bareHost = parsed.hostname.toLowerCase();
      registerAllowedOrigin(`https://${bareHost}`);
      registerAllowedOrigin(`https://www.${bareHost}`);
      registerAllowedOrigin(`https://admin.${bareHost}`);
    } catch {}
  }
  const rawAppUrl = (process.env.APP_URL || '').trim().replace(/^["']+|["']+$/g, '');
  if (rawAppUrl) registerAllowedOrigin(rawAppUrl);
  const rawAllowed = (process.env.ALLOWED_HOSTNAMES || '').trim();
  if (rawAllowed) {
    for (const h of rawAllowed.split(',').map(s => s.trim().toLowerCase()).filter(Boolean)) {
      const cleanH = h.replace(/^https?:\/\//, '').replace(/\/+$/, '');
      if (cleanH) {
        registerAllowedOrigin(`https://${cleanH}`);
        if (process.env.NODE_ENV !== 'production') registerAllowedOrigin(`http://${cleanH}`);
      }
    }
  }
  app.use(cors((req, callback) => {
    const reqOrigin = String(req.headers.origin || '').trim();
    if (!reqOrigin) {
      return callback(null, { origin: true, credentials: true });
    }
    try {
      const parsedOrigin = new URL(reqOrigin);
      const normalizedOrigin = parsedOrigin.origin.toLowerCase();
      if (allowedOriginSet.has(normalizedOrigin)) {
        return callback(null, { origin: true, credentials: true });
      }
      const reqHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
        .split(',')[0]
        .trim()
        .toLowerCase();
      if (reqHost && parsedOrigin.host.toLowerCase() === reqHost) {
        return callback(null, { origin: true, credentials: true });
      }
      if (
        process.env.NODE_ENV !== 'production' &&
        (parsedOrigin.hostname === 'localhost' || parsedOrigin.hostname === '127.0.0.1')
      ) {
        return callback(null, { origin: true, credentials: true });
      }
    } catch {}
    return callback(null, { origin: false });
  }));

  // Strict 8KB body-size guard on /moreinfo gateway API routes before global 50MB parser
  const sendGatewayDisguised404Json = (res: express.Response) =>
    res
      .status(404)
      .set({
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate, private, max-age=0',
        'CDN-Cache-Control': 'no-store, private',
        'Cloudflare-CDN-Cache-Control': 'no-store, private',
        'Referrer-Policy': 'no-referrer',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet',
      })
      .send('{"error":"Not Found","status":404}');

  app.use('/api/v1/app', (req, res, next) => {
    const contentLength = Number(req.headers['content-length'] || 0);
    if (Number.isFinite(contentLength) && contentLength > 8192) {
      return sendGatewayDisguised404Json(res);
    }
    next();
  });
  app.use('/api/v1/app', express.json({ limit: '8kb' }));
  app.use('/api/v1/app', (err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && (err.type === 'entity.too.large' || err.status === 413 || err.status === 400)) {
      return sendGatewayDisguised404Json(res);
    }
    next(err);
  });

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // Runtime gate/vault secrets are ensured by ensureRuntimeSecrets() at startup.

  // Request logger
  app.use((req, res, next) => {
    if (req.originalUrl.startsWith('/api/')) {
      
    }
    next();
  });

  // Admin & GitHub sync routes anti-caching + server-side authentication guard
  app.use('/api/v1/admin', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('Surrogate-Control', 'no-store');
    next();
  }, requireAdminAuth);

  app.use('/api/github-sync', (req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    next();
  }, requireAdminAuth);

  // Single-hop 301 Permanent Redirect: enforce non-www, https:// (non-local in prod), collapsed slashes, and NO trailing slash (except root /)
  app.use((req, res, next) => {
    const rawHost = (req.headers['x-forwarded-host'] as string || req.get('host') || '').split(',')[0].trim().toLowerCase();
    const host = rawHost.split(':')[0];
    const isLocalHost = host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host.endsWith('.local');
    const port = rawHost.includes(':') ? `:${rawHost.split(':')[1]}` : '';

    const reqProto = (req.headers['x-forwarded-proto'] as string || req.protocol || 'https').split(',')[0].trim().toLowerCase();
    let targetProto = reqProto;
    if (configuredDomain) {
      try {
        const parsed = new URL(configuredDomain.startsWith('http') ? configuredDomain : `https://${configuredDomain}`);
        if (parsed.protocol) targetProto = parsed.protocol.replace(':', '').toLowerCase();
      } catch {
        // ignore
      }
    } else if (!isLocalHost && process.env.NODE_ENV === 'production') {
      targetProto = 'https';
    }

    const isWww = host.startsWith('www.');
    const bareHost = isWww ? host.replace(/^www\./, '') : host;
    const isProtoUpgrade = !isLocalHost && process.env.NODE_ENV === 'production' && reqProto !== targetProto && targetProto === 'https';

    const rawOriginalUrl = req.originalUrl || '/';
    const qIdx = rawOriginalUrl.indexOf('?');
    const rawPathPart = qIdx >= 0 ? rawOriginalUrl.slice(0, qIdx) : rawOriginalUrl;
    const rawQueryPart = qIdx >= 0 ? rawOriginalUrl.slice(qIdx) : '';
    const isSafeMethod = req.method === 'GET' || req.method === 'HEAD';
    const isApiOrInternal =
      rawPathPart.toLowerCase().startsWith('/api/') ||
      rawPathPart.startsWith('/@') ||
      rawPathPart.startsWith('/node_modules/') ||
      rawPathPart.startsWith('/assets/');

    const normalizedPath = !isApiOrInternal ? normalizePathname(rawPathPart) : rawPathPart;
    const lowerNormalized = normalizedPath.toLowerCase();
    let legacyTargetPath = normalizedPath;
    if (isSafeMethod && !isApiOrInternal) {
      if (lowerNormalized === '/developer' || lowerNormalized.startsWith('/developer/')) {
        legacyTargetPath = '/developers';
      } else if (lowerNormalized === '/faqs') {
        legacyTargetPath = '/faq';
      } else if (lowerNormalized === '/video') {
        legacyTargetPath = '/videos';
      } else if (lowerNormalized.startsWith('/video/')) {
        const legacyVideoSlug = normalizeUrlSlugSegment(normalizedPath.slice('/video/'.length));
        legacyTargetPath = legacyVideoSlug ? `/videos/${legacyVideoSlug}` : '/videos';
      } else if (lowerNormalized === '/blogs' || lowerNormalized.startsWith('/blogs/') || lowerNormalized === '/blog' || lowerNormalized.startsWith('/blog/')) {
        legacyTargetPath = '/';
      } else if (lowerNormalized.startsWith('/apps/') || lowerNormalized.startsWith('/game/') || lowerNormalized.startsWith('/apk/')) {
        const rawRest = normalizedPath.replace(/^\/(?:apps|game|apk)\//i, '');
        const cleanSeg = normalizeUrlSlugSegment(rawRest);
        legacyTargetPath = cleanSeg ? `/app/${cleanSeg}` : '/';
      } else if (lowerNormalized.startsWith('/categories/')) {
        const rawRest = normalizedPath.slice('/categories/'.length);
        const cleanSeg = categoryToSlug(rawRest);
        legacyTargetPath = cleanSeg ? `/category/${cleanSeg}` : '/categories';
      }
    }

    const needsPathClean = isSafeMethod && !isApiOrInternal && (hasNonCanonicalUrlPath(rawPathPart) || legacyTargetPath !== normalizedPath);
    const cleanPathPart = needsPathClean ? legacyTargetPath : rawPathPart;

    if (isWww || isProtoUpgrade || needsPathClean) {
      const targetUrl = `${targetProto}://${bareHost}${port}${cleanPathPart}${rawQueryPart}`;
      const isPrivateRedirect =
        cleanPathPart.toLowerCase().startsWith('/moreinfo') ||
        cleanPathPart.toLowerCase().startsWith('/admin') ||
        cleanPathPart.toLowerCase().startsWith('/login') ||
        cleanPathPart.toLowerCase().startsWith('/masterworld');
      if (isPrivateRedirect) {
        res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
        res.setHeader('Cache-Control', 'no-store, private, max-age=0');
      }
      if (isWww || isProtoUpgrade) {
        return res.redirect(301, targetUrl);
      }
      return res.redirect(301, `${cleanPathPart}${rawQueryPart}`);
    }
    next();
  });

  // Cloudflare Email Protection 301 redirect (eliminates crawler 404 broken links when emails are obfuscated)
  app.get(['/cdn-cgi/l/email-protection', '/cdn-cgi/l/email-protection/*'], (req, res) => {
    res.redirect(301, '/contact');
  });

  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // Ultra-lightweight keep-warm ping endpoint (0 database hits, keeps serverless microVM hot 24/7)
  app.get("/api/ping", (req, res) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.json({ status: "pong", region: "bom1", timestamp: new Date().toISOString() });
  });

  // Agentic Browsing & ARD (Agent Resource Discovery) endpoints
  const serveAiCatalog = (req: express.Request, res: express.Response) => {
    const catalogPath = path.join(process.cwd(), 'public', 'ai-catalog.json');
    if (fs.existsSync(catalogPath)) {
      res.setHeader('Content-Type', 'application/ai-catalog+json; charset=utf-8');
      res.setHeader('X-Robots-Tag', 'noindex');
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.sendFile(catalogPath);
    }
    res.status(404).json({ error: 'ai-catalog not found' });
  };
  app.get('/ai-catalog.json', serveAiCatalog);
  app.get('/.well-known/ai-catalog.json', serveAiCatalog);

  // Mount API & SEO Routes
  app.use(seoRouter);
  app.use(adminAuthRouter);
  app.use(communityRouter);
  app.use(reportRouter);
  app.use(githubSyncRouter);
  app.use(adminVaultRouter);
  app.use(securityRouter);
  app.use(publicApiRouter);
  app.use(uploadRouter);

  // Roadblocks
  ["/api/v1/user", "/api/v1/auth", "/api/v1/config"].forEach(pathway => {
    app.all(pathway, (req, res) => {
      res.status(404).send("Not Found");
    });
  });

  // Vite middleware for development or Static Assets for production
  // Initialize Vite concurrently while HTTP server binds PORT immediately so /api/health never times out on cold start.
  let viteDevServer: any = null;
  let viteReadyPromise: Promise<void> | null = null;
  if (process.env.NODE_ENV !== "production") {
    viteReadyPromise = (async () => {
      try {
        const { createServer: createViteServer } = await import("vite");
        viteDevServer = await createViteServer({
          server: {
            middlewareMode: true,
            hmr: false,
            ws: false,
            watch: {
              ignored: DEV_WATCH_IGNORED,
            },
          },
          appType: "custom",
        });
      } catch (e) {
        console.error("Failed to initialize Vite middleware:", e);
      } finally {
        viteReadyPromise = null;
      }
    })();

    app.use(async (req, res, next) => {
      try {
        if (viteReadyPromise) {
          await viteReadyPromise;
        }
        if (viteDevServer) {
          return viteDevServer.middlewares(req, res, next);
        }
        next();
      } catch (err) {
        next(err);
      }
    });
  }

  const getDistPath = (): string => {
    const pathsToTry = [
      path.join(process.cwd(), 'dist'),
      path.resolve(__dirname, 'dist'),
      path.resolve(__dirname, '..', 'dist'),
      __dirname
    ];
    for (const p of pathsToTry) {
      if (fs.existsSync(path.join(p, 'index.html'))) {
        return p;
      }
    }
    return path.join(process.cwd(), 'dist');
  };
  const distPath = getDistPath();

  // Hard-block server artifacts, sourcemaps, and dotfiles before static file serving (1:1 parity with Cloudflare Edge)
  app.use((req, res, next) => {
    const lowerUrlPath = String(req.path || req.originalUrl || '').split('?')[0].toLowerCase();
    if (
      lowerUrlPath === '/server.cjs' ||
      lowerUrlPath === '/server.cjs.map' ||
      lowerUrlPath.endsWith('.map') ||
      lowerUrlPath.startsWith('/.env') ||
      lowerUrlPath.startsWith('/.git')
    ) {
      return res.status(404).set({
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet',
        'X-Content-Type-Options': 'nosniff'
      }).send('Not Found');
    }
    next();
  });

  if (process.env.NODE_ENV === "production") {
    // 1. Direct streaming of pre-compressed Brotli & Gzip assets for maximum Pingdom & Lighthouse scores
    const assetsRoot = path.resolve(distPath, 'assets');
    app.get(/^\/assets\/(.+)$/, (req, res, next) => {
      const assetFile = String(req.params[0] || '');
      if (!assetFile || assetFile.includes('\0')) {
        return res.status(400).end();
      }
      const filePath = path.resolve(assetsRoot, assetFile);
      if (!filePath.startsWith(assetsRoot + path.sep)) {
        return res.status(400).end();
      }
      const acceptEncoding = (req.headers['accept-encoding'] as string || '').toLowerCase();
      const farFuture = new Date(Date.now() + 31536000000).toUTCString();

      const ext = path.extname(assetFile).toLowerCase();
      let mimeType = 'application/octet-stream';
      if (ext === '.js') mimeType = 'application/javascript; charset=utf-8';
      else if (ext === '.css') mimeType = 'text/css; charset=utf-8';
      else if (ext === '.json') mimeType = 'application/json; charset=utf-8';
      else if (ext === '.svg') mimeType = 'image/svg+xml';
      else if (ext === '.png') mimeType = 'image/png';
      else if (ext === '.webp') mimeType = 'image/webp';
      else if (ext === '.ico') mimeType = 'image/x-icon';

      if (acceptEncoding.includes('br') && fs.existsSync(`${filePath}.br`)) {
        res.set({
          'Content-Type': mimeType,
          'Content-Encoding': 'br',
          'Vary': 'Accept-Encoding',
          'Cache-Control': 'public, max-age=31536000, immutable',
          'Expires': farFuture
        });
        return fs.createReadStream(`${filePath}.br`).pipe(res);
      }

      if (acceptEncoding.includes('gzip') && fs.existsSync(`${filePath}.gz`)) {
        res.set({
          'Content-Type': mimeType,
          'Content-Encoding': 'gzip',
          'Vary': 'Accept-Encoding',
          'Cache-Control': 'public, max-age=31536000, immutable',
          'Expires': farFuture
        });
        return fs.createReadStream(`${filePath}.gz`).pipe(res);
      }

      next();
    });

    app.use('/assets', express.static(path.join(distPath, 'assets'), {
      maxAge: '1y',
      immutable: true,
      fallthrough: true,
      setHeaders: (res) => {
        const farFuture = new Date(Date.now() + 31536000000).toUTCString();
        res.setHeader('Expires', farFuture);
        res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        res.setHeader('Vary', 'Accept-Encoding');
      }
    }));

    app.use(express.static(distPath, {
      maxAge: '1y',
      etag: true,
      lastModified: true,
      index: false,
      redirect: false,
      setHeaders: (res, filePath) => {
        res.setHeader('Vary', 'Accept-Encoding');
        const normPath = filePath.replace(/\\/g, '/').toLowerCase();
        if (filePath.endsWith('.html')) {
          const isNoIndexStatic =
            normPath.includes('/moreinfo/') ||
            normPath.includes('/admin/') ||
            normPath.includes('/safety');
          if (isNoIndexStatic) {
            res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private, max-age=0');
            res.setHeader('CDN-Cache-Control', 'no-store, private');
            res.setHeader('Cloudflare-CDN-Cache-Control', 'no-store, private');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
            res.setHeader('CDN-Cache-Control', 'public, max-age=60, must-revalidate');
            res.setHeader('Cloudflare-CDN-Cache-Control', 'public, max-age=60, must-revalidate');
          }
          res.setHeader(
            'X-Robots-Tag',
            isNoIndexStatic
              ? 'noindex, nofollow, noarchive, nosnippet'
              : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
          );
        } else if (/\.(?:xml|xml\.gz)$/i.test(normPath)) {
          res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=60, must-revalidate');
          res.setHeader('CDN-Cache-Control', 'public, max-age=60, must-revalidate');
          res.setHeader('Cloudflare-CDN-Cache-Control', 'public, max-age=60, must-revalidate');
          res.setHeader('X-Robots-Tag', 'noindex, follow');
          res.setHeader('X-Content-Type-Options', 'nosniff');
          res.setHeader('Vary', 'Accept-Encoding');
        } else if (/(?:\/robots\.txt|\/llms\.txt|\/site\.webmanifest|\/ai-catalog\.json)$/i.test(normPath)) {
          res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300, must-revalidate');
          res.setHeader('X-Robots-Tag', 'noindex');
          res.setHeader('X-Content-Type-Options', 'nosniff');
        } else {
          const farFuture = new Date(Date.now() + 31536000000).toUTCString();
          res.setHeader('Expires', farFuture);
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      }
    }));
  }

  let cachedIndexHtml: string | null = null;

  app.get('*', async (req, res, next) => {
    if (req.originalUrl.match(/\.(php|env|yml|yaml|ini|conf|log|sql|tar|gz|zip|bak|git|rsa)$/i) || req.originalUrl.includes('/etc/') || req.originalUrl.includes('/proc/') || req.originalUrl.includes('../') || req.originalUrl.includes('/.aws/')) {
      return res.status(404).type('text/plain').send('Not found');
    }

    // Pass non-HTML requests in dev mode to next/vite middleware
    const reqPath = req.path || req.originalUrl.split('?')[0];
    if (process.env.NODE_ENV !== "production" && (
      req.originalUrl.includes('/@') || 
      req.originalUrl.includes('/node_modules/') || 
      reqPath.startsWith('/src/') ||
      reqPath.match(/\.(js|ts|tsx|jsx|css|json|png|jpg|jpeg|gif|svg|ico|webp|woff|woff2|ttf|eot|map)$/i)
    )) {
      return next();
    }

    // In production, if an API request or static asset request reaches this catch-all, return a proper 404 instead of 50KB+ HTML
    if (req.originalUrl.startsWith('/api/')) {
      return res.status(404).json({ error: 'API endpoint not found' });
    }

    if (req.originalUrl.startsWith('/assets/') || reqPath.match(/\.(js|css|json|png|jpg|jpeg|gif|svg|ico|webp|woff|woff2|ttf|eot|map|webmanifest|txt|xml)$/i)) {
      return res.status(404).type('text/plain').send('File not found');
    }

    const rawPath = req.originalUrl.split('?')[0];
    const pathLower = rawPath.toLowerCase();

    // 1. Bot, Headless & Desktop Shield: Serve clean disguised 404 HTML on /moreinfo (1:1 parity with Cloudflare Edge)
    const isGatewayPath = pathLower === '/moreinfo' || pathLower.startsWith('/moreinfo/');

    const userAgent = String(req.headers['user-agent'] || '');
    const uaLower = userAgent.toLowerCase();
    const chMobile = String(req.headers['sec-ch-ua-mobile'] || '').trim();
    const chPlat = String(req.headers['sec-ch-ua-platform'] || '').trim().replace(/^"|"$/g, '').toLowerCase();
    const isIpadDesktopMode = /macintosh/.test(uaLower) && /mobile\//.test(uaLower) && /safari\//.test(uaLower);
    const isBotCrawler = /googlebot|bingbot|slurp|duckduckbot|baiduspider|yandexbot|sogou|exabot|facebot|facebookexternalhit|ia_archiver|semrushbot|ahrefsbot|mj12bot|dotbot|bytespider|applebot|gptbot|chatgpt-user|claudebot|perplexitybot|ccbot|petalbot|criteobot|\bbot\b|crawler|spider|scraper|headlesschrome|puppeteer|playwright|selenium|phantomjs|webdriver|curl\/|wget\/|python|scrapy|httpx|aiohttp/i.test(userAgent);
    const isDesktopOrDesktopMode =
      chMobile === '?0' ||
      /^(windows|chrome os|chromium os|linux)$/.test(chPlat) ||
      (chPlat === 'macos' && !isIpadDesktopMode) ||
      /windows nt|win64|wow64|cros|x11;\s*linux\s+(x86_64|i[3-6]86)|linux\s+(x86_64|i[3-6]86)/.test(uaLower) ||
      (/macintosh/.test(uaLower) && !isIpadDesktopMode) ||
      (!/android|iphone|ipad|ipod/.test(uaLower) && !isIpadDesktopMode);

    if (isGatewayPath && (isBotCrawler || isDesktopOrDesktopMode)) {
      const disguised404Html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>404 — Page Not Found</title><meta name="robots" content="noindex,nofollow,noarchive,nosnippet"><style>body{margin:0;font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;background:#fafafa;color:#18181b;text-align:center;padding:24px}.box{max-width:380px}.badge{width:64px;height:64px;border-radius:16px;background:#f4f4f5;color:#71717a;display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:20px;margin-bottom:20px}h1{font-size:22px;margin:0 0 8px}p{font-size:14px;color:#71717a;margin:0 0 24px;line-height:1.5}a{display:inline-block;padding:10px 24px;background:#2563eb;color:#fff;text-decoration:none;border-radius:14px;font-weight:600;font-size:14px}</style></head><body><div class="box"><div class="badge">404</div><h1>404 — Page Not Found</h1><p>The page you are looking for does not exist or is unavailable.</p><a href="/">Home</a></div></body></html>`;
      return res.status(404).set({
        'Content-Type': 'text/html; charset=utf-8',
        'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet',
        'Cache-Control': 'no-store, no-cache, must-revalidate, private, max-age=0',
        'CDN-Cache-Control': 'no-store, private',
        'Cloudflare-CDN-Cache-Control': 'no-store, private',
        'Referrer-Policy': 'no-referrer',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'Pragma': 'no-cache',
        'Expires': '0'
      }).send(disguised404Html);
    }

    // 2. Canonicalize trailing slashes & duplicate slashes (e.g. /app/sample-app/ -> /app/sample-app) except root
    if (hasNonCanonicalUrlPath(rawPath)) {
      const query = req.originalUrl.includes('?') ? '?' + req.originalUrl.split('?')[1] : '';
      return res.redirect(301, normalizePathname(rawPath) + query);
    }

    // 2.1 Permanent 301 Redirect old blog paths to home
    if (pathLower === '/blogs' || pathLower === '/blog' || pathLower.startsWith('/blogs/') || pathLower.startsWith('/blog/')) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive, nosnippet');
      return res.redirect(301, '/');
    }

    // 2.2 Canonical 301 Redirect /developer and /developer/* directly to /developers (eliminates 301 -> 404 chain)
    if (pathLower === '/developer' || pathLower.startsWith('/developer/')) {
      const query = req.originalUrl.includes('?') ? '?' + req.originalUrl.split('?')[1] : '';
      return res.redirect(301, '/developers' + query);
    }

    // 2.3 Canonical 301 Redirect /faqs to /faq, /video/* to /videos/*, and legacy app prefixes (/apps/, /game/, /apk/) to /app/
    if (pathLower === '/faqs') {
      const query = req.originalUrl.includes('?') ? '?' + req.originalUrl.split('?')[1] : '';
      return res.redirect(301, '/faq' + query);
    }
    if (pathLower === '/video') {
      const query = req.originalUrl.includes('?') ? '?' + req.originalUrl.split('?')[1] : '';
      return res.redirect(301, '/videos' + query);
    }
    if (pathLower.startsWith('/video/')) {
      const rest = normalizeUrlSlugSegment(rawPath.substring('/video/'.length));
      const query = req.originalUrl.includes('?') ? '?' + req.originalUrl.split('?')[1] : '';
      return res.redirect(301, (rest ? `/videos/${rest}` : '/videos') + query);
    }
    if (pathLower.startsWith('/apps/') || pathLower.startsWith('/game/') || pathLower.startsWith('/apk/')) {
      const rest = normalizeUrlSlugSegment(rawPath.replace(/^\/(apps|game|apk)\//i, ''));
      const query = req.originalUrl.includes('?') ? '?' + req.originalUrl.split('?')[1] : '';
      if (rest) {
        return res.redirect(301, `/app/${rest}${query}`);
      }
    }
    if (pathLower.startsWith('/categories/')) {
      const rawCatRest = rawPath.substring('/categories/'.length).replace(/^\/+|\/+$/g, '');
      let decodedCatRest = rawCatRest;
      try { decodedCatRest = decodeURIComponent(rawCatRest); } catch {}
      const cleanCatSlug = categoryToSlug(decodedCatRest);
      const query = req.originalUrl.includes('?') ? '?' + req.originalUrl.split('?')[1] : '';
      return res.redirect(301, (cleanCatSlug ? `/category/${cleanCatSlug}` : '/categories') + query);
    }
    if (pathLower.startsWith('/category/')) {
      const rawCatRest = rawPath.substring('/category/'.length).replace(/^\/+|\/+$/g, '');
      let decodedCatRest = rawCatRest;
      try { decodedCatRest = decodeURIComponent(rawCatRest); } catch {}
      const cleanCatSlug = categoryToSlug(decodedCatRest);
      if (cleanCatSlug && cleanCatSlug !== rawCatRest) {
        const query = req.originalUrl.includes('?') ? '?' + req.originalUrl.split('?')[1] : '';
        return res.redirect(301, `/category/${cleanCatSlug}${query}`);
      }
    }

    // 2.4 Canonical 301 Redirect for fuzzy/alias/uppercase /app/:slug URLs (e.g. /app/instagram-apk -> /app/instagram)
    if (pathLower.startsWith('/app/')) {
      const requestedAppSlug = rawPath.substring('/app/'.length).replace(/^\/+|\/+$/g, '');
      if (requestedAppSlug && !requestedAppSlug.includes('/')) {
        try {
          const storeData = await fetchStoreData();
          const resolvedApp = resolveAppSlug(requestedAppSlug, storeData.apps || []);
          const canonicalSlug = resolvedApp ? normalizeUrlSlugSegment(String(resolvedApp.slug || resolvedApp.id || '')) : '';
          if (canonicalSlug && canonicalSlug !== requestedAppSlug) {
            const query = req.originalUrl.includes('?') ? '?' + req.originalUrl.split('?')[1] : '';
            return res.redirect(301, `/app/${canonicalSlug}${query}`);
          }
        } catch (_) {}
      }
    }

    // 3. Handle root-level single slugs (e.g. /sample-app -> 301 to canonical /app/sample-app)
    const cleanSegment = rawPath.replace(/^\/+|\/+$/g, '').toLowerCase();
    const knownTopLevelRoutes = new Set([
      '',
      'new-apps',
      'news',
      'videos',
      'developers',
      'developer',
      'about',
      'contact',
      'privacy',
      'terms',
      'disclaimer',
      'notice',
      'ethics',
      'responsibility',
      'report-removal',
      'faq',
      'faqs',
      'safety',
      'safety-status',
      'moreinfo',
      'category',
      'categories',
      'sitemap.xml',
      'sitemap_index.xml',
      'sitemap-index.xml',
      'sitemapindex.xml',
      'sitemap-apps.xml',
      'sitemap_apps.xml',
      'sitemap-app.xml',
      'sitemap_app.xml',
      'sitemap-categories.xml',
      'sitemap_categories.xml',
      'sitemap-category.xml',
      'sitemap_category.xml',
      'sitemap-static.xml',
      'sitemap_static.xml',
      'sitemap-pages.xml',
      'sitemap_pages.xml',
      'sitemap-news.xml',
      'sitemap_news.xml',
      'sitemap-posts.xml',
      'sitemap_posts.xml',
      'sitemap-videos.xml',
      'sitemap_videos.xml',
      'sitemap-developers.xml',
      'sitemap_developers.xml',
      'robots.txt',
      'rss.xml',
      'opensearch.xml',
      'site.webmanifest',
      'favicon.ico',
      'wp-admin',
      'dashboard',
      'panel',
      'login',
      'masterworld'
    ]);

    if (
      cleanSegment &&
      !cleanSegment.includes('/') &&
      !knownTopLevelRoutes.has(cleanSegment) &&
      !pathLower.startsWith('/app/') &&
      !pathLower.startsWith('/category/') &&
      !pathLower.startsWith('/categories/') &&
      !pathLower.startsWith('/moreinfo/') &&
      !pathLower.startsWith('/news/') &&
      !pathLower.startsWith('/videos/') &&
      !pathLower.startsWith('/admin')
    ) {
      try {
        const query = req.originalUrl.includes('?') ? '?' + req.originalUrl.split('?')[1] : '';
        const storeData = await fetchStoreData();
        const publicApps = (storeData.apps || []).filter((a: any) => a && a.sync_to_public !== false);
        const resolvedApp = resolveAppSlug(cleanSegment, publicApps);
        if (resolvedApp && (resolvedApp.slug || resolvedApp.id)) {
          const cleanSlug = normalizeUrlSlugSegment(String(resolvedApp.slug || resolvedApp.id));
          if (cleanSlug) return res.redirect(301, `/app/${cleanSlug}${query}`);
        }

        const newsItem = (storeData.news || []).find((n: any) => n && n.sync_to_public !== false && n.slug?.toLowerCase() === cleanSegment);
        if (newsItem && newsItem.slug) {
          const cleanSlug = normalizeUrlSlugSegment(String(newsItem.slug));
          if (cleanSlug) return res.redirect(301, `/news/${cleanSlug}${query}`);
        }

        const videoItem = (storeData.videos || []).find(
          (v: any) =>
            v &&
            v.sync_to_public !== false &&
            v.sync_to_public !== 'false' &&
            v.is_published !== false &&
            v.is_draft !== true &&
            v.slug?.toLowerCase() === cleanSegment
        );
        if (videoItem && videoItem.slug) {
          const cleanSlug = normalizeUrlSlugSegment(String(videoItem.slug));
          if (cleanSlug) return res.redirect(301, `/videos/${cleanSlug}${query}`);
        }
      } catch (err) {
        console.warn('[SERVER REDIRECT] Error resolving slug:', err);
      }
    }

    // 1. Dedicated handling for Admin SPA routes: deliver clean SPA HTML with zero public website SSR
    const envAdminPath = (process.env.ADMIN_PATH || process.env.VITE_ADMIN_PATH || 'admin').toLowerCase().trim();
    const isAdminRoute = pathLower.startsWith('/admin') ||
      pathLower.startsWith('/masterworld') ||
      pathLower.startsWith('/' + envAdminPath) ||
      pathLower === '/login' ||
      pathLower.startsWith('/login/');

    if (isAdminRoute) {
      let adminTemplate = '';
      const spaTemplatePath = path.join(distPath, 'template.html');
      const indexSpaPath = path.join(distPath, 'index.spa.html');

      if (process.env.NODE_ENV !== "production") {
        adminTemplate = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf-8');
      } else if (fs.existsSync(spaTemplatePath)) {
        adminTemplate = fs.readFileSync(spaTemplatePath, 'utf-8');
      } else if (fs.existsSync(indexSpaPath)) {
        adminTemplate = fs.readFileSync(indexSpaPath, 'utf-8');
      } else if (fs.existsSync(path.join(distPath, 'index.html'))) {
        adminTemplate = cleanRootContainer(fs.readFileSync(path.join(distPath, 'index.html'), 'utf-8'));
      } else {
        adminTemplate = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf-8');
      }

      if (viteDevServer) {
        try {
          adminTemplate = await viteDevServer.transformIndexHtml(req.originalUrl, adminTemplate);
          if (!adminTemplate.includes('__vite_plugin_react_preamble_installed__') && !adminTemplate.includes('@react-refresh')) {
            const fallbackScript = `<script type="module">
              try {
                const RefreshRuntime = (await import('/@react-refresh')).default;
                RefreshRuntime.injectIntoGlobalHook(window);
                window.$RefreshReg$ = () => {};
                window.$RefreshSig$ = () => (type) => type;
                window.__vite_plugin_react_preamble_installed__ = true;
              } catch (e) {
                window.$RefreshReg$ = window.$RefreshReg$ || function() {};
                window.$RefreshSig$ = window.$RefreshSig$ || function() { return function(type) { return type; }; };
                window.__vite_plugin_react_preamble_installed__ = true;
              }
            </script>`;
            if (adminTemplate.includes('<head>')) {
              adminTemplate = adminTemplate.replace('<head>', '<head>' + fallbackScript);
            } else {
              adminTemplate = fallbackScript + adminTemplate;
            }
          }
        } catch (_) {}
      }

      adminTemplate = cleanRootContainer(adminTemplate);
      const siteName = (process.env.VITE_SITE_NAME || '').trim();
      const adminTitle = siteName ? `Admin Portal - ${siteName}` : 'Admin Portal';
      adminTemplate = adminTemplate
        .replace(/<title>[\s\S]*?<\/title>/gi, `<title>${adminTitle}</title>`)
        .replace(/<meta\s+[^>]*name=["']robots["'][^>]*\/?>/gi, '')
        .replace('</head>', '<meta name="robots" content="noindex, nofollow" />\n</head>');

      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
      return res.send(adminTemplate);
    }

    // 2. Resolve clean base template for dynamic SSR injection (never pass pre-rendered content as template)
    let template = '';
    const isGatewayReqPath = pathLower === '/moreinfo' || pathLower.startsWith('/moreinfo/');
    const gatewayTemplatePath = path.join(distPath, 'gateway.html');
    const spaTemplatePath = path.join(distPath, 'template.html');
    const indexSpaPath = path.join(distPath, 'index.spa.html');

    if (process.env.NODE_ENV !== "production") {
      template = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf-8');
    } else if (isGatewayReqPath && fs.existsSync(gatewayTemplatePath)) {
      template = fs.readFileSync(gatewayTemplatePath, 'utf-8');
    } else if (fs.existsSync(spaTemplatePath)) {
      template = fs.readFileSync(spaTemplatePath, 'utf-8');
    } else if (fs.existsSync(indexSpaPath)) {
      template = fs.readFileSync(indexSpaPath, 'utf-8');
    } else if (fs.existsSync(path.join(distPath, 'index.html'))) {
      template = cleanRootContainer(fs.readFileSync(path.join(distPath, 'index.html'), 'utf-8'));
    } else {
      template = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf-8');
    }

    // Guarantee <div id="root"></div> is 100% empty
    template = cleanRootContainer(template);

    try {

      if (viteDevServer) {
        try {
          template = await viteDevServer.transformIndexHtml(req.originalUrl, template);
          // Inject a bulletproof fallback for React Refresh to prevent blank screen crashes
          // if the /@react-refresh virtual module fails to load due to middleware ordering.
          if (!template.includes('__vite_plugin_react_preamble_installed__') && !template.includes('@react-refresh')) {
            const fallbackScript = `<script type="module">
              try {
                const RefreshRuntime = (await import('/@react-refresh')).default;
                RefreshRuntime.injectIntoGlobalHook(window);
                window.$RefreshReg$ = () => {};
                window.$RefreshSig$ = () => (type) => type;
                window.__vite_plugin_react_preamble_installed__ = true;
              } catch (e) {
                window.$RefreshReg$ = window.$RefreshReg$ || function() {};
                window.$RefreshSig$ = window.$RefreshSig$ || function() { return function(type) { return type; }; };
                window.__vite_plugin_react_preamble_installed__ = true;
              }
            </script>`;
            if (template.includes('<head>')) {
              template = template.replace('<head>', '<head>' + fallbackScript);
            } else {
              template = fallbackScript + template;
            }
          }
        } catch (e) {
          console.warn("Vite transformIndexHtml failed:", e);
        }
      }

      const protocol = (req.headers["x-forwarded-proto"] as string) || req.protocol || "https";
      let cleanHost = "localhost:3000";
      if (configuredDomain) {
        try {
          cleanHost = new URL(configuredDomain).host;
        } catch {
          cleanHost = configuredDomain.replace(/^https?:\/\//, '');
        }
      } else {
        const hostHeader = req.headers["x-forwarded-host"] || req.get("host") || "localhost:3000";
        cleanHost = String(hostHeader).split(',')[0].trim();
      }
      if (cleanHost.toLowerCase().startsWith('www.')) {
        cleanHost = cleanHost.replace(/^www\./i, '');
      }
      const isLocalHostUrl = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::|$)/i.test(cleanHost);
      const rawProto = String(protocol).split(',')[0].trim().toLowerCase();
      const proto = isLocalHostUrl ? rawProto : (process.env.NODE_ENV === 'production' ? 'https' : rawProto);
      const hostUrl = normalizeNonWwwDomain(`${proto}://${cleanHost}`);
      const userAgent = req.headers['user-agent'] || '';

      const seoResult = await injectSeoTags(template, req.originalUrl, hostUrl, userAgent);
      const isNotFound = typeof seoResult === 'object' && seoResult ? seoResult.isNotFound : false;
      const canonicalUrl = typeof seoResult === 'object' && seoResult ? seoResult.canonicalUrl : undefined;

      // Real 404 response for missing slugs to eliminate Googlebot Soft 404 violations
      // Exclude /moreinfo routes so client SPA can hydrate and auto-sync newly added apps
      const reqPath = (req.originalUrl || '').split('?')[0].split('#')[0];
      const isGatewayRoute = reqPath.startsWith('/moreinfo');

      if (isNotFound && !isGatewayRoute) {
        const notFoundHtml = `<!doctype html>
<html lang="en-IN">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>404 - Page Not Found</title>
    <meta name="robots" content="noindex, nofollow, noarchive, nosnippet" />
    <meta name="description" content="The requested page could not be found." />
    <style>
      body{margin:0;font-family:system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#090d16;color:#f8fafc;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px;box-sizing:border-box}
      .card{max-width:480px;width:100%;text-align:center;padding:40px 24px;border-radius:24px;background:#111726;border:1px solid rgba(255,255,255,0.08);box-shadow:0 20px 40px rgba(0,0,0,0.4)}
      h1{margin:0 0 12px;font-size:3.5rem;font-weight:900;background:linear-gradient(135deg,#38bdf8,#818cf8);-webkit-background-clip:text;-webkit-text-fill-color:transparent}
      p{margin:0 0 24px;color:#94a3b8;font-size:1rem;line-height:1.6}
      a{display:inline-block;padding:12px 24px;background:#2563eb;color:#fff;border-radius:12px;text-decoration:none;font-weight:700;font-size:0.95rem;transition:background 0.2s}
      a:hover{background:#1d4ed8}
    </style>
  </head>
  <body>
    <div class="card">
      <h1>404</h1>
      <p>The application or article you requested does not exist or may have been moved.</p>
      <a href="/">Return to Home</a>
    </div>
  </body>
</html>`;
        return res.status(404).set({
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
          'Pragma': 'no-cache',
          'Expires': '0',
          'X-Robots-Tag': 'noindex, nofollow, noarchive, nosnippet'
        }).send(notFoundHtml);
      }

      let html = typeof seoResult === 'string' ? seoResult : (seoResult.html || template);
      const statusCode = 200;

      let cacheControl = 'public, max-age=0, must-revalidate';
      const reqUrlLower = req.originalUrl.toLowerCase().split('?')[0].replace(/\/+$/, '') || '/';
      const isMoreInfoRoute = reqUrlLower === '/moreinfo' || reqUrlLower.startsWith('/moreinfo/');

      if (isMoreInfoRoute && !html.includes('__CF_EDGE_TURNSTILE_SITE_KEY__')) {
        const runtimeSiteKey = getEnvOnlyTurnstileSiteKey(
          process.env as Record<string, string | undefined>
        );
        if (runtimeSiteKey) {
          const siteKeyScript = `<script>window.__CF_EDGE_TURNSTILE_SITE_KEY__=${JSON.stringify(runtimeSiteKey)};</script>`;
          html = html.includes('</head>')
            ? html.replace('</head>', `${siteKeyScript}</head>`)
            : `${siteKeyScript}${html}`;
        }
      }

      const isDisallowedRoute = isNotFound ||
        reqUrlLower.startsWith('/moreinfo/') ||
        reqUrlLower.startsWith('/moreinfo') ||
        reqUrlLower.startsWith('/admin') ||
        reqUrlLower.startsWith('/login') ||
        reqUrlLower.startsWith('/masterworld') ||
        reqUrlLower === '/safety' ||
        reqUrlLower === '/safety-status';

      if (isDisallowedRoute) {
        cacheControl = 'no-store, no-cache, must-revalidate, private, max-age=0';
      }

      const isIndexable = !isDisallowedRoute;

      const robotsHeader = isIndexable
        ? 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
        : 'noindex, nofollow, noarchive, nosnippet';

      const edgeCacheDirective = isDisallowedRoute
        ? 'no-store, private'
        : 'public, max-age=60, must-revalidate';

      const responseHeaders: Record<string, string> = {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': cacheControl,
        'CDN-Cache-Control': edgeCacheDirective,
        'Cloudflare-CDN-Cache-Control': edgeCacheDirective,
        'X-Robots-Tag': robotsHeader,
        'X-Content-Type-Options': 'nosniff',
        'Referrer-Policy': isDisallowedRoute ? 'no-referrer' : 'strict-origin-when-cross-origin',
        'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
        'Vary': isGatewayPath ? 'Accept-Encoding, User-Agent' : 'Accept-Encoding',
      };

      const links: string[] = [];
      if (canonicalUrl && !isDisallowedRoute) {
        links.push(`<${canonicalUrl}>; rel="canonical"`);
      }
      if (links.length > 0) {
        responseHeaders['Link'] = links.join(', ');
      }
      if (isNotFound || isDisallowedRoute) {
        responseHeaders['Pragma'] = 'no-cache';
        responseHeaders['Expires'] = '0';
      }
      if (isDisallowedRoute) {
        responseHeaders['X-Frame-Options'] = 'DENY';
      }
      if (isGatewayPath) {
        responseHeaders['Cross-Origin-Resource-Policy'] = 'same-origin';
      }

      res.status(statusCode).set(responseHeaders).send(html);
    } catch (e) {
      console.error("SEO fallback error in catch-all, serving file as-is:", e);
      const isPrivateFallback =
        isGatewayPath ||
        pathLower.startsWith('/admin') ||
        pathLower.startsWith('/login') ||
        pathLower.startsWith('/masterworld');
      res.status(200).set({
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache, no-store, must-revalidate, private, max-age=0',
        'CDN-Cache-Control': isPrivateFallback ? 'no-store, private' : 'no-store',
        'X-Robots-Tag': isPrivateFallback ? 'noindex, nofollow, noarchive, nosnippet' : 'index, follow',
        ...(isPrivateFallback ? { 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff' } : {})
      }).sendFile(path.join(process.cwd(), 'index.html'));
    }
  });

  // Global Express Error Handler
  app.use((err: any, req: any, res: any, next: any) => {
    
if (err.status !== 404 && err.statusCode !== 404) {
  console.error(`[EXPRESS GLOBAL ERROR] ${req.method} ${req.originalUrl}:`, err);
}
    try {
      const logFile = path.join(process.cwd(), 'server_requests.log');
      fs.appendFile(logFile, `[${new Date().toISOString()}] ERROR in ${req.method} ${req.originalUrl}: ${err.message || err}\n`, 'utf8', () => {});
    } catch (e) {}

    if (res.headersSent) {
      return next(err);
    }

    if (req.originalUrl.startsWith('/api/')) {
      return res.status(500).json({ error: "Internal server error" });
    }

    res.status(500).send("<h1>500 Internal Server Error</h1><p>An unexpected error occurred.</p>");
  });

  let activeServer: any = null;
  let isShuttingDown = false;
  let listenRetries = 0;
  const MAX_LISTEN_RETRIES = 5;

  const shutdown = async () => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    const forceExitTimer = setTimeout(() => process.exit(0), 2000);
    forceExitTimer.unref?.();
    try {
      if (activeServer) {
        activeServer.closeAllConnections?.();
        await new Promise<void>((resolve) => activeServer.close(() => resolve()));
      }
    } catch (_) {}
    try {
      if (viteDevServer?.close) {
        await viteDevServer.close();
      }
    } catch (_) {}
    clearTimeout(forceExitTimer);
    process.exit(0);
  };

  process.once('SIGTERM', () => { void shutdown(); });
  process.once('SIGINT', () => { void shutdown(); });

  const bindServer = () => {
    const server = app.listen(PORT, HOST, () => {
      console.log(`Server running on http://localhost:${PORT}`);
      fetchStoreData()
        .then(() => {
          console.log("Local store cache warmed up successfully from backup files.");
        })
        .catch(e => {
          console.warn("Local store cache warming failed:", e);
        });
    });
    activeServer = server;

    server.on('error', (err: any) => {
      if (err.code === 'EADDRINUSE') {
        if (!isShuttingDown && listenRetries < MAX_LISTEN_RETRIES) {
          listenRetries += 1;
          console.warn(`[SERVER WARN] Port ${PORT} busy during startup; retrying (${listenRetries}/${MAX_LISTEN_RETRIES})...`);
          setTimeout(() => {
            if (!isShuttingDown) bindServer();
          }, 400);
          return;
        }
        console.error(`[SERVER ERROR] Port ${PORT} is already in use. Exiting.`);
        process.exit(1);
      } else {
        console.error('[SERVER ERROR]', err);
        process.exit(1);
      }
    });
  };

  bindServer();
}

process.on('uncaughtException', (err) => {
  console.error('[SERVER UNCAUGHT EXCEPTION]:', err);
});

process.on('unhandledRejection', (reason) => {
  console.warn('[SERVER UNHANDLED REJECTION]:', reason);
});

startServer();
