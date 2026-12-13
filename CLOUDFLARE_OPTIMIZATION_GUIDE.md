# Cloudflare Free Tier Master Setup, Speed & Security Playbook

> **Single Source of Truth for Production Deployment ($0/month Cloudflare Free Tier)**
>
> This playbook is built directly from the live architecture of this repository (`vite.config.ts`, `scripts/prerender.ts`, `scripts/compress-dist.ts`, `functions/_middleware.js`, `functions/api/[[catchall]].js`, `public/_headers`, `public/_redirects`, and `src/server/security/gateCore.ts`).
>
> Follow every section in order to achieve:
> - **Sub-50ms Global TTFB & 95–100 Core Web Vitals** (LCP, FCP, CLS = 0, Speed Index).
> - **Zero DOM Flicker & Zero Hydration Mismatch** (strictly disabling Cloudflare features that break React 19).
> - **Agency-Grade SEO & Google Search Favicon Hygiene** (clean `www` → non-`www` 301s, `X-Robots-Tag: noindex, follow` on XML sitemaps, `noindex` on `*.pages.dev`, 48px-multiple brand favicons).
> - **Defense-in-Depth Security on Free Tier** (all 5 Free WAF Custom Rules, 1 Free Rate Limiting Rule, Unlimited Turnstile, 7-Gate `/moreinfo` vault protection, Upstash Redis replay protection, and Free Cloudflare Zero Trust Access for your Admin Dashboard).

---

## Table of Contents

