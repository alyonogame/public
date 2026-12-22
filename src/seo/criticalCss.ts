import fs from 'fs';
import path from 'path';

/**
 * Critical inline CSS injected into <head> on every SSR response.
 * Kept inside @layer base so it never overrides compiled Tailwind v4 @layer utilities.
 * Production builds also inline the full compiled Vite CSS bundle inside <style id="vite-inline-css">
 * so raw HTML and 100% of component styling arrive in the exact same initial document payload.
 */
const CRITICAL_SHELL_RULES = `
@font-face{font-family:'Plus Jakarta Sans Fallback';src:local('Arial'),local('Helvetica Neue'),local('Helvetica'),local('DejaVu Sans');size-adjust:103.5%;ascent-override:96%;descent-override:24%;line-gap-override:0%}
@layer base {
  *,::before,::after{box-sizing:border-box;border:0 solid}
  html{-webkit-text-size-adjust:100%;text-size-adjust:100%;font-family:'Plus Jakarta Sans','Plus Jakarta Sans Fallback',system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;line-height:1.5;-webkit-font-smoothing:antialiased;background-color:#ffffff;color:#09090b;color-scheme:light}
  @media (prefers-color-scheme:dark){html:not(.light){background-color:#090d16;color:#f8fafc;color-scheme:dark}}
  html.dark,html[data-theme="dark"]{background-color:#090d16;color:#f8fafc;color-scheme:dark}
  body{margin:0;min-height:100vh;background-color:inherit;color:inherit;overflow-x:clip}
  img,svg,video{display:block;max-width:100%;height:auto}
  a{color:inherit;text-decoration:inherit}
  details>summary{list-style:none}
  details>summary::-webkit-details-marker{display:none}
}
`;

const CRITICAL_SHELL_CSS = `<style id="server-critical-css">${CRITICAL_SHELL_RULES}</style>`;

let cachedCssFilePath = '';
let cachedCssMtimeMs = -1;
let cachedCssContent = '';

function resolveAssetsDir(): string | null {
  const candidates = [
    path.resolve(process.cwd(), 'dist', 'assets'),
    path.resolve(__dirname, '..', '..', 'dist', 'assets'),
    path.resolve(__dirname, '..', 'dist', 'assets'),
  ];
  for (const dir of candidates) {
    try {
      if (fs.existsSync(dir) && fs.statSync(dir).isDirectory()) {
        return dir;
      }
    } catch (_) {}
  }
  return null;
}

export function escapeInlineStyleContent(css: string): string {
  if (!css) return '';
  return css.replace(/<\/(style)/gi, '<\\/$1');
}

export function getCompiledViteCss(preferredHref?: string): string {
  const assetsDir = resolveAssetsDir();
  if (!assetsDir) return '';

  let targetFile = '';
  if (preferredHref) {
    const cleanHref = preferredHref.split('?')[0].split('#')[0];
    const baseName = path.basename(cleanHref);
    if (baseName && baseName.endsWith('.css')) {
      const candidate = path.join(assetsDir, baseName);
      if (fs.existsSync(candidate)) {
        targetFile = candidate;
      }
    }
  }

  if (!targetFile) {
    try {
      const cssFiles = fs
        .readdirSync(assetsDir)
        .filter((f) => f.endsWith('.css'))
        .map((f) => {
          const full = path.join(assetsDir, f);
          const stat = fs.statSync(full);
          return { full, size: stat.size };
        })
        .sort((a, b) => b.size - a.size);
      if (cssFiles.length > 0) {
        targetFile = cssFiles[0].full;
      }
    } catch (_) {
      return '';
    }
  }

  if (!targetFile) return '';

  try {
    const stat = fs.statSync(targetFile);
    if (
      cachedCssFilePath === targetFile &&
      cachedCssMtimeMs === stat.mtimeMs &&
      cachedCssContent
    ) {
      return cachedCssContent;
    }
    const rawCss = fs.readFileSync(targetFile, 'utf-8');
    const safeCss = escapeInlineStyleContent(rawCss);
    cachedCssFilePath = targetFile;
    cachedCssMtimeMs = stat.mtimeMs;
    cachedCssContent = safeCss;
    return safeCss;
  } catch (_) {
    return '';
  }
}

export function getCriticalCss(_hasInlinedViteCss = false): string {
  return CRITICAL_SHELL_CSS;
}

export function clearCriticalCssCache(): void {
  cachedCssFilePath = '';
  cachedCssMtimeMs = -1;
  cachedCssContent = '';
}

