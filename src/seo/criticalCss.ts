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
