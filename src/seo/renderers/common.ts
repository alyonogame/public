import { getField, optimizeImageUrl, resolveSiteLogoUrl, getSizedLogoUrl } from '../utils';
import { structureHtmlFragment } from '../../lib/safeHtmlPublic';

export function escapeHtml(unsafe: string): string {
  if (!unsafe) return '';
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Losslessly minifies SSR HTML fragments by stripping HTML comments and collapsing
 * template indentation between tags while preserving <pre>, <code>, <textarea>,
 * <script>, and <style> blocks verbatim.
 */
export function minifySsrHtml(html: string): string {
  if (!html) return '';
  const preserved: string[] = [];
  const placeholder = (idx: number) => `<__ssr_preserved_${idx}__/>`;

  let out = html.replace(/<(pre|code|textarea|script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, (match) => {
    const idx = preserved.length;
    preserved.push(match);
    return placeholder(idx);
  });

  // Strip HTML comments (none of our SSR fragments require client comment markers)
  out = out.replace(/<!--[\s\S]*?-->/g, '');
  // Collapse inter-tag newlines + indentation without altering inline text spacing
  out = out.replace(/>\s*\r?\n\s*</g, '><');
  // Trim leading/trailing whitespace right inside block tag boundaries caused by template indentation
  out = out.replace(/>\r?\n[ \t]+/g, '>').replace(/[ \t]+\r?\n[ \t]*</g, '<');

  out = out.replace(/<__ssr_preserved_(\d+)__\/>/g, (_m, idx) => preserved[Number(idx)] ?? '');
  return out.trim();
}

export function sanitizeHtml(html: string): string {
  if (!html) return '';
  let clean = structureHtmlFragment(html);
  clean = clean.replace(/<(script|style|iframe|object|embed|form|base|meta|link|use)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  clean = clean.replace(/<\/?(script|style|iframe|object|embed|form|base|meta|link|use)\b[^>]*>/gi, '');
  clean = clean.replace(/<([a-zA-Z][a-zA-Z0-9:-]*)\b([^>]*)>/g, (_match, tag, attrs) => {
    let safeAttrs = String(attrs || '')
      .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/\s+xlink:href\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
    safeAttrs = safeAttrs.replace(
      /\b(href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
      (attrMatch, attrName, dq, sq, bare) => {
        const rawVal = dq ?? sq ?? bare ?? '';
        const norm = rawVal.replace(/[\u0000-\u0020]+/g, '').toLowerCase();
        if (
          norm.startsWith('javascript:') ||
          norm.startsWith('vbscript:') ||
          norm.startsWith('data:text/html') ||
          norm.startsWith('data:image/svg+xml')
        ) {
          return attrName.toLowerCase() === 'href' ? 'href="#"' : '';
        }
        return attrMatch;
      }
    );
    return `<${tag}${safeAttrs}>`;
  });
  clean = clean.replace(/<!DOCTYPE\s+html[^>]*>/gi, '');
  clean = clean.replace(/<title>[^<]*<\/title>/gi, '');
  clean = clean.replace(/<head\b[^>]*>[\s\S]*?<\/head>/gi, '');
  clean = clean.replace(/<\/?(html|head|body)\b[^>]*>/gi, '');
  // Convert any <h1> inside user content to <h2> for strict single-H1 SEO compliance
  clean = clean.replace(/<h1([^>]*)>/gi, '<h2$1>').replace(/<\/h1>/gi, '</h2>');
  return clean.trim();
}

export function renderHeader(settings: any, currentPath: string = ''): string {
  const siteTitle = getField(settings, 'site_title') || '';
  const logoUrl = resolveSiteLogoUrl(settings);
  const optimizedLogo = logoUrl ? getSizedLogoUrl(logoUrl, 240, 'auto', 'c_fit') : '';
  const helplineTg = settings?.helpline_telegram ? String(settings.helpline_telegram) : '';
  const tgHref = helplineTg
    ? (helplineTg.startsWith('http') ? helplineTg : `https://t.me/${helplineTg.replace('@', '')}`)
    : '';
  const cleanPath = (currentPath || '').toLowerCase().split('?')[0].replace(/\/+$/, '') || '/';
  const isHomeActive = cleanPath === '/';
  const isNewsActive = cleanPath.startsWith('/news');
  const isMoreActive = [
    '/new-apps',
    '/videos',
    '/faq',
    '/developers',
    '/contact',
    '/privacy',
    '/report-removal',
    '/terms',
    '/about',
    '/responsibility',
    '/notice',
    '/ethics',
    '/disclaimer'
  ].includes(cleanPath);

  return `
    <header class="sticky top-0 z-50 h-14 sm:h-16 flex items-center transition-shadow duration-200 bg-white dark:bg-[#090d16] sm:bg-white/95 sm:dark:bg-[#090d16]/95 border-b border-zinc-200/70 dark:border-zinc-800/70">
      <div class="w-full max-w-7xl px-3 xs:px-3.5 sm:px-6 lg:px-8 mx-auto relative flex justify-between items-center gap-3 sm:gap-6">
        <a href="/" class="flex items-center gap-2.5 group min-w-0 min-h-[44px] shrink-0" aria-label="${escapeHtml(siteTitle || 'Home')} — Homepage">
          ${logoUrl ? `<img src="${escapeHtml(optimizedLogo)}" width="36" height="36" loading="eager" fetchpriority="${cleanPath.startsWith('/app/') ? 'auto' : 'high'}" decoding="async" class="w-8 h-8 sm:w-9 sm:h-9 object-contain shrink-0" alt="" aria-hidden="true"/>` : ''}
          ${siteTitle ? `<span class="text-[15px] sm:text-lg font-bold tracking-tight text-zinc-950 dark:text-white truncate max-w-[160px] xs:max-w-[200px] sm:max-w-none whitespace-nowrap">${escapeHtml(siteTitle)}</span>` : ''}
        </a>
        <nav class="hidden md:flex items-center gap-5 lg:gap-7 text-sm font-medium" aria-label="Primary Navigation">
          <a href="/" ${isHomeActive ? 'aria-current="page"' : ''} class="py-2 whitespace-nowrap shrink-0 transition-colors relative ${isHomeActive ? 'text-zinc-950 dark:text-white font-semibold' : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'}">
            Home
            ${isHomeActive ? '<span class="absolute bottom-0 inset-x-0 h-[2px] bg-zinc-900 dark:bg-white rounded-full" aria-hidden="true"></span>' : ''}
          </a>
          <a href="/news" ${isNewsActive ? 'aria-current="page"' : ''} class="py-2 whitespace-nowrap shrink-0 transition-colors relative ${isNewsActive ? 'text-zinc-950 dark:text-white font-semibold' : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'}">
            News
            ${isNewsActive ? '<span class="absolute bottom-0 inset-x-0 h-[2px] bg-zinc-900 dark:bg-white rounded-full" aria-hidden="true"></span>' : ''}
          </a>
          <div class="relative">
            <button type="button" aria-expanded="false" aria-haspopup="true" aria-label="More navigation links" class="py-2 whitespace-nowrap shrink-0 transition-colors flex items-center gap-1 relative cursor-pointer ${isMoreActive ? 'text-zinc-950 dark:text-white font-semibold' : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'}">
              <span>More</span>
              <svg class="w-3.5 h-3.5 text-zinc-400 transition-transform duration-150" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
            </button>
          </div>
          <div class="flex items-center gap-2 ml-2 border-l border-zinc-200 dark:border-zinc-800 pl-4">
            <button type="button" class="flex items-center justify-between gap-2 h-9 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors text-left px-3 w-44 lg:w-52 rounded-lg group outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 cursor-pointer border border-zinc-200 dark:border-zinc-800" aria-label="Search Store">
              <span class="flex items-center gap-2 min-w-0">
                <svg class="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-600 dark:group-hover:text-zinc-200 transition-colors shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
                <span class="text-[13px] text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-800 dark:group-hover:text-zinc-200 transition-colors truncate">Search...</span>
              </span>
              <kbd class="hidden lg:inline-block text-[10px] font-medium text-zinc-400 dark:text-zinc-500 bg-white dark:bg-zinc-950 px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-800 shrink-0">⌘K</kbd>
            </button>
            <div class="w-36">
              <div class="relative">
                <button type="button" aria-expanded="false" aria-haspopup="listbox" aria-label="Select language, current language English" class="flex items-center gap-2 px-2.5 h-10 sm:h-9 rounded-lg bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 transition-colors w-full cursor-pointer">
                  <svg class="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>
                  <span class="text-[13px] font-medium text-zinc-700 dark:text-zinc-200 flex-1 text-left truncate">English</span>
                  <svg class="w-3.5 h-3.5 text-zinc-400 transition-transform duration-150 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
                </button>
              </div>
            </div>
            ${tgHref ? `<a href="${escapeHtml(tgHref)}" target="_blank" rel="noopener noreferrer" class="flex items-center justify-center w-9 h-9 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-white transition-colors" aria-label="Telegram"><svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg></a>` : ''}
            <div class="relative inline-block z-50">
              <button type="button" aria-expanded="false" aria-haspopup="dialog" class="flex items-center gap-1.5 w-11 h-11 md:w-9 md:h-9 lg:w-auto lg:h-9 lg:px-3 justify-center bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 hover:text-zinc-950 dark:hover:text-white transition-colors shrink-0 cursor-pointer" aria-label="Support Widget">
                <svg class="w-[16px] h-[16px] text-zinc-500 dark:text-zinc-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>
                <span class="text-[13px] font-medium hidden lg:inline whitespace-nowrap">Help</span>
              </button>
            </div>
          </div>
        </nav>
        <div class="md:hidden flex items-center gap-1.5 shrink-0">
          <button type="button" class="flex items-center justify-center w-11 h-11 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg active:bg-zinc-100 dark:active:bg-zinc-800 transition-colors text-zinc-700 dark:text-zinc-200 cursor-pointer" aria-label="Search">
            <svg class="w-[18px] h-[18px]" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
          </button>
          ${tgHref ? `<a href="${escapeHtml(tgHref)}" target="_blank" rel="noopener noreferrer" class="hidden xs:flex items-center justify-center w-11 h-11 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 rounded-lg active:bg-zinc-100 dark:active:bg-zinc-800 transition-colors" aria-label="Telegram"><svg class="w-[18px] h-[18px]" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg></a>` : ''}
          <div class="relative inline-block z-50">
            <button type="button" aria-expanded="false" aria-haspopup="dialog" class="flex items-center gap-1.5 w-11 h-11 md:w-9 md:h-9 lg:w-auto lg:h-9 lg:px-3 justify-center bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 hover:text-zinc-950 dark:hover:text-white transition-colors shrink-0 cursor-pointer" aria-label="Support Widget">
              <svg class="w-[16px] h-[16px] text-zinc-500 dark:text-zinc-400" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>
              <span class="text-[13px] font-medium hidden lg:inline whitespace-nowrap">Help</span>
            </button>
          </div>
          <button type="button" aria-expanded="false" aria-controls="mobile-navigation-modal" class="flex items-center justify-center w-11 h-11 bg-zinc-900 dark:bg-zinc-100 rounded-lg active:opacity-90 transition-opacity cursor-pointer" aria-label="Open menu">
            <svg class="w-[18px] h-[18px] text-white dark:text-zinc-900" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M4 6h16M4 12h16M4 18h16"></path></svg>
          </button>
        </div>
      </div>
    </header>
  `;
}

export function renderFooter(settings: any): string {
  const siteTitle = getField(settings, 'site_title') || '';
  const logoUrl = resolveSiteLogoUrl(settings);
  const optimizedFooterLogo = logoUrl ? getSizedLogoUrl(logoUrl, 160, 'auto', 'c_fit') : '';
  const socialLinks = settings?.social_links || {};
  const fb = typeof socialLinks.facebook === 'string' ? socialLinks.facebook.trim() : '';
  const ig = typeof socialLinks.instagram === 'string' ? socialLinks.instagram.trim() : '';
  const tw = typeof socialLinks.twitter === 'string' ? socialLinks.twitter.trim() : '';
  const li = typeof socialLinks.linkedin === 'string' ? socialLinks.linkedin.trim() : '';
  const yt = typeof socialLinks.youtube === 'string' ? socialLinks.youtube.trim() : '';
  const hasBrand = Boolean(siteTitle || optimizedFooterLogo);
  const hasSocials = Boolean(fb || ig || yt || tw || li);
  const socialBtnClass = 'w-9 h-9 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:border-zinc-300 dark:hover:border-zinc-700 flex items-center justify-center transition-colors';

  return `
    <footer class="w-full mt-8 sm:mt-12 bg-zinc-50 dark:bg-[#060913] text-zinc-600 dark:text-zinc-400 border-t border-zinc-200 dark:border-zinc-800/90 transition-colors select-none cv-auto">
      <div class="w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-8">
        ${hasBrand ? `
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-4 pb-5 border-b border-zinc-200/80 dark:border-zinc-800/80 mb-6">
          <a href="/" class="text-base sm:text-lg font-bold tracking-tight text-zinc-900 dark:text-white hover:opacity-80 transition-opacity inline-flex items-center gap-2 w-fit" aria-label="${escapeHtml(siteTitle || 'Homepage')}">
            ${optimizedFooterLogo ? `<img src="${escapeHtml(optimizedFooterLogo)}" width="26" height="26" loading="lazy" decoding="async" alt="" aria-hidden="true" class="w-6 h-6 object-contain shrink-0" />` : ''}
            ${siteTitle ? `<span>${escapeHtml(siteTitle)}</span>` : ''}
          </a>
        </div>` : ''}

        <div class="grid grid-cols-2 sm:grid-cols-3 gap-6 sm:gap-8 mb-6 sm:mb-8 text-left">
          <div class="flex flex-col">
            <h2 class="text-xs font-semibold text-zinc-900 dark:text-zinc-100 uppercase tracking-wider mb-2.5">
              Directory
            </h2>
            <ul class="space-y-0.5">
              <li><a href="/" class="inline-flex items-center text-[13px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white min-h-[36px] sm:min-h-[28px] transition-colors">All Apps</a></li>
              <li><a href="/new-apps" class="inline-flex items-center text-[13px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white min-h-[36px] sm:min-h-[28px] transition-colors">New Apps</a></li>
              <li><a href="/categories" class="inline-flex items-center text-[13px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white min-h-[36px] sm:min-h-[28px] transition-colors">Categories</a></li>
              <li><a href="/news" class="inline-flex items-center text-[13px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white min-h-[36px] sm:min-h-[28px] transition-colors">Industry News</a></li>
              <li><a href="/videos" class="inline-flex items-center text-[13px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white min-h-[36px] sm:min-h-[28px] transition-colors">Video Reviews</a></li>
            </ul>
          </div>

          <div class="flex flex-col">
            <h2 class="text-xs font-semibold text-zinc-900 dark:text-zinc-100 uppercase tracking-wider mb-2.5">
              Compliance
            </h2>
            <ul class="space-y-0.5">
              <li><a href="/privacy" class="inline-flex items-center text-[13px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white min-h-[36px] sm:min-h-[28px] transition-colors">Privacy Policy</a></li>
              <li><a href="/terms" class="inline-flex items-center text-[13px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white min-h-[36px] sm:min-h-[28px] transition-colors">Terms of Service</a></li>
              <li><a href="/ethics" class="inline-flex items-center text-[13px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white min-h-[36px] sm:min-h-[28px] transition-colors">Ethics Policy</a></li>
              <li><a href="/notice" class="inline-flex items-center text-[13px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white min-h-[36px] sm:min-h-[28px] transition-colors">Legal Notice</a></li>
              <li><a href="/disclaimer" class="inline-flex items-center text-[13px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white min-h-[36px] sm:min-h-[28px] transition-colors">Disclaimer</a></li>
            </ul>
          </div>

          <div class="flex flex-col col-span-2 sm:col-span-1">
            <h2 class="text-xs font-semibold text-zinc-900 dark:text-zinc-100 uppercase tracking-wider mb-2.5">
              Company
            </h2>
            <ul class="grid grid-cols-2 sm:grid-cols-1 gap-x-6 gap-y-0.5">
              <li><a href="/about" class="inline-flex items-center text-[13px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white min-h-[36px] sm:min-h-[28px] transition-colors">About Us</a></li>
              <li><a href="/faq" class="inline-flex items-center text-[13px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white min-h-[36px] sm:min-h-[28px] transition-colors">FAQ</a></li>
              <li><a href="/developers" class="inline-flex items-center text-[13px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white min-h-[36px] sm:min-h-[28px] transition-colors">Developer Team</a></li>
              <li><a href="/contact" class="inline-flex items-center text-[13px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white min-h-[36px] sm:min-h-[28px] transition-colors">Contact Support</a></li>
              <li><a href="/responsibility" class="inline-flex items-center text-[13px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white min-h-[36px] sm:min-h-[28px] transition-colors">Responsible Gaming</a></li>
              <li><a href="/report-removal" class="inline-flex items-center text-[13px] text-zinc-600 dark:text-zinc-400 hover:text-zinc-950 dark:hover:text-white min-h-[36px] sm:min-h-[28px] transition-colors">Report / DMCA</a></li>
            </ul>
          </div>
        </div>

        <div class="pt-5 border-t border-zinc-200/80 dark:border-zinc-800/80 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p class="text-xs text-zinc-500 dark:text-zinc-400 text-center sm:text-left">
            &copy; ${new Date().getFullYear()}${siteTitle ? ` <span class="font-medium text-zinc-800 dark:text-zinc-200">${escapeHtml(siteTitle)}</span>.` : ''} All rights reserved.
          </p>

          ${hasSocials ? `<div class="flex items-center gap-2">
            ${fb ? `
              <a aria-label="Facebook" href="${escapeHtml(fb)}" target="_blank" rel="noopener noreferrer" class="${socialBtnClass}">
                <svg class="w-4 h-4 fill-current" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z"/></svg>
              </a>
            ` : ''}
            ${ig ? `
              <a aria-label="Instagram" href="${escapeHtml(ig)}" target="_blank" rel="noopener noreferrer" class="${socialBtnClass}">
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></svg>
              </a>
            ` : ''}
            ${yt ? `
              <a aria-label="YouTube" href="${escapeHtml(yt)}" target="_blank" rel="noopener noreferrer" class="${socialBtnClass}">
                <svg class="w-4 h-4 fill-current" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17"/><path d="m10 15 5-3-5-3v6Z"/></svg>
              </a>
            ` : ''}
            ${tw ? `
              <a aria-label="Twitter" href="${escapeHtml(tw)}" target="_blank" rel="noopener noreferrer" class="${socialBtnClass}">
                <svg class="w-4 h-4 fill-current" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z"/></svg>
              </a>
            ` : ''}
            ${li ? `
              <a aria-label="LinkedIn" href="${escapeHtml(li)}" target="_blank" rel="noopener noreferrer" class="${socialBtnClass}">
                <svg class="w-4 h-4 fill-current" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"/><rect width="4" height="12" x="2" y="9"/><circle cx="4" cy="4" r="2"/></svg>
              </a>
            ` : ''}
          </div>` : ''}
        </div>

      </div>
    </footer>
  `;
}

export function renderTicker(settings: any): string {
  if (settings?.ticker_enabled === false || !getField(settings, 'ticker_text')) return '';
  const tickerText = escapeHtml(getField(settings, 'ticker_text'));
  return `
    <div class="bg-transparent py-2.5 sm:py-3 overflow-hidden border-t border-black/5 dark:border-white/5 flex items-center relative z-10 select-none pointer-events-none cv-auto" style="contain: paint">
      <div class="absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-[var(--bg-primary)] to-transparent z-20" aria-hidden="true"></div>
      <div class="flex whitespace-nowrap overflow-hidden w-full relative">
        <div class="animate-marquee flex shrink-0 font-medium text-[13px] sm:text-[14px] tracking-wide text-zinc-600 dark:text-zinc-400">
          <div class="flex shrink-0 items-center">
            <span class="mx-8">${tickerText}</span>
            <span class="mx-8">${tickerText}</span>
            <span class="mx-8">${tickerText}</span>
          </div>
          <div class="flex shrink-0 items-center" aria-hidden="true">
            <span class="mx-8">${tickerText}</span>
            <span class="mx-8">${tickerText}</span>
            <span class="mx-8">${tickerText}</span>
          </div>
        </div>
      </div>
      <div class="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-[var(--bg-primary)] to-transparent z-20"></div>
    </div>
  `;
}