/**
 * Minimal HTML class seed covering every utility class rendered by GatewayPage and ClearanceButton.
 * Used by pruneCssForHtml() on /moreinfo* routes so uncached gateway HTML drops from ~311 KB to ~12 KB
 * without loading the full-site stylesheet or causing any layout shift.
 */
export const GATEWAY_CSS_CLASS_SEED = `<div class="min-h-screen min-h-[100dvh] w-full flex flex-col items-center justify-center justify-between bg-white dark:bg-[#090d16] text-zinc-900 dark:text-slate-100 antialiased selection:bg-emerald-500/20 selection:text-emerald-700 px-2 px-4 px-5 px-6 px-7 py-2.5 py-3 py-3.5 py-4 py-5 py-8 sm:py-8 py-10 py-16 p-6 -ml-2 mx-auto my-auto mb-2 mb-3 mb-5 mb-7 mt-1 mt-2 font-sans text-center select-none max-w-xs max-w-sm max-w-md max-w-[360px] max-w-[380px] max-w-full min-w-0 gap-1 gap-1.5 gap-2 gap-3 gap-4 gap-5 gap-6 space-y-4 w-20 h-20 w-16 h-16 w-14 h-14 w-8 h-8 w-6 h-6 w-5 h-5 w-4 h-4 h-6 rounded-[22px] rounded-2xl rounded-xl rounded-lg rounded-full overflow-hidden object-cover shrink-0 bg-zinc-100 dark:bg-zinc-900 bg-zinc-900 dark:bg-zinc-100 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 bg-amber-500/10 text-white text-zinc-900 dark:text-white hover:text-zinc-900 dark:hover:text-white text-zinc-100 dark:text-zinc-100 text-zinc-800 dark:text-zinc-200 text-zinc-700 dark:text-zinc-300 text-zinc-500 dark:text-zinc-400 text-amber-500 text-amber-600 dark:text-amber-400 text-2xl sm:text-2xl text-xl sm:text-xl text-lg text-base text-sm sm:text-[15px] sm:text-sm text-xs font-bold font-semibold font-medium tracking-tight tracking-wide leading-snug leading-relaxed tabular-nums min-h-[1rem] min-h-[44px] min-h-[52px] min-h-[65px] hidden inline-flex transition-colors outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 cursor-pointer cursor-not-allowed border-2 border-white/30 border-t-white border-zinc-200 dark:border-zinc-800 border-zinc-400/30 border-t-zinc-500 dark:border-t-zinc-300 border-zinc-300 dark:border-zinc-700 border-t-blue-600 animate-spin opacity-90 hover:opacity-90 break-words"></div>`;

/**
 * Compact class seed for hydrated public UI controls (sticky header shadow, dropdowns, modals, toasts)
 * appended strictly on non-gateway public SSR routes so HTML + interactive CSS states match at first paint.
 */
export const PUBLIC_INTERACTIVE_CSS_SEED = `<div class="hidden block inline-block flex inline-flex grid fixed sticky relative absolute inset-0 inset-x-0 top-0 bottom-0 left-0 right-0 z-10 z-20 z-30 z-40 z-50 bg-white dark:bg-[#090d16] bg-white/95 dark:bg-[#090d16]/95 sm:bg-white/95 sm:dark:bg-[#090d16]/95 bg-black/50 backdrop-blur-sm backdrop-blur-md shadow-xs shadow-sm shadow-lg shadow-xl border border-b border-t border-l border-r border-zinc-200 dark:border-zinc-800 border-zinc-200/90 dark:border-zinc-800/90 rounded-lg rounded-xl rounded-2xl rounded-full px-3 py-2 p-2 p-4 rotate-180 scale-95 active:scale-95 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 animate-spin animate-pulse animate-bounce animate-fade-in opacity-0 opacity-50 opacity-100 transition-all transition-colors transition-opacity transition-transform duration-150 duration-200 sr-only focus:not-sr-only"></div>`;

/**
 * Early Turnstile discovery tags injected strictly into /moreinfo* HTML <head>
 * (never on crawlable public pages) so slow mobile networks resolve DNS/TLS and fetch
 * api.js in parallel with the minimal gateway JS bundle at T=0ms.
 */
export const GATEWAY_TURNSTILE_HEAD_TAGS = [
  '<link rel="preconnect" href="https://challenges.cloudflare.com" crossorigin />',
  '<link rel="dns-prefetch" href="https://challenges.cloudflare.com" />',
  '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" async defer></script>',
].join('\n    ');