1. [How This Platform Is Built & Deployed (Architecture Map)](#1-how-this-platform-is-built--deployed-architecture-map)
2. [Cloudflare Free Tier Quotas & Limits Reference](#2-cloudflare-free-tier-quotas--limits-reference)
3. [Cloudflare Pages Setup: Public Project & Admin Project](#3-cloudflare-pages-setup-public-project--admin-project)
4. [Complete Environment Variables & Secrets Matrix](#4-complete-environment-variables--secrets-matrix)
5. [DNS & Canonical Domain Setup](#5-dns--canonical-domain-setup)
6. [SSL/TLS & Transport Security (Grade A+)](#6-ssltls--transport-security-grade-a)
7. [Speed, Caching & Core Web Vitals (What to Turn ON vs STRICTLY OFF)](#7-speed-caching--core-web-vitals-what-to-turn-on-vs-strictly-off)
8. [Edge Rules: Single Redirect Rules & Cache Rules](#8-edge-rules-single-redirect-rules--cache-rules)
9. [Enterprise Security on Free Tier: 5 WAF Rules, 1 Rate Limit & Zero Trust Admin Lock](#9-enterprise-security-on-free-tier-5-waf-rules-1-rate-limit--zero-trust-admin-lock)
10. [Cloudflare Turnstile Setup (Free & Unlimited)](#10-cloudflare-turnstile-setup-free--unlimited)
11. [Upstash Redis Free Tier Setup (Atomic Nonce Burn & Rate Limiting)](#11-upstash-redis-free-tier-setup-atomic-nonce-burn--rate-limiting)
12. [SEO, Sitemaps & Google Search Favicon Protocol](#12-seo-sitemaps--google-search-favicon-protocol)
13. [Cache Purging, Maintenance & Post-Deploy Verification Commands](#13-cache-purging-maintenance--post-deploy-verification-commands)
14. [Master 15-Step Launch Checklist](#14-master-15-step-launch-checklist)

---

## 1. How This Platform Is Built & Deployed (Architecture Map)

Understanding **how your repository actually builds and executes** prevents misconfigurations where Cloudflare fights your own code.

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│                 DUAL-REPO AUTOMATED SPLIT ARCHITECTURE                       │
├──────────────────────────────────────┬───────────────────────────────────────┤
│   PROJECT 1: PUBLIC SITE (Dex)       │   PROJECT 2: ADMIN SITE (Masterworld) │
│   Git Repo: <owner>/public           │   Git Repo: <owner>/admin             │
│   Domain:   yourdomain.com           │   Domain:   admin.yourdomain.com      │
│             www.yourdomain.com (301) │   Lock:     Cloudflare Zero Trust OTP │
├──────────────────────────────────────┼───────────────────────────────────────┤
│   Data Sources:                      │   Data Sources:                       │
│   • Pre-rendered staticData.json     │   • Database A: Master Catalog        │
│   • Encrypted secureVault.ts (RAM)   │     (Firebase — ADMIN ONLY)           │
│   • Database B: Community Reviews    │   • Database B: Community Reviews     │
│     (Firebase — Reviews & Reports)   │   • Cloudinary API (Uploads)          │
│   • Upstash Redis (Nonce Burn)       │   • Gemini API (AI Review Studio)     │
│   • NEVER touches Database A         │   • GitHub PAT (One-Click Split-Sync) │
└──────────────────────────────────────┴───────────────────────────────────────┘
```

### Exact Build Pipeline on Cloudflare Pages (`CF_PAGES=1`)

When you push to `main` (or trigger Split-Sync from Admin), Cloudflare Pages runs `npm run build` (`package.json`):

1. **Secret Leak Pre-Check (`scripts/check-secrets.ts`)**: Fails the build if any private secret was accidentally hardcoded into source files.
2. **Vite Production Bundle (`vite build`)**: Compiles React 19 + Tailwind CSS v4 into immutable, content-hashed bundles inside `dist/assets/*`.
3. **Static SEO Pre-Render (`scripts/prerender.ts`)**:
   - Generates full static HTML files for `/`, `/app/:slug`, `/category/:slug`, `/categories`, `/new-apps`, `/news/*`, `/videos/*`, `/developers`, `/faq`, all footer legal pages (`/privacy`, `/terms`, `/disclaimer`, `/about`, `/contact`, `/ethics`, `/notice`, `/responsibility`, `/report-removal`), `404.html`, and `template.html`.
   - Prunes unused CSS and injects compact critical CSS + trimmed `window.__INITIAL_DATA__` (zero HTML/CSS mismatch, zero DOM flicker).
   - Generates `sitemap.xml`, `sitemap-apps.xml`, `sitemap-categories.xml`, `sitemap-news.xml`, `sitemap-videos.xml`, `sitemap-static.xml`, `sitemap-developers.xml` (plus `.xml.gz` compressed versions), `robots.txt`, `opensearch.xml`, `site.webmanifest`, and 48px-multiple brand favicons.
4. **Cloudflare-Aware Compression (`scripts/compress-dist.ts`)**:
   - Automatically detects `CF_PAGES=1` and **skips generating redundant `.gz`/`.br` sibling files**, because Cloudflare's edge applies Brotli and Gzip natively on the fly. This cuts deployed file count by **3x**, speeds up deployment uploads, and keeps you safely below Cloudflare Pages' **20,000-file limit**.
5. **Cloudflare-Aware Server Isolation (`package.json`)**:
   - Automatically detects `CF_PAGES=1` and **skips building `dist/server.cjs` (+ `.map`) and Vercel `api/index.js`**, so Node.js server artifacts are **never** uploaded into Cloudflare's static `dist/` directory.

### Built-In Edge Layer (Automatically Deployed From Your Repo)

Cloudflare Pages automatically deploys four edge files on every build:

| File | Role at Cloudflare Edge |
| :--- | :--- |
| `functions/_middleware.js` | 1. Permanent `301` redirect `www.` → non-`www` HTTPS.<br>2. Hard-blocks `/server.cjs`, `/server.cjs.map`, `/.env`, `/.git*` with `404`.<br>3. Enforces `X-Robots-Tag: noindex, nofollow, noarchive` on `*.pages.dev` preview URLs.<br>4. Serves & caches exact-size brand favicons (`/favicon.ico`, `48x48`, `96x96`, `144x144`, `192x192`, `180x180`) + self-heals `data:,` icons.<br>5. Enforces mobile-only 404 edge gate on `/moreinfo/*` & injects runtime `VITE_TURNSTILE_SITE_KEY` at 0ms.<br>6. Enforces `X-Robots-Tag: noindex, follow` on all `*.xml` / `*.xml.gz` sitemaps & rewrites canonical hostnames dynamically. |
| `functions/api/[[catchall]].js` | Serverless Edge API handling `POST /api/v1/app/session-init`, `POST /api/v1/app/session-clearance` (7-Gate mobile clearance + AES-256-GCM RAM decryption), `/api/v1/public/community/*`, `/api/v1/public/reports`, and admin endpoints (Admin project only). |
| `public/_headers` | Applies 36 edge header rules (well within Cloudflare's 100-rule `_headers` limit): 1-year immutable `/assets/*`, 24h edge / 1h browser icons, `s-maxage=60` fresh HTML & sitemaps, `X-Robots-Tag: noindex, follow` on XML sitemaps, strict `no-store` + `noindex` on `/moreinfo`, `/admin`, `/masterworld`, `/login`, `/safety*`, plus HSTS and Content-Security-Policy (CSP). |
| `public/_redirects` | Permanent 301 canonical route normalizations (`/apps/*` → `/app/:splat`, `/categories/*` → `/category/:splat`, `/faqs` → `/faq`, etc.) and 200 SPA rewrites for `/moreinfo` & `/moreinfo/*`. |

---

## 2. Cloudflare Free Tier Quotas & Limits Reference

Every rule in this playbook is engineered to fit strictly inside the **$0/month Free Tier**:

| Resource / Feature | Free Tier Quota | How This Playbook Uses It |
| :--- | :--- | :--- |
| **Bandwidth & Static Assets** | **Unlimited** | Prerendered HTML, CSS, JS, sitemaps, and icons served free globally. |
| **Pages Builds** | **500 builds / month** | Plenty for daily catalog updates + Split-Sync deploys. |
| **Pages Files per Deployment** | **20,000 files max** (25 MB/file) | `compress-dist.ts` skips `.br`/`.gz` siblings on `CF_PAGES=1`, keeping file count ~3x smaller. |
| **Pages Functions Requests** | **100,000 requests / day** | Edge WAF blocks bots/scanners BEFORE functions run; static `/assets/*` bypass Functions automatically. |
| **WAF Custom Rules** | **5 rules** | All 5 rules mapped cleanly in Section 9A. |
| **Rate Limiting Rules** | **1 rule** (10s window, IP-based, 10s block) | Dedicated to `/api/v1/app/session-*` & `/api/v1/public/community/*` (Section 9B). |
| **Single Redirect Rules** | **10 rules** | Uses 2 rules (`www` → non-`www` 301, `/index.html` → `/` 301). |
| **Cache Rules** | **10 rules** | Uses 4 priority-ordered rules (Section 8B). |
| **Smart Tiered Caching** | **Free (Included)** | Enabled in Section 7 to reach 95–99% edge cache hit ratio. |
| **Cloudflare Turnstile** | **Unlimited free validations** | Protects `/moreinfo` clearance & review submissions. |
| **Cloudflare Zero Trust Access** | **Free up to 50 users** | Protects `admin.yourdomain.com` with Email OTP / Google SSO. |
| **`_headers` File Rules** | **100 rules max** (2,000 chars/line) | Currently 36 rules (64 rules of headroom). |

---

## 3. Cloudflare Pages Setup: Public Project & Admin Project

You will create **TWO separate Cloudflare Pages projects** inside your Cloudflare account (**Workers & Pages** → **Create** → **Pages** → **Connect to Git**).

### Project 1: Public Website (Connected to `<owner>/public`)

| Setting | Exact Value |
| :--- | :--- |
| **Project name** | `yourbrand-public` *(any clean lowercase name)* |
| **Production branch** | `main` |
| **Framework preset** | `None` |
| **Build command** | `npm run build` |
| **Build output directory** | `dist` |
| **Root directory** | *(leave blank)* |
| **Node.js Version** | Add Environment Variable `NODE_VERSION` = `22` |
| **Custom Domains** | Add **BOTH** `yourdomain.com` **AND** `www.yourdomain.com` |

> **Why add BOTH `yourdomain.com` AND `www.yourdomain.com` as Custom Domains?**
> Adding `www.yourdomain.com` instructs Cloudflare to issue a valid SSL certificate for `www.` and bind it to your Pages project. Then your Single Redirect Rule (Section 8A) permanently 301-redirects `https://www.yourdomain.com/*` → `https://yourdomain.com/*` in ~5ms with zero SSL mismatch errors.

### Project 2: Admin Control Portal (Connected to `<owner>/admin`)

| Setting | Exact Value |
| :--- | :--- |
| **Project name** | `yourbrand-admin` |
| **Production branch** | `main` |
| **Framework preset** | `None` |
| **Build command** | `npm run build` |
| **Build output directory** | `dist` |
| **Root directory** | *(leave blank)* |
| **Node.js Version** | Add Environment Variable `NODE_VERSION` = `22` |
| **Custom Domain** | Add **ONLY** `admin.yourdomain.com` *(NEVER attach apex `yourdomain.com` here!)* |

> **Critical Compatibility Check (Both Projects)**:
> Under **Settings → Runtime → Compatibility flags**, ensure `nodejs_compat` is NOT required unless you add Node built-ins; all code in `functions/_middleware.js` and `functions/api/[[catchall]].js` uses standard Web APIs (`fetch`, `crypto.subtle`, `URL`, `Headers`, `Response`). Set **Compatibility date** to the latest recommended date.

---

## 4. Complete Environment Variables & Secrets Matrix

Go to **Workers & Pages → [Project] → Settings → Variables and Secrets**.
Add variables for **Production** (and **Preview** if you test preview deployments).

### Four Golden Rules (Avoid 99% of Deployment Bugs)

1. **`AES_KEY` MUST be identical** on **both** Public and Admin projects, stored as **Secret (Encrypted)**, and generated via `openssl rand -hex 32` (64 hex chars). Never prefix it with `VITE_` on the Public project.
2. **`VITE_TURNSTILE_SITE_KEY` MUST be Plaintext** (24 chars, starts with `0x4...`) so Vite can embed it at build time and `_middleware.js` can inject it at runtime. **`TURNSTILE_SECRET_KEY` MUST be Secret (Encrypted)** (35 chars, starts with `0x4...`).
3. **Never copy Database A (`VITE_FIREBASE_*` or `FIREBASE_SERVICE_ACCOUNT_KEY`) to the Public project.** The Public site uses **ONLY Database B** (`VITE_COMMUNITY_FIREBASE_*`).
4. **Never include `https://` or trailing slashes in `ALLOWED_HOSTNAMES`**, and **never include `*.pages.dev` in `ALLOWED_HOSTNAMES`** on Production.

---

### Table 4A: Public Project Environment Variables (`yourdomain.com`)

| Variable Name | Type in CF Pages | Required? | Exact Value / Format |
| :--- | :--- | :--- | :--- |
| `NODE_VERSION` | **Plaintext** | **REQUIRED** | `22` |
| `NODE_ENV` | **Plaintext** | **REQUIRED** | `production` |
| `PUBLIC_DOMAIN` | **Plaintext** | **REQUIRED** | `https://yourdomain.com` *(no trailing slash, non-www)* |
| `VITE_PUBLIC_DOMAIN` | **Plaintext** | **REQUIRED** | `https://yourdomain.com` |
| `ALLOWED_HOSTNAMES` | **Plaintext** | **REQUIRED** | `yourdomain.com,www.yourdomain.com` |
| `STRICT_HOST_CHECK` | **Plaintext** | Recommended | `1` *(blocks spoofed Host headers on `/api/v1/app/session-*`)* |
| `VITE_TURNSTILE_SITE_KEY` | **Plaintext** | **REQUIRED** | `0x4...` *(24-char Site Key from Turnstile)* |
| `TURNSTILE_SITE_KEY` | **Plaintext** | **REQUIRED** | Same `0x4...` 24-char Site Key *(Edge runtime alias)* |
| `TURNSTILE_SECRET_KEY` | **Secret (Encrypt)** | **REQUIRED** | `0x4...` *(35-char Secret Key from Turnstile)* |
| `AES_KEY` | **Secret (Encrypt)** | **REQUIRED** | 64-char hex (`openssl rand -hex 32`) — **MUST match Admin** |
| `NONCE_HMAC_SECRET` | **Secret (Encrypt)** | **REQUIRED** | 64-char hex (`openssl rand -hex 32`) — unique random secret |
| `DID_HMAC_SECRET` | **Secret (Encrypt)** | **REQUIRED** | 64-char hex (`openssl rand -hex 32`) — unique random secret |
| `UPSTASH_REDIS_REST_URL` | **Secret (Encrypt)** | **STRONGLY REC.** | `https://xxxx.upstash.io` *(cross-POP atomic nonce burn)* |
| `UPSTASH_REDIS_REST_TOKEN` | **Secret (Encrypt)** | **STRONGLY REC.** | Upstash REST Bearer token |
| `VITE_COMMUNITY_FIREBASE_PROJECT_ID` | **Plaintext** | **REQUIRED** | Database B Project ID |
| `VITE_COMMUNITY_FIREBASE_API_KEY` | **Plaintext** | **REQUIRED** | Database B Web API Key |
| `VITE_COMMUNITY_FIREBASE_AUTH_DOMAIN` | **Plaintext** | **REQUIRED** | `<db-b-project>.firebaseapp.com` |
| `VITE_COMMUNITY_FIREBASE_STORAGE_BUCKET` | **Plaintext** | Optional | `<db-b-project>.firebasestorage.app` |
| `VITE_COMMUNITY_FIREBASE_MESSAGING_SENDER_ID` | **Plaintext** | Optional | Numeric sender ID |
| `VITE_COMMUNITY_FIREBASE_APP_ID` | **Plaintext** | **REQUIRED** | Database B Web App ID |
| `VITE_COMMUNITY_FIREBASE_DATABASE_ID` | **Plaintext** | Optional | `(default)` |
| `COMMUNITY_FIREBASE_SERVICE_ACCOUNT_KEY` | **Secret (Encrypt)** | Optional | Single-line minified JSON (if server-side review writes enabled) |
| `VITE_SITE_NAME` | **Plaintext** | Optional | Fallback brand name *(Admin settings override automatically)* |
| `VITE_SITE_LOGO_URL` | **Plaintext** | Optional | Fallback Cloudinary logo URL *(Admin settings override)* |
| `VITE_SITE_FAVICON_URL` | **Plaintext** | Optional | Fallback Cloudinary favicon URL *(Admin settings override)* |
| `APP_DAILY_ISSUE_CAP` | **Plaintext** | Optional | `0` (unlimited) or integer cap per app per UTC day |

---

### Table 4B: Admin Project Environment Variables (`admin.yourdomain.com`)

| Variable Name | Type in CF Pages | Required? | Exact Value / Format |
| :--- | :--- | :--- | :--- |
| `NODE_VERSION` | **Plaintext** | **REQUIRED** | `22` |
| `NODE_ENV` | **Plaintext** | **REQUIRED** | `production` |
| `PUBLIC_DOMAIN` | **Plaintext** | **REQUIRED** | `https://yourdomain.com` *(canonical public site URL for sync/sitemaps)* |
| `VITE_PUBLIC_DOMAIN` | **Plaintext** | **REQUIRED** | `https://yourdomain.com` |
| `VITE_ADMIN_PATH` | **Plaintext** | **REQUIRED** | `masterworld` *(or your custom secret admin slug)* |
| `ADMIN_EMAIL` | **Secret (Encrypt)** | **REQUIRED** | Your administrator login email |
| `ADMIN_PASSWORD` | **Secret (Encrypt)** | **REQUIRED** | Strong 20+ char unique password *(or `ADMIN_PASSWORD_HASH`)* |
| `ADMIN_JWT_SECRET` | **Secret (Encrypt)** | **REQUIRED** | 64-char hex (`openssl rand -hex 32`) |
| `ADMIN_TOTP_SECRET` | **Secret (Encrypt)** | **STRONGLY REC.** | Base32 2FA secret for Google Authenticator / Aegis |
| `AES_KEY` | **Secret (Encrypt)** | **REQUIRED** | **EXACT SAME** 64-char hex key as Public project |
| `VITE_FIREBASE_PROJECT_ID` | **Plaintext** | **REQUIRED** | **Database A** (Master Catalog) Project ID |
| `VITE_FIREBASE_API_KEY` | **Plaintext** | **REQUIRED** | **Database A** Web API Key |
| `VITE_FIREBASE_AUTH_DOMAIN` | **Plaintext** | **REQUIRED** | **Database A** Auth Domain |
| `VITE_FIREBASE_STORAGE_BUCKET` | **Plaintext** | Optional | **Database A** Storage Bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | **Plaintext** | Optional | **Database A** Messaging Sender ID |
| `VITE_FIREBASE_APP_ID` | **Plaintext** | **REQUIRED** | **Database A** Web App ID |
| `VITE_FIREBASE_DATABASE_ID` | **Plaintext** | Optional | `(default)` |
| `FIREBASE_SERVICE_ACCOUNT_KEY` | **Secret (Encrypt)** | **REQUIRED** | Single-line minified JSON from **Database A** Service Accounts |
| `VITE_COMMUNITY_FIREBASE_*` | **Plaintext** | **REQUIRED** | Same **Database B** credentials as Public project (for Reviews Moderation tab) |
| `COMMUNITY_FIREBASE_SERVICE_ACCOUNT_KEY` | **Secret (Encrypt)** | Optional | Single-line minified JSON from **Database B** Service Accounts |
| `CLOUDINARY_CLOUD_NAME` | **Plaintext** | **REQUIRED** | Cloudinary Cloud Name |
| `VITE_CLOUDINARY_CLOUD_NAME` | **Plaintext** | **REQUIRED** | Same Cloudinary Cloud Name |
| `CLOUDINARY_API_KEY` | **Secret (Encrypt)** | **REQUIRED** | Cloudinary API Key |
| `CLOUDINARY_API_SECRET` | **Secret (Encrypt)** | **REQUIRED** | Cloudinary API Secret |
| `VITE_CLOUDINARY_UPLOAD_PRESET` | **Plaintext** | **REQUIRED** | `uploads` *(or your Cloudinary upload preset)* |
| `CLOUDINARY_UPLOAD_FOLDER` | **Plaintext** | Optional | `app_uploads` |
| `GITHUB_TOKEN` | **Secret (Encrypt)** | **REQUIRED** | GitHub PAT with `repo` scope for Split-Sync |
| `GITHUB_OWNER` / `VITE_GITHUB_OWNER` | **Plaintext** | **REQUIRED** | Your GitHub username or org |
| `GITHUB_PUBLIC_REPO` / `VITE_GITHUB_PUBLIC_REPO` | **Plaintext** | **REQUIRED** | Public repo name (e.g., `public`) |
| `GITHUB_ADMIN_REPO` | **Plaintext** | Optional | Admin repo name (e.g., `admin`) |
| `GITHUB_BRANCH` | **Plaintext** | Optional | `main` |
| `GEMINI_API_KEY` | **Secret (Encrypt)** | Optional | Google AI Studio key (only if using AI Review Studio) |
| `VITE_TURNSTILE_SITE_KEY` & `TURNSTILE_SECRET_KEY` | Plaintext / Secret | Optional | If testing Turnstile diagnostics from Admin |

> **Important**: Whenever you add or change any `VITE_*` variable in Cloudflare Pages, you **MUST trigger a new deployment** (`Retry deployment` or push a commit) because Vite bakes `VITE_*` variables into the static bundle at build time. Non-`VITE_` runtime variables take effect on the next deploy as well.

---

## 5. DNS & Canonical Domain Setup

Navigate to **DNS → Records** in your Cloudflare zone (`yourdomain.com`).

When you attach custom domains inside Cloudflare Pages (Section 3), Cloudflare automatically creates the CNAME records. Verify they look **exactly** like this:

| Type | Name | Content / Target | Proxy Status | TTL |
| :--- | :--- | :--- | :--- | :--- |
| **CNAME** | `@` *(apex)* | `yourbrand-public.pages.dev` | **Proxied (Orange Cloud)** | Auto |
| **CNAME** | `www` | `yourbrand-public.pages.dev` | **Proxied (Orange Cloud)** | Auto |
| **CNAME** | `admin` | `yourbrand-admin.pages.dev` | **Proxied (Orange Cloud)** | Auto |

> **CRITICAL**: All three records **MUST** be **Proxied (Orange Cloud)**. If any record is **DNS Only (Grey Cloud)**, Cloudflare WAF, Cache Rules, Redirect Rules, Rate Limiting, and Zero Trust Access are completely bypassed.

### Additional Free DNS Hardening (**DNS → Settings**)

| Setting | Recommended Value | Why |
| :--- | :--- | :--- |
| **DNSSEC** | **Enable DNSSEC** | Prevents DNS hijacking / cache poisoning. Copy the generated DS record into your domain registrar. |
| **CNAME Flattening** | **Flatten CNAME at apex** (default) | Allows `@` apex CNAME to `*.pages.dev` with zero DNS lookup penalty. |
| **Email Anti-Spoofing (if you don't send email from apex)** | Add TXT `@` = `v=spf1 -all` and TXT `_dmarc` = `v=DMARC1; p=reject;` | Prevents spammers from spoofing your domain name in phishing emails. |

---

## 6. SSL/TLS & Transport Security (Grade A+)

### A. **SSL/TLS → Overview**
- Set Encryption Mode to: **`Full (strict)`**
  - *Never use `Flexible` (causes infinite redirect loops and leaves origin traffic unencrypted).*
  - *Turn OFF "Automatic SSL/TLS" downgrade if you want guaranteed `Full (strict)` lock-in.*

### B. **SSL/TLS → Edge Certificates**

| Setting | Exact Value | Impact |
| :--- | :--- | :--- |
| **Always Use HTTPS** | **ON** | Instantly 301-redirects all `http://` requests to `https://` at the edge. |
| **HTTP Strict Transport Security (HSTS)** | **ON** *(see note below)* | Forces browsers to use HTTPS directly with zero HTTP round-trip. |
| **Minimum TLS Version** | **TLS 1.2** | Blocks obsolete TLS 1.0/1.1; matches `gateCore.ts` Gate G1 transport floor. |
| **Opportunistic Encryption** | **ON** | Speeds up initial secure negotiation. |
| **TLS 1.3** | **ON** | 1-RTT cryptographic handshake — measurably improves FCP & TTFB on mobile 4G/5G. |
| **Automatic HTTPS Rewrites** | **ON** | Safely upgrades any legacy `http://` image references to `https://`. |
| **Certificate Transparency Monitoring** | **ON** | Free email alert if anyone ever issues an unauthorized SSL certificate for your domain. |

> **Safe HSTS Rollout**: Click **Enable HSTS**, set **Max Age** = `6 months (15552000)` initially, **Apply HSTS policy to subdomains** = **ON** (only after confirming `admin.yourdomain.com` and all subdomains work over HTTPS), **No-Sniff Header** = **ON**, **Preload** = **OFF** initially (turn ON only when you are 100% certain you will never serve plain HTTP on any subdomain). Once verified for 1 week, raise Max Age to `12 months (31536000)` to match `public/_headers`.

---

## 7. Speed, Caching & Core Web Vitals (What to Turn ON vs STRICTLY OFF)

This section is the #1 source of accidental DOM flickering, CLS, and broken React hydration on Cloudflare. Match these toggles **100% exactly**.

### A. Settings to Turn **ON** (Maximum Speed on Free Tier)

| Cloudflare Menu Path | Setting | Value | Why It Matters |
| :--- | :--- | :--- | :--- |
| **Speed → Optimization → Protocol Optimization** | **HTTP/3 (with QUIC)** | **ON** | Eliminates TCP head-of-line blocking on mobile 4G/5G networks. |
| **Speed → Optimization → Protocol Optimization** | **0-RTT Connection Resumption** | **ON** | Zero-round-trip reconnect for returning visitors. |
| **Speed → Optimization → Content Optimization** | **Brotli** | **ON** | 15–20% smaller payloads than Gzip for HTML, CSS, JS, JSON, XML. |
| **Speed → Optimization → Content Optimization** | **Early Hints** | **ON** | Sends HTTP `103 Early Hints` for `<link rel="preload">` assets (LCP logo & CSS) while response streams. |
| **Caching → Tiered Cache** | **Smart Tiered Caching Topology** | **ON** | **FREE!** Routes regional edge misses through Cloudflare's optimal upper-tier POP instead of hitting origin — lifts cache hit ratio to 95–99%. |
| **Caching → Configuration** | **Caching Level** | **Standard** | Caches static resources cleanly without ignoring query strings like `?q=`. |
| **Caching → Configuration** | **Browser Cache TTL** | **Respect Existing Headers** | Honors exact TTLs from `public/_headers` (`1 year` for `/assets/*`, `0/must-revalidate` for fresh HTML). |
| **Caching → Configuration** | **Crawler Hints** | **ON** | Free real-time IndexNow notifications to Bing, Yandex, and search partners. |
| **Caching → Configuration** | **Always Online** | **ON** | Internet Archive fallback if an origin ever drops. |
| **Network** | **HTTP/2** | **ON** | Default modern multiplexed transport. |
| **Network** | **IPv6 Compatibility** | **ON** | Required for Indian mobile carriers (Jio is IPv6-first!). |
| **Network** | **WebSockets** | **ON** | Safe default. |
| **Network** | **gRPC** | **OFF** | Not used by this app. |

### B. Settings That MUST Be **STRICTLY OFF** (CRITICAL — Prevents Bugs!)

| Cloudflare Menu Path | Setting | Required Value | What Breaks If You Turn It ON |
| :--- | :--- | :--- | :--- |
| **Speed → Optimization → Content Optimization** | **Rocket Loader** | **STRICTLY OFF** | Rewrites `<script>` tags to `text/rocketscript`, breaking **React 19 hydration**, causing severe **DOM flicker / blank-screen flashes**, breaking **Cloudflare Turnstile** widget rendering, and spiking **CLS / TBT**. |
| **Scrape Shield** | **Email Address Obfuscation** | **STRICTLY OFF** | Injects `/cdn-cgi/scripts/.../email-decode.min.js` into HTML around email addresses on `/contact` and legal footer pages. This triggers **React 19 hydration mismatches** (DOM flickering!), fails our strict **Content-Security-Policy (CSP)**, and adds unused render-blocking JS. |
| **Scrape Shield** | **Hotlink Protection** | **STRICTLY OFF** | Can block **Google-Favicon**, **Googlebot-Image**, WhatsApp, Telegram, and Twitter link previews from fetching `/favicon-48x48.png`, `/logo.png`, and `og:image`. |
| **Scrape Shield** | **Server-Side Excludes (SSE)** | **OFF** | Legacy HTML comment rewriter; unnecessary and can cause mismatched HTML between crawlers and users. |
| **Speed → Optimization** *(legacy UI if present)* | **Auto Minify (HTML/CSS/JS)** | **OFF** | Deprecated by Cloudflare; Vite + `scripts/prerender.ts` already minify and prune HTML/CSS/JS cleanly at build time. |
| **Caching → Configuration** | **Development Mode** | **OFF** | Only for temporary 3-hour debugging; disables all edge caching while on. |
| **Speed → Optimization** *(Paid Pro+)* | **Polish / Mirage / Fonts** | *Not needed* | Your codebase already runs automatic Cloudinary `f_auto,q_auto,w_<width>` optimization + build-time critical CSS. |

---

## 8. Edge Rules: Single Redirect Rules & Cache Rules

### A. Single Redirect Rules (**Rules → Redirect Rules** — Uses 2 of 10 Free Rules)

#### Redirect Rule 1: `WWW to Non-WWW (301 Permanent)`
- **When incoming requests match**: Custom filter expression
  ```text
  starts_with(http.host, "www.")
  ```
- **Then — URL redirect**:
  - **Type**: `Dynamic`
  - **Expression**:
    ```text
    concat("https://", substring(http.host, 4), http.request.uri.path)
    ```
  - **Status code**: `301`
  - **Preserve query string**: **Checked (ON)**
- Click **Deploy**.

#### Redirect Rule 2: `Canonicalize /index.html to / (301 Permanent)`
- **When incoming requests match**: Custom filter expression
  ```text
  (http.request.uri.path eq "/index.html") and (http.host ne "admin.yourdomain.com")
  ```
- **Then — URL redirect**:
  - **Type**: `Dynamic`
  - **Expression**:
    ```text
    concat("https://", http.host, "/")
    ```
  - **Status code**: `301`
  - **Preserve query string**: **Checked (ON)**
- Click **Deploy**.

> **Note on `*.pages.dev` Preview Subdomains**: Your `functions/_middleware.js` automatically injects `X-Robots-Tag: noindex, nofollow, noarchive` on every `*.pages.dev` HTML response so Google can NEVER index your Cloudflare Pages preview URL or create duplicate content.

---

### B. Cache Rules (**Caching → Cache Rules** — Uses 4 of 10 Free Rules)

> **Order matters!** Place these rules in the exact order #1 → #4 below.

#### Cache Rule 1 (Priority 1 — CRITICAL): `Bypass Cache for Gateway, Admin & APIs`
- **Custom filter expression**:
  ```text
  (starts_with(http.request.uri.path, "/moreinfo")) or (starts_with(http.request.uri.path, "/api/")) or (starts_with(http.request.uri.path, "/admin")) or (starts_with(http.request.uri.path, "/masterworld")) or (starts_with(http.request.uri.path, "/login")) or (http.request.uri.path eq "/safety") or (http.request.uri.path eq "/safety-status") or (http.host eq "admin.yourdomain.com")
  ```
- **Cache eligibility**: **Bypass cache**
- Click **Deploy**.

#### Cache Rule 2 (Priority 2): `Immutable Vite Bundles (/assets/*)`
- **Custom filter expression**:
  ```text
  (starts_with(http.request.uri.path, "/assets/"))
  ```
- **Cache eligibility**: **Eligible for cache**
- **Edge TTL**: **Ignore cache-control header and use this TTL** → `1 year` *(safe because Vite embeds a unique content hash in every filename inside `/assets/*`)*
- **Browser TTL**: **Respect origin** (`public, max-age=31536000, immutable` from `public/_headers`)
- Click **Deploy**.

#### Cache Rule 3 (Priority 3): `Brand Icons & Web Manifest (Fast Admin Updates)`
- **Custom filter expression**:
  ```text
  (http.request.uri.path eq "/favicon.ico") or (starts_with(http.request.uri.path, "/favicon-")) or (starts_with(http.request.uri.path, "/android-chrome-")) or (starts_with(http.request.uri.path, "/apple-touch-icon")) or (http.request.uri.path eq "/logo.png") or (http.request.uri.path eq "/site.webmanifest")
  ```
- **Cache eligibility**: **Eligible for cache**
- **Edge TTL**: **Use cache-control header if present, bypass cache if not** *(respects `s-maxage=86400` from `_headers`/`_middleware.js`)*
- **Browser TTL**: **Respect origin** (`max-age=3600` — ensures logo changes propagate cleanly to Google-Favicon & users instead of being stuck for 30+ days)
- **Serve stale content while updating**: **ON**
- Click **Deploy**.

#### Cache Rule 4 (Priority 4): `Public Prerendered HTML, Sitemaps & Robots (Fresh + SWR)`
- **Custom filter expression**:
  ```text
  (http.request.uri.path eq "/") or (starts_with(http.request.uri.path, "/app/")) or (starts_with(http.request.uri.path, "/news")) or (starts_with(http.request.uri.path, "/videos")) or (starts_with(http.request.uri.path, "/category/")) or (http.request.uri.path eq "/categories") or (http.request.uri.path eq "/new-apps") or (http.request.uri.path eq "/developers") or (http.request.uri.path in {"/about" "/contact" "/privacy" "/terms" "/disclaimer" "/notice" "/ethics" "/responsibility" "/report-removal" "/faq" "/robots.txt" "/llms.txt"}) or (ends_with(http.request.uri.path, ".xml")) or (ends_with(http.request.uri.path, ".xml.gz"))
  ```
- **Cache eligibility**: **Eligible for cache**
- **Edge TTL**: **Use cache-control header if present, bypass cache if not** *(respects `s-maxage=60, must-revalidate` from `_headers`/`_middleware.js` so new apps, reviews, and `X-Robots-Tag: noindex, follow` headers update within 60 seconds)*
- **Browser TTL**: **Respect origin** (`max-age=0, must-revalidate`)
- **Serve stale content while updating**: **ON**
- Click **Deploy**.

---

## 9. Enterprise Security on Free Tier: 5 WAF Rules, 1 Rate Limit & Zero Trust Admin Lock

Every request blocked at Cloudflare WAF costs **0 Pages Function invocations**, **0 Upstash Redis commands**, and **0 Firebase reads**.

### A. The 5 Free WAF Custom Rules (**Security → WAF → Custom rules**)

> **Replace `yourdomain.com` and `admin.yourdomain.com`** with your actual domain names. Put the rules in this exact order (#1 through #5).

#### WAF Rule 1 (Priority 1 — SEO Protection): `Allow Verified Search Crawlers on Public Pages & Icons`
- **Expression**:
  ```text
  (cf.client.bot) and (not starts_with(http.request.uri.path, "/moreinfo")) and (not starts_with(http.request.uri.path, "/api/v1/app/session-")) and (not starts_with(http.request.uri.path, "/api/v1/admin")) and (http.host ne "admin.yourdomain.com")
  ```
- **Action**: **Skip** → Check **All remaining custom rules**
- **Why**: Guarantees Googlebot, Googlebot-Image, Google-Favicon, Bingbot, and Applebot NEVER hit a false-positive challenge on your public pages, XML sitemaps, or brand favicons.

#### WAF Rule 2 (Priority 2 — `/moreinfo` Edge Shield): `Strict Mobile-Only 404 Gate for MoreInfo & Session APIs`
- **Expression**:
  ```text
  (starts_with(http.request.uri.path, "/moreinfo") or starts_with(http.request.uri.path, "/api/v1/app/session-")) and ((starts_with(http.request.uri.path, "/api/v1/app/session-") and http.request.method ne "POST") or not (http.user_agent contains "Android" or http.user_agent contains "iPhone" or http.user_agent contains "iPad" or http.user_agent contains "iPod") or http.user_agent contains "Windows" or http.user_agent contains "Macintosh" or http.user_agent contains "X11" or http.user_agent contains "CrOS" or http.user_agent contains "HeadlessChrome" or http.user_agent contains "Playwright" or http.user_agent contains "Puppeteer" or http.user_agent contains "python" or http.user_agent contains "curl/")
  ```
- **Action**: **Block** → **With custom response**:
  - **Response code**: `404`
  - **Content-Type**: `application/json`
  - **Response body**: `{"error":"Not Found","status":404}`
- **Why**: Drops desktop browsers, crawlers, `curl`, Python scrapers, and headless browsers at Cloudflare's edge with a disguised `404` before `functions/` or Upstash Redis are ever invoked (aligned with `MORE_INFO_SECURITY_ARCHITECTURE.md` §5.11).

#### WAF Rule 3 (Priority 3 — Scanner Noise Killer): `Block Vulnerability Scanners, Dotfiles & Server Probes`
- **Expression**:
  ```text
  (http.request.uri.path contains "/.env") or (http.request.uri.path contains "/.git") or (ends_with(http.request.uri.path, ".php")) or (ends_with(http.request.uri.path, ".map")) or (http.request.uri.path eq "/server.cjs") or (starts_with(http.request.uri.path, "/wp-admin")) or (starts_with(http.request.uri.path, "/wp-login")) or (http.request.uri.path eq "/xmlrpc.php")
  ```
- **Action**: **Block** *(or Custom `404` response `Not Found`)*
- **Why**: Stops automated WordPress/PHP/`.env`/`.git`/sourcemap scanners from burning your 100k/day free Pages Functions quota.

#### WAF Rule 4 (Priority 4 — Admin Surface Isolation): `Block Admin Routes on Public Hostname`
- **Expression**:
  ```text
  (http.host eq "yourdomain.com" or http.host eq "www.yourdomain.com") and (starts_with(http.request.uri.path, "/admin") or starts_with(http.request.uri.path, "/masterworld") or starts_with(http.request.uri.path, "/api/v1/admin"))
  ```
- **Action**: **Block** *(Custom `404` response)*
- **Why**: The Public repo contains zero admin code; blocking admin URL probes on the public domain at the edge keeps reconnaissance off your origin and saves function quota.

#### WAF Rule 5 (Priority 5 — Community Quota Shield): `Challenge Suspicious Review & Report POST Floods`
- **Expression**:
  ```text
  (http.request.method eq "POST") and (starts_with(http.request.uri.path, "/api/v1/public/community/") or starts_with(http.request.uri.path, "/api/v1/public/reports")) and (cf.threat_score gt 10 or not (http.request.headers["origin"][0] contains "yourdomain.com"))
  ```
- **Action**: **Managed Challenge**
- **Why**: Protects your Database B (Community Firebase) free tier write quota against off-origin POST spam and high-threat botnets while allowing real visitors seamlessly.

---

### B. The 1 Free Rate Limiting Rule (**Security → WAF → Rate limiting rules**)

Create your **1 Free Tier Rate Limiting Rule**:

| Field | Exact Setting |
| :--- | :--- |
| **Rule name** | `Edge Flood Limit: Session & Community APIs` |
| **Custom filter expression** | `(starts_with(http.request.uri.path, "/api/v1/app/session-") or starts_with(http.request.uri.path, "/api/v1/public/community/") or starts_with(http.request.uri.path, "/api/v1/public/reports"))` |
| **With the same characteristics** | `IP` *(Free Tier)* |
| **When rate exceeds** | `60` requests per `10 seconds` *(safely above Indian 4G/5G carrier-NAT peaks on Jio/Airtel/Vi while stopping automated bursts)* |
| **Then take action** | **Block** |
| **For duration** | `10 seconds` *(Free Tier max)* |
| **Custom response (optional)** | Code `404`, `application/json`, Body `{"error":"Not Found","status":404}` |

---

### C. Cloudflare Zero Trust Access (FREE up to 50 Users) — Lock `admin.yourdomain.com`

**This is the single strongest free security upgrade on Cloudflare.** Instead of exposing your Admin login page to the open internet, Cloudflare sits in front of `admin.yourdomain.com` and requires **Email One-Time PIN (OTP)** (or Google SSO) before a single byte of your Admin Dashboard is ever served.

1. In the main Cloudflare sidebar, click **Zero Trust** (activates free plan — no charge for ≤ 50 users).
2. Go to **Access → Applications → Add an application → Self-hosted**.
3. **Application Configuration**:
   - **Application name**: `Admin Control Portal`
   - **Session Duration**: `24 hours`
   - **Application domain**: Subdomain = `admin`, Domain = `yourdomain.com`, Path = *(blank = protects entire admin subdomain)*
4. **Policy**:
   - **Policy name**: `Authorized Owner Only`
   - **Action**: `Allow`
   - **Include**: Selector = `Emails` → Enter **only your exact admin email address(es)**.
5. **Authentication**: Enable **One-time PIN** (built-in, zero external setup) or connect Google OAuth.
6. Click **Save application**.
7. **Result**: Even if someone discovers `admin.yourdomain.com`, Cloudflare blocks them at the edge before your Admin app or APIs even load. Combined with your app's `ADMIN_PASSWORD` + `ADMIN_TOTP_SECRET` (2FA), your Admin portal has **triple-layer authentication** for $0/month.

---

### D. Bots & Global Security Settings (**Security → Settings** & **Security → Bots**)

| Menu Path | Setting | Exact Value | Notes |
| :--- | :--- | :--- | :--- |
| **Security → Bots** | **Bot Fight Mode** | **ON** | Stops simple automated bots globally. Verified search crawlers (Googlebot, Bingbot) are automatically exempted. Check **Security → Events** after 24h to confirm zero false blocks on Googlebot. |
| **Security → Bots** | **Block AI Scrapers and Crawlers** | **OFF** *(default)* | Leave OFF unless you explicitly choose to block AI bots; never allow it to block search indexing. |
| **Security → Settings** | **Security Level** | **Medium** *(or **Low**)* | Keeps public browsing frictionless on shared mobile carrier NAT IPs. |
| **Security → Settings** | **Challenge Passage** | **30 minutes** | Standard smooth browsing duration after a challenge. |
| **Security → Settings** | **Browser Integrity Check** | **ON** | Blocks malformed headers and stripped bot clients before they hit Functions. |

---

## 10. Cloudflare Turnstile Setup (Free & Unlimited)

Turnstile powers the hardware-committed anti-bot verification on `/moreinfo/:slug` (`ClearanceButton.tsx` + `gateCore.ts` Gate G6).

### Step-by-Step Setup

1. In the main Cloudflare Dashboard sidebar, click **Turnstile → Add widget**.
2. **Widget name**: `Public Mobile Verification`
3. **Hostname Management (CRITICAL)**:
   - Click **Add Hostnames** and add **ONLY bare hostnames**:
     - `yourdomain.com`
     - `www.yourdomain.com`
     - *(Optional, only if testing previews)* `yourbrand-public.pages.dev`
   - **NEVER** include `https://`, `http://`, or paths like `/moreinfo`.
4. **Widget Mode**: Select **Managed** *(recommended — solves invisibly for real mobile users and escalates to an interactive checkbox only on suspicious traffic)*.
5. **Pre-clearance**: **OFF**.
6. Click **Create**.
7. Copy keys using **"Click to copy"** (never manually retype or OCR from screenshots):
   - **Site Key** (24 characters, starts with `0x4...`) → add to Public Pages project as **Plaintext** under **both** `VITE_TURNSTILE_SITE_KEY` and `TURNSTILE_SITE_KEY`.
   - **Secret Key** (35 characters, starts with `0x4...`) → add to Public Pages project as **Secret (Encrypted)** under `TURNSTILE_SECRET_KEY`.
8. **Redeploy** the Public Pages project so `vite build` + `functions/_middleware.js` pick up the new keys.

### How the Codebase Integrates Turnstile Automatically
- `functions/_middleware.js` reads your Cloudflare Pages runtime `VITE_TURNSTILE_SITE_KEY` / `TURNSTILE_SITE_KEY` and injects `window.__CF_EDGE_TURNSTILE_SITE_KEY__` directly into `/moreinfo/*` HTML at 0ms.
- `ClearanceButton.tsx` renders the Turnstile widget with `action: 'mobile_clearance'` and `cData: "${appId}_${nonceId}_${hw}"` (binding the token to the phone's hardware fingerprint).
- `gateCore.ts` Gate G6 atomically burns the nonce and executes a server-to-server `POST https://challenges.cloudflare.com/turnstile/v0/siteverify` using `TURNSTILE_SECRET_KEY`, checking `success === true`, `action === 'mobile_clearance'`, `hostname`, and `cData` before decrypting the link in RAM.

---

## 11. Upstash Redis Free Tier Setup (Atomic Nonce Burn & Rate Limiting)

Cloudflare Pages Functions run across 330+ stateless global isolates. In-memory Maps only live inside one isolate; **Upstash Redis Free Tier** (10,000 REST commands/day, $0/month) gives `gateCore.ts` **global cross-POP atomic replay prevention** (`SET nonce:<nid> 1 EX 150 NX`), per-device quarantine, and burst rate limiting.

1. Create a free account at **[console.upstash.com](https://console.upstash.com/)**.
2. Click **Create Database** → Type: **Regional** (choose the region closest to your primary audience, e.g., `ap-south-1` Mumbai or `us-east-1`), Eviction: **OFF**.
3. Open the database → scroll to **REST API** → copy:
   - `UPSTASH_REDIS_REST_URL`
   - `UPSTASH_REDIS_REST_TOKEN`
4. Add both as **Secret (Encrypted)** variables in your **Public Cloudflare Pages project** (Section 4A), then redeploy.
5. `gateCore.ts` automatically pipelines Redis commands into a single HTTP request per gate group to conserve your 10,000/day free budget.

---

## 12. SEO, Sitemaps & Google Search Favicon Protocol

This platform already ships with agency-grade SEO architecture baked into the codebase. Here is how Cloudflare coordinates with it so Google indexes your pages cleanly and displays your brand logo in search results:

### A. Preventing XML Sitemaps From Appearing in Google Search
- **Never block sitemaps in `robots.txt`**: `public/robots.txt` explicitly allows `Googlebot` and `*` to crawl `/sitemap.xml` and `/sitemap-*.xml`.
- **De-index via HTTP Header**: `public/_headers`, `functions/_middleware.js`, and `seoRoutes.ts` all send:
  ```http
  X-Robots-Tag: noindex, follow
  ```
  on every `*.xml` and `*.xml.gz` response. Googlebot still reads every `<loc>` URL inside the sitemap, follows the links, and removes the raw XML file itself from search results.
- **In Google Search Console**:
  1. Go to **Sitemaps** → submit **ONLY** `https://yourdomain.com/sitemap.xml` (your master sitemap index automatically references all child sitemaps).
  2. If an old child sitemap (e.g., `/sitemap-categories.xml`) is still showing in Google Search from before the fix, paste its URL into **URL Inspection** → **Test Live URL** → confirm it shows `200 OK` and `Indexing allowed? No: 'noindex' detected in 'X-Robots-Tag' http header` → click **Request Indexing** so Google drops the XML URL quickly.

### B. Fixing & Maintaining Your Google Search Brand Logo (Favicon)
- Google Search requires square icons in **multiples of 48px** (`48x48`, `96x96`, `144x144`, `192x192`), crawlable by `Google-Favicon` and `Googlebot-Image`, with a stable URL on your canonical domain.
- Your codebase emits `/favicon.ico` (`sizes="any"`), `/favicon-48x48.png`, `/favicon-96x96.png`, `/favicon-144x144.png`, `/android-chrome-192x192.png`, and `WebSite` + `Organization` JSON-LD `logo`, and `functions/_middleware.js` serves crisp transparent-padded PNG/ICO binaries at those exact paths.
- **Make sure in Admin Dashboard → Settings**:
  - Both **Logo URL** and **Favicon URL** are set to a clean, high-resolution square Cloudinary PNG (at least `512x512`).
  - Run **Split-Sync** to publish the updated settings to the Public repo.
- **Trigger Google Favicon Recrawl**:
  - In Google Search Console → **URL Inspection** → enter `https://yourdomain.com/` → **Request Indexing**. *(Google's `Google-Favicon` crawler typically updates the SERP icon within 3–14 days after recrawling the homepage.)*

---

## 13. Cache Purging, Maintenance & Post-Deploy Verification Commands

### A. When & How to Purge Cloudflare Cache

1. **Automatic on Deploy**: Every time Cloudflare Pages finishes a new deployment, Cloudflare automatically invalidates its internal Pages asset cache for the new build.
2. **Manual Edge Cache Purge (After Updating Logo, Sitemaps, or `_headers`)**:
   - **Targeted Custom Purge (Recommended — keeps `/assets/*` hot)**: Go to **Caching → Configuration → Purge Cache → Custom Purge** and purge only changed URLs:
     ```text
     https://yourdomain.com/
     https://yourdomain.com/sitemap.xml
     https://yourdomain.com/sitemap-apps.xml
     https://yourdomain.com/sitemap-categories.xml
     https://yourdomain.com/robots.txt
     https://yourdomain.com/favicon.ico
     https://yourdomain.com/favicon-48x48.png
     ```
   - **Full Purge**: **Caching → Configuration → Purge Cache → Purge Everything** (propagates across all 330+ POPs in ~2–5 seconds).
3. **Optional API Purge via `curl` (Using a Scoped Token)**:
   - Create a scoped token at **My Profile → API Tokens → Create Token** with **ONLY** `Zone → Cache Purge → Purge` on `yourdomain.com`.
   - Run:
     ```bash
     curl -sSX POST "https://api.cloudflare.com/client/v4/zones/${CLOUDFLARE_ZONE_ID}/purge_cache" \
       -H "Authorization: Bearer ${CLOUDFLARE_API_TOKEN}" \
       -H "Content-Type: application/json" \
       --data '{"files":["https://yourdomain.com/","https://yourdomain.com/sitemap.xml","https://yourdomain.com/robots.txt"]}'
     ```

---

### B. 10-Point Post-Deploy `curl` Verification Suite

Run these commands from any terminal right after finishing your Cloudflare setup (replace `yourdomain.com` with your real domain). **Every single check must match the expected result:**

```bash
# 1. WWW -> Non-WWW 301 Permanent Redirect (must be 301 -> https://yourdomain.com/)
curl -sSI https://www.yourdomain.com/ | grep -iE 'HTTP/|location:'

# 2. Homepage HTML (must be 200, index/follow, fresh max-age=0, s-maxage/cdn 60, HSTS, CSP)
curl -sSI https://yourdomain.com/ | grep -iE 'HTTP/|cache-control|x-robots-tag|cf-cache-status|strict-transport'

# 3. XML Sitemap (must be 200, application/xml, X-Robots-Tag: noindex, follow)
curl -sSI https://yourdomain.com/sitemap.xml | grep -iE 'HTTP/|content-type|x-robots-tag|cache-control'
curl -sSI https://yourdomain.com/sitemap-categories.xml | grep -iE 'HTTP/|content-type|x-robots-tag'

# 4. Robots.txt (must be 200, text/plain, allow /sitemap.xml, point to canonical Sitemap)
curl -sS https://yourdomain.com/robots.txt | head -n 35

# 5. Google Search Brand Favicons (must return 200 image/x-icon and image/png — NEVER 204 or HTML)
curl -sSI https://yourdomain.com/favicon.ico | grep -iE 'HTTP/|content-type|cache-control'
curl -sSI https://yourdomain.com/favicon-48x48.png | grep -iE 'HTTP/|content-type|cache-control'

# 6. /moreinfo Desktop/Bot Guard (must return 404 from Edge WAF/Middleware — never 200!)
curl -sSI -A "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0" https://yourdomain.com/moreinfo/test | grep -iE 'HTTP/|x-robots-tag|cache-control'

# 7. Session API Non-Mobile/GET Guard (must return 404 JSON {"error":"Not Found","status":404})
curl -sSi https://yourdomain.com/api/v1/app/session-init | head -n 15

# 8. Server Artifact & Dotfile Protection (must ALL return 404)
curl -sSI https://yourdomain.com/server.cjs | head -n 5
curl -sSI https://yourdomain.com/.env | head -n 5
curl -sSI https://yourdomain.com/.git/config | head -n 5

# 9. Cloudflare Pages Preview Domain Noindex Guard (must include X-Robots-Tag: noindex, nofollow, noarchive)
curl -sSI https://yourbrand-public.pages.dev/ | grep -iE 'HTTP/|x-robots-tag'

# 10. Admin Subdomain Zero Trust Lock (must redirect 302 to Cloudflare Access login page)
curl -sSI https://admin.yourdomain.com/ | grep -iE 'HTTP/|location:'
```

### Quick Troubleshooting Table

| Symptom | Root Cause | Immediate Fix |
| :--- | :--- | :--- |
| DOM flickers / React hydration warning on `/contact` or footer pages | **Rocket Loader** or **Email Address Obfuscation** is ON | Turn **OFF** Rocket Loader (Speed) AND Email Address Obfuscation (Scrape Shield), then Purge Cache. |
| Turnstile shows `"Invalid sitekey"` or never loads | `VITE_TURNSTILE_SITE_KEY` was encrypted/typo'd, or hostname missing in Turnstile dashboard | Add bare `yourdomain.com` to Turnstile Hostnames; re-copy 24-char Site Key as **Plaintext** in Pages (`VITE_TURNSTILE_SITE_KEY` & `TURNSTILE_SITE_KEY`) and redeploy. |
| Turnstile Dashboard says *"Siteverify isn't being called"* | `TURNSTILE_SECRET_KEY` missing or mismatched | Copy 35-char Secret Key into Public Pages as **Secret**, redeploy, and test 1 real mobile tap on `/moreinfo/:slug`. |
| Google Search still shows `.xml` sitemap links | Old crawl before `X-Robots-Tag: noindex, follow` | Verify Check #3 above shows `x-robots-tag: noindex, follow`, then trigger **Request Indexing** in GSC URL Inspection on that XML URL. |
| Google Search missing small site logo | Favicon URL empty in Admin settings, or Hotlink Protection ON | Upload 512×512 PNG logo in Admin Settings → Split-Sync → ensure **Hotlink Protection = OFF** → verify Check #5 returns `200 image/png` → Request Indexing on `/` in GSC. |
| Cloudflare Pages build fails with `npm ci` lockfile error | `package.json` and `package-lock.json` out of sync | Run `npm install` locally and commit both `package.json` and `package-lock.json` together. |
| `/moreinfo` returns `404` on your own phone | Browser has **"Desktop site"** enabled, or you're on a datacenter VPN | Disable "Desktop site" in mobile Chrome/Safari and disconnect datacenter VPNs; test on normal 4G/5G/home Wi-Fi. |

---

## 14. Master 15-Step Launch Checklist

Complete these 15 steps once in order and your entire Cloudflare Free Tier infrastructure is production-locked:

- [ ] **1.** Create **Public** Cloudflare Pages project (`main`, `npm run build`, `dist`, `NODE_VERSION=22`) and add all Table 4A variables/secrets.
- [ ] **2.** Create **Admin** Cloudflare Pages project (`main`, `npm run build`, `dist`, `NODE_VERSION=22`) and add all Table 4B variables/secrets (**matching `AES_KEY`**).
- [ ] **3.** Attach Custom Domains: `yourdomain.com` + `www.yourdomain.com` to **Public**; `admin.yourdomain.com` to **Admin**.
- [ ] **4.** Verify all DNS records (`@`, `www`, `admin`) are **Proxied (Orange Cloud)** and enable **DNSSEC**.
- [ ] **5.** Set **SSL/TLS** to **Full (strict)**, **Always Use HTTPS = ON**, **TLS 1.3 = ON**, **Minimum TLS = 1.2**, **Automatic HTTPS Rewrites = ON**, **HSTS = ON**.
- [ ] **6.** Turn **ON**: **HTTP/3 (QUIC)**, **0-RTT**, **Brotli**, **Early Hints**, **Smart Tiered Caching**, **Crawler Hints**, **Always Online**, **IPv6**.
- [ ] **7.** Turn **STRICTLY OFF**: **Rocket Loader**, **Email Address Obfuscation**, **Hotlink Protection**, **Auto Minify**, **Development Mode**.
- [ ] **8.** Create the **2 Single Redirect Rules** (`www` → non-`www` 301, `/index.html` → `/` 301).
- [ ] **9.** Create the **4 Cache Rules** in exact priority order (#1 Bypass sensitive/admin/API, #2 `/assets/*` immutable, #3 Brand icons respect origin, #4 Public HTML/XML respect origin + SWR).
- [ ] **10.** Create the **5 Free WAF Custom Rules** in exact priority order (#1 Skip for `cf.client.bot`, #2 Mobile-only 404 `/moreinfo`, #3 Scanner/dotfile 404, #4 Public admin path block, #5 Community POST challenge).
- [ ] **11.** Create the **1 Free Rate Limiting Rule** (`60 req / 10s / IP` on `/api/v1/app/session-*` & `/api/v1/public/community/*`).
- [ ] **12.** Lock `admin.yourdomain.com` with **Cloudflare Zero Trust Access** (Free, Email OTP restricted to your email).
- [ ] **13.** Create **Cloudflare Turnstile** Managed widget (bare hostnames only) and verify `VITE_TURNSTILE_SITE_KEY` (Plaintext) + `TURNSTILE_SECRET_KEY` (Secret) in Public Pages.
- [ ] **14.** Create **Upstash Redis** free database and add `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` (Secret) to Public Pages.
- [ ] **15.** Run the **10-Point `curl` Verification Suite** (Section 13B) and submit `https://yourdomain.com/sitemap.xml` in Google Search Console.
