# Security Summary

This update resolves the `/moreinfo` verification failure ("Verification could not be completed. Please check your connection and reload.") on self-hosted and Cloudflare Tunnel Master Clone deployments, guarantees reliable link resolution across restarts, and closes all identified data leaks and security gaps without changing existing working features (including Cloudinary uploads and Admin settings saves).

### Key Security & Reliability Fixes

1. **Reliable `/moreinfo` Verification on Master Clones & Cloudflare Tunnels**
   - **Startup Runtime Secrets (`src/server/security/runtimeSecrets.ts`, `server.ts`)**: Added automatic generation and persistence of 256-bit random signing and vault secrets in `.data/runtime_secrets.json` (owner-only file permissions) when explicit environment variables are not set, preventing production session initialization from silently failing closed into a retry loop while never overriding operator-supplied environment variables.
   - **Cloudflare Tunnel Host Resolution (`src/server/security/gateCore.ts`)**: Fixed IPv6 hostname parsing (such as `[::1]:3000`) and promoted public forwarded host headers when a tunnel or reverse proxy connects over loopback, container, or private-network host headers, while continuing to reject forged forwarded headers that try to downgrade a real public host.
   - **Runtime Turnstile Key Delivery (`server.ts`, `src/hooks/useTurnstileVerification.ts`)**: Injected the environment-configured Turnstile site key directly into `/moreinfo/*` HTML on Express (matching the Cloudflare Edge middleware) and removed the redundant public settings fallback lookup.
   - **Persistent Live Link Vault (`src/server/services/linkService.ts`, `src/server/routes/adminVaultRoutes.ts`)**: Added Edge-safe Node disk reading for `.data/runtimeVault.json`, `.data/adminStore.json`, and updated vault files with modification-time caching, and persisted encrypted runtime vaults whenever apps are saved, deleted, or sealed so destination links continue working after server restarts without needing a rebuild or live Firestore reads.

2. **Closed Data Leaks & Exposed Admin Secrets**
   - **Admin SSR Route Data Leak (`src/seo/initialDataOptimizer.ts`)**: Emptied initial server-rendered page data on unauthenticated `/admin`, `/masterworld`, and `/login` routes so drafts, destination URLs, and admin secrets are never embedded in unauthenticated HTML.
   - **Removed Unauthenticated Full Catalog Backup (`src/server/routes/publicApiRoutes.ts`, `src/server/routes/adminVaultRoutes.ts`, `src/services/dataService.ts`, `src/hooks/useGitHubSync.ts`)**: Removed the unauthenticated `/api/v1/public/backup-data-full` endpoint and moved full backup retrieval behind authenticated `/api/v1/admin/backup-data-full`.
   - **Masked API Keys & Tokens in Responses and Browser Storage (`src/server/routes/communityRoutes.ts`, `src/server/routes/githubSyncRoutes.ts`, `functions/api/[[catchall]].js`, `src/components/admin/aistudio/storage.ts`, `src/components/admin/AdminTabContent.tsx`, `src/hooks/useGitHubSync.ts`, `src/components/admin/AdminGithubTab.tsx`)**: Stopped returning raw Gemini API keys and GitHub Personal Access Tokens from backend endpoints, persisted GitHub sync credentials securely on disk with owner-only permissions, and stopped saving plaintext Gemini API keys, GitHub PATs, and Cloudinary API secrets in browser `localStorage`.

3. **Hardened Dev Middleware, HTML Sanitization & Client Storage**
   - **Dev Server Authentication & Request Safety (`vite.config.ts`)**: Replaced weak development admin token checks with per-process HMAC-signed tokens enforced across all development admin endpoints, blocked internal/private-network URLs on image URL uploads, masked stored Gemini keys, and filtered unpublished drafts out of development public endpoints.
   - **HTML Sanitization (`src/lib/safeHtmlPublic.ts`, `src/seo/renderers/common.ts`)**: Blocked `<style>`, `<use>`, `<base>`, `xlink:href`, event handlers, and whitespace-obfuscated `javascript:`/`vbscript:`/`data:text/html`/`data:image/svg+xml` payloads on both client and server, and enforced `rel="noopener noreferrer"` on external links.
   - **Removed Hardcoded Default Key & Placeholder Domain (`src/lib/secureStorage.ts`, `src/server/routes/githubSyncRoutes.ts`, `public/robots.txt`)**: Removed the hardcoded fallback encryption passphrase so client encryption fails closed when no key is supplied, and removed placeholder `example.com` fallbacks.

---

## PoC Verification

All security and reliability fixes were verified with automated tests (`src/server/__tests__/masterCloneSecurityAndGateway.test.ts` plus all 7 existing test suites) and real browser inspection:

- **Startup Secret Persistence & Non-Override**: Verified that missing secrets are generated as 64-hex random values saved with `0600` permissions, survive restarts identically, and never overwrite operator-set `GATE_SIGNING_SECRET`, `AES_KEY`, or HMAC secrets.
- **Cloudflare Tunnel Host Resolution & Spoofing Defense**: Verified that mobile requests arriving over `Host: 127.0.0.1:3000`, `Host: [::1]:3000`, and `Host: app:3000` with `X-Forwarded-Host: allyonogame.com` and `Origin: https://allyonogame.com` pass Gate G1, while forged `X-Forwarded-Host: localhost` on a real public `Host` is rejected.
- **Live Runtime Vault Resolution Across Restarts**: Verified that apps sealed into `.data/runtimeVault.json` (AES-256-GCM v2) or saved in `.data/adminStore.json` resolve cleanly after clearing RAM caches, while unpublished drafts (`sync_to_public: false`) return `null` and zero Firestore requests are made.
- **Zero-Leak Admin SSR & Public Endpoints**: Verified that `/admin`, `/masterworld`, and `/login` return empty initial data payloads containing zero drafts, download links, or secrets, and that `/api/v1/public/backup-data-full` is removed.
- **HTML XSS & Client Storage Hardening**: Verified that `<style>`, `<use xlink:href=...>`, `<base>`, `onclick`, `onerror`, obfuscated `javascript:` links, and `data:image/svg+xml` images are stripped by both client and SSR sanitizers, external links receive `rel="noopener noreferrer"`, and `secureStorage` fails closed without an explicit key.
- **Live Browser & Runtime Checks**: Verified clean TypeScript compilation, lint pass, restarted Express server, and live Playwright inspection of public pages, `/admin/login`, and mobile `/moreinfo` routes with zero uncaught errors.
