import { getField, optimizeImageUrl, getOptimizedImageSrcSet, cleanFaqQuestion } from '../utils';
import { escapeHtml, sanitizeHtml } from './common';
import {
  HOMEPAGE_APP_LIMIT,
  appMatchesCategory,
  categoryToSlug,
  formatCategoryExplanationHtml,
  getAllPublicCategories,
  getCategoryMetadata,
  isRootAllAppsCategory
} from '../../lib/seoUtils';
import { normalizeUrlSlugSegment } from '../../lib/urlNormalizer';

export interface HomeRenderOptions {
  activeTab?: string;
  isNewAppsRoute?: boolean;
}

export function renderHome(
  apps: any[],
  settings: any,
  _news: any[],
  _videos: any[],
  pageNum: number = 1,
  options?: HomeRenderOptions
): string {
  const heroVisible = settings?.hero_title_visible !== false;
  const heroText = getField(settings, 'hero_title_text') || '';
  const heroSubtitle = getField(settings, 'hero_title_subtitle') || '';
  const bannerItems = settings?.banners || [];

  const activeTab = (options?.activeTab || 'All Apps').trim();
  const activeTabLower = activeTab.toLowerCase();
  const isHomeTab = isRootAllAppsCategory(activeTab);
  const isCategoriesTab = activeTabLower === 'categories';
  const isTopChartsTab = activeTabLower === 'top charts';
  const isSpecificCategoryView = !isHomeTab && !isCategoriesTab && !isTopChartsTab;
  const isNewAppsRoute = Boolean(options?.isNewAppsRoute);

  const sortedAll = [...apps].sort((a, b) => {
    const rawA = parseInt(getField(a, 'serial_number', '999999'), 10);
    const rawB = parseInt(getField(b, 'serial_number', '999999'), 10);
    const sa = !isNaN(rawA) && rawA > 0 ? rawA : 999999;
    const sb = !isNaN(rawB) && rawB > 0 ? rawB : 999999;
    return sa - sb;
  });

  const publicCategories = getAllPublicCategories(settings, sortedAll);

  let sorted = sortedAll;
  if (isNewAppsRoute && isHomeTab) {
    const newOrHot = sortedAll.filter((a: any) => {
      const isNew = a.is_new === true || (a.is_new && typeof a.is_new === 'object' && a.is_new.booleanValue === true);
      const isHot = a.is_hot === true || (a.is_hot && typeof a.is_hot === 'object' && a.is_hot.booleanValue === true);
      return isNew || isHot;
    });
    sorted = newOrHot.length > 0 ? newOrHot : sortedAll.slice(0, HOMEPAGE_APP_LIMIT);
  } else if (isHomeTab) {
    sorted = sortedAll.slice(0, HOMEPAGE_APP_LIMIT);
  } else if (isSpecificCategoryView) {
    sorted = sortedAll.filter((app: any) => appMatchesCategory(app, activeTab));
  }

  let appsHtml = '';
  const pageSize = 24;
  const totalPages = Math.ceil(sorted.length / pageSize) || 1;
  const currentPage = Math.max(1, Math.min(pageNum, totalPages));
  const startIndex = (currentPage - 1) * pageSize;
  const pageApps = sorted.slice(startIndex, startIndex + pageSize);

  pageApps.forEach((app, idx) => {
    const i = startIndex + idx;
    const name = getField(app, 'name');
    const slug = normalizeUrlSlugSegment(getField(app, 'slug') || getField(app, 'id'));
    const category = getField(app, 'category', '');
    const ratingRaw = getField(app, 'rating', '');
    const ratingVal = typeof ratingRaw === 'number' ? ratingRaw : parseFloat(String(ratingRaw));
    const rating = !isNaN(ratingVal) && ratingVal > 0 ? ratingVal.toFixed(1) : '';
    const rawIcon = getField(app, 'icon_url') || '';
    const icon = rawIcon ? optimizeImageUrl(rawIcon, 160) : '';
    const iconSrcSet = rawIcon ? getOptimizedImageSrcSet(rawIcon, [120, 168, 220]) : '';
    const isNew = app.is_new === true || (app.is_new && app.is_new.booleanValue === true);
    const isHot = app.is_hot === true || (app.is_hot && app.is_hot.booleanValue === true);
    const isComingSoonFlag = app.is_coming_soon === true || (app.is_coming_soon && app.is_coming_soon.booleanValue === true);
    const publishDateVal = getField(app, 'publish_date');
    const isActuallyComingSoon = Boolean(isComingSoonFlag && (!publishDateVal || new Date(publishDateVal).getTime() > Date.now()));
    const isVerified = getField(app, 'safety_status', '') === 'Verified';
    const isTopItem = idx < 4;
    const fallbackInitial = (name || '?').substring(0, 1).toUpperCase();

    appsHtml += `
      <div class="relative group z-1">
        <a href="/app/${encodeURIComponent(slug)}" class="flex items-center gap-2.5 xs:gap-3 ml:gap-3.5 sm:gap-4 py-2 xs:py-2.5 ml:py-3 pl-0.5 pr-11 sm:pl-3 sm:pr-12 sm:py-3 mb-0 sm:mb-1 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/40 transition-colors duration-150 rounded-xl relative active:bg-zinc-100 dark:active:bg-zinc-800/60 w-full" title="${escapeHtml(name)}">
          <div class="w-4 xs:w-5 sm:w-6 lg:w-7 text-xs xs:text-[13px] sm:text-sm font-semibold text-zinc-400 dark:text-zinc-500 text-center shrink-0 tabular-nums">
            ${i + 1}
          </div>
          <div class="relative w-[56px] h-[56px] xxs:w-[60px] xxs:h-[60px] xs:w-[64px] xs:h-[64px] ml:w-[68px] ml:h-[68px] sm:w-[76px] sm:h-[76px] lg:w-[82px] lg:h-[82px] shrink-0">
            <div class="w-full h-full rounded-[14px] xs:rounded-[16px] ml:rounded-[17px] sm:rounded-[19px] lg:rounded-[21px] overflow-hidden bg-zinc-100 dark:bg-zinc-800 shadow-sm border border-black/[0.08] dark:border-white/[0.12] relative z-10 flex items-center justify-center">
              ${icon ? `<img src="${escapeHtml(icon)}" ${iconSrcSet ? `srcset="${escapeHtml(iconSrcSet)}" sizes="(max-width: 379px) 60px, (max-width: 419px) 64px, (max-width: 639px) 68px, (max-width: 1023px) 76px, 82px"` : ''} ${isTopItem ? 'loading="eager"' : 'loading="lazy" fetchpriority="low"'} decoding="async" width="82" height="82" class="w-full h-full object-cover block" alt="${escapeHtml(name)} app icon"/>` : `<span class="text-lg font-bold text-zinc-600 dark:text-zinc-300">${escapeHtml(fallbackInitial)}</span>`}
            </div>
            ${isHot && isNew ? `<div class="absolute -top-1 -right-1 z-20 pointer-events-none"><span class="inline-flex items-center rounded-[5px] overflow-hidden ring-1 ring-white/20 font-bold text-[8px] xs:text-[9px] uppercase tracking-wider"><span class="bg-red-600 text-white px-1.5 py-0.5">HOT</span><span class="bg-emerald-700 text-white px-1.5 py-0.5">NEW</span></span></div>` : isHot ? `<div class="absolute -top-1 -right-1 z-20 pointer-events-none"><span class="bg-red-600 text-white text-[8px] xs:text-[9px] font-bold px-1.5 py-0.5 rounded-[5px] ring-1 ring-white/20 uppercase tracking-wider block">HOT</span></div>` : isNew ? `<div class="absolute -top-1 -right-1 z-20 pointer-events-none"><span class="bg-emerald-700 text-white text-[8px] xs:text-[9px] font-bold px-1.5 py-0.5 rounded-[5px] ring-1 ring-white/20 uppercase tracking-wider block">NEW</span></div>` : ''}
          </div>
          <div class="flex-1 min-w-0 flex flex-col justify-center gap-0.5">
            <h3 class="font-semibold text-[14px] xs:text-[15px] ml:text-[15.5px] sm:text-[16px] tracking-tight text-zinc-900 dark:text-zinc-100 truncate w-full">${escapeHtml(name)}</h3>
            ${category ? `<div class="text-[12px] ml:text-[12.5px] sm:text-[13px] font-normal text-zinc-500 dark:text-zinc-400 truncate">${escapeHtml(category)}</div>` : ''}
            ${(rating || isVerified) ? `<div class="flex items-center gap-1 text-[11.5px] xs:text-xs sm:text-[12.5px] font-medium text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
              ${rating ? `<span>${rating}</span><svg class="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-current text-amber-400" viewBox="0 0 24 24" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>` : ''}
              ${isVerified ? `<svg class="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 ${rating ? 'ml-1' : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="Verified"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>` : ''}
            </div>` : ''}
          </div>
          ${isActuallyComingSoon ? `<div class="shrink-0 pr-1"><span class="text-[10px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">Soon</span></div>` : ''}
          <div class="absolute bottom-0 right-4 left-[94px] xxs:left-[98px] xs:left-[110px] ml:left-[118px] sm:left-[144px] lg:left-[154px] border-b border-black/[0.06] dark:border-white/[0.06] opacity-60 transition-opacity group-hover:opacity-0"></div>
        </a>
        <div class="absolute right-0 sm:right-2 top-1/2 -translate-y-1/2 z-20">
          <button type="button" aria-expanded="false" aria-haspopup="menu" class="w-11 h-11 flex items-center justify-center text-zinc-400 dark:text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 rounded-lg transition-colors cursor-pointer relative" aria-label="More options for ${escapeHtml(name || 'application')}">
            <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/></svg>
          </button>
        </div>
      </div>
    `;
  });

  const newApps = sortedAll.filter(a => a.is_new === true || (a.is_new && a.is_new.booleanValue === true));
  let newAdditionsHtml = '';
  if (isHomeTab && newApps.length > 0) {
    newAdditionsHtml = `
      <aside data-nosnippet class="px-0 animate-fade-in">
        <h2 class="text-base xs:text-lg sm:text-xl font-bold tracking-tight mb-2 xs:mb-3 mt-1.5 xs:mt-3 sm:mt-4 text-zinc-900 dark:text-zinc-100 px-0">
          New Additions
        </h2>
        <div class="flex overflow-x-auto gap-2.5 xs:gap-3 ml:gap-3.5 sm:gap-4 md:gap-5 px-2.5 xs:px-3 ml:px-4 sm:px-1 pt-2 pb-2 mb-1.5 scrollbar-none snap-x snap-mandatory -mx-2.5 xs:-mx-3 ml:-mx-4 sm:mx-0 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
          ${newApps.slice(0, 10).map((app, index) => {
            const nSlug = normalizeUrlSlugSegment(getField(app, 'slug') || getField(app, 'id'));
            const nName = getField(app, 'name');
            const nRawIcon = getField(app, 'icon_url');
            const nIcon = nRawIcon ? optimizeImageUrl(nRawIcon, 160) : '';
            const nIconSrcSet = nRawIcon ? getOptimizedImageSrcSet(nRawIcon, [120, 180, 240]) : '';
            const nIsHot = app.is_hot === true || (app.is_hot && app.is_hot.booleanValue === true);
            const nIsNew = app.is_new === true || (app.is_new && app.is_new.booleanValue === true);
            const nInitial = (nName || 'A').substring(0, 1).toUpperCase();
            return `
              <div class="flex-none w-[72px] xxs:w-[76px] xs:w-[82px] ml:w-[88px] sm:w-[98px] md:w-[106px] lg:w-[112px] snap-start">
                <a href="/app/${encodeURIComponent(nSlug)}" class="flex flex-col gap-1.5 xs:gap-2 group" title="${escapeHtml(nName)}">
                  <div class="relative w-full aspect-square">
                    <div class="w-full h-full rounded-[16px] xs:rounded-[19px] ml:rounded-[21px] sm:rounded-[24px] md:rounded-[26px] overflow-hidden bg-zinc-100 dark:bg-zinc-800 border border-black/[0.08] dark:border-white/[0.12] shadow-sm group-hover:shadow-[0_8px_20px_-8px_rgba(0,0,0,0.12)] transition-all flex items-center justify-center">
                      ${nIcon ? `<img src="${escapeHtml(nIcon)}" ${nIconSrcSet ? `srcset="${escapeHtml(nIconSrcSet)}" sizes="(max-width: 379px) 76px, (max-width: 419px) 82px, (max-width: 639px) 88px, (max-width: 1023px) 106px, 112px"` : ''} ${index < 6 ? 'loading="eager"' : 'loading="lazy"'} ${index === 0 ? 'fetchpriority="high"' : 'fetchpriority="low"'} decoding="async" width="112" height="112" class="w-full h-full object-cover group-hover:-translate-y-0.5 transition-transform duration-300 block" alt="${escapeHtml(nName)}"/>` : `<span class="text-lg font-bold text-zinc-600 dark:text-zinc-300">${escapeHtml(nInitial)}</span>`}
                    </div>
                    ${nIsHot && nIsNew ? `<div class="absolute -top-1 -right-1 z-20 pointer-events-none"><span class="inline-flex items-center rounded-[5px] overflow-hidden ring-1 ring-white/20 font-bold text-[8px] sm:text-[9px] uppercase tracking-wider"><span class="bg-red-600 text-white px-1.5 py-0.5">HOT</span><span class="bg-emerald-700 text-white px-1.5 py-0.5">NEW</span></span></div>` : nIsHot ? `<div class="absolute -top-1 -right-1 z-20 pointer-events-none"><span class="bg-red-600 text-white text-[8px] sm:text-[9px] font-bold px-1.5 py-0.5 rounded-[5px] ring-1 ring-white/20 uppercase tracking-wider block">HOT</span></div>` : nIsNew ? `<div class="absolute -top-1 -right-1 z-20 pointer-events-none"><span class="bg-emerald-700 text-white text-[8px] sm:text-[9px] font-bold px-1.5 py-0.5 rounded-[5px] ring-1 ring-white/20 uppercase tracking-wider block">NEW</span></div>` : ''}
                  </div>
                  <div class="px-0.5 text-center"><h3 class="text-[11px] xs:text-[12px] ml:text-[12.5px] sm:text-[13px] font-semibold text-zinc-800 dark:text-zinc-200 line-clamp-2 leading-tight">${escapeHtml(nName)}</h3></div>
                </a>
              </div>
            `;
          }).join('')}
        </div>
      </aside>
    `;
  }

  let featuredBannerHtml = '';
  if (isHomeTab && Array.isArray(bannerItems) && bannerItems.length > 0) {
    const rawBannerImg = bannerItems[0]?.image || bannerItems[0]?.image_url || '';
    const bannerSrc = optimizeImageUrl(rawBannerImg, 800);
    const bannerSrcSet = getOptimizedImageSrcSet(rawBannerImg, [480, 720, 1024, 1440]);
    const bannerTitle = bannerItems[0]?.title || '';
    const bannerSubtitle = bannerItems[0]?.subtitle || '';
    featuredBannerHtml = `
      <div class="w-full relative px-0 mb-3.5 ml:mb-4 sm:mb-6 group/carousel select-none">
        <div class="w-full overflow-hidden rounded-xl sm:rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-900 relative h-[152px] xxs:h-[162px] xs:h-[176px] ml:h-[192px] sm:h-[224px] md:h-[252px] lg:h-[272px] touch-pan-y">
          <div class="flex h-full w-full">
            <div class="w-full shrink-0 h-full relative">
              <a href="${escapeHtml(bannerItems[0]?.link || '/')}" class="h-full block flex-shrink-0">
                <div class="w-full h-full relative overflow-hidden select-none pointer-events-none bg-gradient-to-br from-slate-900 via-blue-950 to-zinc-900">
                  ${rawBannerImg ? `<img src="${escapeHtml(bannerSrc)}" ${bannerSrcSet ? `srcset="${escapeHtml(bannerSrcSet)}" sizes="(max-width: 639px) 96vw, (max-width: 1279px) 94vw, 1216px"` : ''} alt="${escapeHtml(bannerTitle || 'Featured banner')}" width="1024" height="420" loading="eager" fetchpriority="high" decoding="async" class="absolute inset-0 w-full h-full object-cover transition-transform duration-700 pointer-events-none"/>` : ''}
                  <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent"></div>
                  <div class="absolute inset-x-0 bottom-0 p-4 pb-6 sm:p-5 sm:pb-8 flex flex-col justify-end">
                    <span class="text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-wider text-white/75 mb-1 block text-left">
                      Featured
                    </span>
                    <div>
                      <h3 class="text-white text-[15px] xs:text-base ml:text-lg sm:text-xl md:text-2xl font-bold tracking-tight leading-snug mb-0.5 text-left line-clamp-1">${escapeHtml(bannerTitle)}</h3>
                      ${bannerSubtitle ? `<p class="text-white/80 text-[11px] xs:text-xs sm:text-sm font-normal leading-tight line-clamp-1 text-left">${escapeHtml(bannerSubtitle)}</p>` : ''}
                    </div>
                  </div>
                </div>
              </a>
            </div>
          </div>
        </div>
        ${bannerItems.length > 1 ? `
          <div class="absolute bottom-1.5 left-0 right-0 flex justify-center gap-1.5 z-10">
            ${bannerItems.map((_: any, bi: number) => `
              <button type="button" class="group/dot focus:outline-none cursor-pointer p-1.5" aria-label="Go to slide ${bi + 1}">
                <div class="h-1.5 rounded-full transition-all duration-300 ${bi === 0 ? 'w-[18px] bg-white' : 'w-[6px] bg-white/45'}"></div>
              </button>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;
  }

  const rawCategories = Array.isArray(settings?.categories)
    ? settings.categories.map((c: string) => String(c || '').trim()).filter(Boolean)
    : [];

  const tabsBase = rawCategories.length === 0
    ? []
    : (rawCategories.some((c: string) => isRootAllAppsCategory(c)) ? [...rawCategories] : ['All Apps', ...rawCategories]);

  if (
    activeTab &&
    !isHomeTab &&
    !tabsBase.some((t: string) => String(t || '').toLowerCase().trim() === activeTabLower)
  ) {
    if (tabsBase.length === 0) tabsBase.push('All Apps');
    tabsBase.push(activeTab);
  }
  const seenTab = new Set<string>();
  const categories = tabsBase.filter((tab: string) => {
    const l = String(tab || '').toLowerCase().trim();
    if (seenTab.has(l)) return false;
    seenTab.add(l);
    return true;
  });

  const getTabHref = (tab: string): string => {
    const lower = String(tab || '').toLowerCase().trim();
    if (isRootAllAppsCategory(tab)) return '/';
    if (lower === 'categories') return '/categories';
    if (lower === 'top charts') return '/?tab=Top%20Charts';
    const slug = categoryToSlug(tab);
    return slug ? `/category/${encodeURIComponent(slug)}` : '/';
  };

  const categoryTabsHtml = categories.length > 1 ? `
    <div class="h-0 w-full" aria-hidden="true"></div>
    <nav aria-label="Application categories" class="mb-3 sm:mb-4 sticky top-14 sm:top-16 z-30 bg-[var(--bg-primary)] -mx-2.5 px-2.5 xs:-mx-3 xs:px-3 ml:-mx-4 ml:px-4 sm:mx-0 sm:px-0 border-b border-zinc-200/80 dark:border-zinc-800/80">
      <div class="flex overflow-x-auto no-scrollbar gap-5 sm:gap-7">
        ${categories.map((c: string) => {
          const lower = String(c || '').toLowerCase().trim();
          const isSelected = lower === activeTabLower;
          return `<a href="${getTabHref(c)}"${isSelected ? ' aria-current="page"' : ''} class="whitespace-nowrap min-h-[44px] py-2.5 text-[13px] sm:text-sm transition-colors border-b-2 -mb-px no-underline inline-flex items-center cursor-pointer shrink-0 ${isSelected ? 'border-zinc-900 dark:border-white text-zinc-950 dark:text-white font-semibold' : 'border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 font-medium'}">${escapeHtml(c)}</a>`;
        }).join('')}
      </div>
    </nav>
  ` : '<div class="h-0 w-full" aria-hidden="true"></div>';

  const heroStyle = getField(settings, 'hero_title_style') || 'modern';
  const heroColor = getField(settings, 'hero_title_color') || 'classic-dark';
  let heroStyleClasses = 'font-sans font-bold tracking-tight text-center leading-tight text-lg xs:text-xl ml:text-[22px] sm:text-2xl md:text-3xl';
  if (heroStyle === 'modern') {
    heroStyleClasses = 'font-sans font-extrabold tracking-tight text-center leading-tight text-lg xs:text-xl ml:text-[22px] sm:text-2xl md:text-3xl';
  } else if (heroStyle === 'serif') {
    heroStyleClasses = 'font-serif font-bold text-center leading-tight text-lg xs:text-xl ml:text-[22px] sm:text-2xl md:text-3xl';
  } else if (heroStyle === 'mono') {
    heroStyleClasses = 'font-mono font-bold uppercase text-center tracking-tight leading-tight text-base xs:text-lg ml:text-xl sm:text-2xl';
  }

  let heroColorClasses = 'text-zinc-900 dark:text-zinc-50';
  if (heroColor === 'emerald-indigo') {
    heroColorClasses = 'text-emerald-700 dark:text-emerald-400';
  } else if (heroColor === 'neon-sky') {
    heroColorClasses = 'text-sky-700 dark:text-sky-400';
  } else if (heroColor === 'sunset-fire') {
    heroColorClasses = 'text-orange-700 dark:text-orange-400';
  } else if (heroColor === 'cosmic-purple') {
    heroColorClasses = 'text-violet-700 dark:text-violet-400';
  }

  let topHeadingHtml = '';
  if (isSpecificCategoryView) {
    const catMeta = getCategoryMetadata(activeTab, settings);
    const catHeading = catMeta?.heading?.trim() || activeTab;
    const catDescHtml = catMeta?.description ? sanitizeHtml(formatCategoryExplanationHtml(catMeta.description)) : '';
    topHeadingHtml = `
      <header class="mb-3 sm:mb-4 pt-1">
        <nav aria-label="Breadcrumb" class="flex items-center flex-wrap gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 mb-2">
          <a href="/" class="hover:text-blue-600 dark:hover:text-blue-400 no-underline transition-colors">Home</a>
          <svg class="w-3.5 h-3.5 shrink-0 opacity-60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
          <a href="/categories" class="hover:text-blue-600 dark:hover:text-blue-400 no-underline transition-colors">Categories</a>
          <svg class="w-3.5 h-3.5 shrink-0 opacity-60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
          <span class="font-semibold text-zinc-800 dark:text-zinc-200 truncate" aria-current="page">${escapeHtml(activeTab)}</span>
        </nav>
        <div class="rounded-xl bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 px-4 sm:px-5 py-3.5 sm:py-4">
          <div class="flex items-baseline justify-between gap-3 flex-wrap">
            <h1 class="text-lg xs:text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight m-0">${escapeHtml(catHeading)}</h1>
            <span class="text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">${sorted.length} ${sorted.length === 1 ? 'App' : 'Apps'}</span>
          </div>
          ${catDescHtml ? `<div class="mt-2.5 pt-2.5 border-t border-zinc-100 dark:border-zinc-800/80 rich-html-boundary max-w-none text-[13.5px] sm:text-[14.5px] text-zinc-700 dark:text-zinc-300 leading-relaxed select-text">${catDescHtml}</div>` : ''}
        </div>
      </header>
    `;
  } else if (isCategoriesTab) {
    topHeadingHtml = `
      <header class="mb-3 sm:mb-4 pt-1">
        <nav aria-label="Breadcrumb" class="flex items-center flex-wrap gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 mb-2">
          <a href="/" class="hover:text-zinc-900 dark:hover:text-zinc-100 no-underline transition-colors">Home</a>
          <svg class="w-3.5 h-3.5 shrink-0 opacity-60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
          <span class="font-semibold text-zinc-800 dark:text-zinc-200" aria-current="page">Categories</span>
        </nav>
        <div class="flex items-baseline justify-between gap-3 flex-wrap">
          <h1 class="text-lg xs:text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight m-0">Categories</h1>
          <span class="text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">${publicCategories.length} ${publicCategories.length === 1 ? 'Category' : 'Categories'}</span>
        </div>
      </header>
    `;
  } else if (isNewAppsRoute && isHomeTab) {
    topHeadingHtml = `
      <header class="mb-3 sm:mb-4 pt-1">
        <nav aria-label="Breadcrumb" class="flex items-center flex-wrap gap-1.5 text-xs text-zinc-600 dark:text-zinc-400 mb-2">
          <a href="/" class="hover:text-zinc-900 dark:hover:text-zinc-100 no-underline transition-colors">Home</a>
          <svg class="w-3.5 h-3.5 shrink-0 opacity-60" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
          <span class="font-semibold text-zinc-800 dark:text-zinc-200" aria-current="page">New Apps</span>
        </nav>
        <div class="flex items-baseline justify-between gap-3 flex-wrap">
          <h1 class="text-lg xs:text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight m-0">New Apps</h1>
          <span class="text-xs font-medium text-zinc-600 dark:text-zinc-400 tabular-nums">${sorted.length} ${sorted.length === 1 ? 'App' : 'Apps'}</span>
        </div>
      </header>
    `;
  } else if (heroVisible && (heroText || heroSubtitle)) {
    topHeadingHtml = `
      <div class="w-full relative py-2 sm:py-3 px-2 sm:px-4 flex flex-col items-center justify-center text-center my-0">
        <div class="max-w-3xl mx-auto flex flex-col items-center justify-center gap-1">
          <h1 class="${heroStyleClasses} ${heroColorClasses} select-text block max-w-3xl [text-wrap:balance]">
            ${escapeHtml(heroText)}
          </h1>
          ${heroSubtitle ? `<p class="text-[11px] sm:text-xs font-medium tracking-wide text-zinc-500 dark:text-zinc-400 max-w-2xl select-text leading-snug">${escapeHtml(heroSubtitle)}</p>` : ''}
        </div>
      </div>
    `;
  }

  const filterBarHeading = isTopChartsTab ? 'Top Charts' : activeTab;
  const filterBarHtml = (isCategoriesTab || sorted.length === 0) ? '' : `
    <div class="px-0 mb-3 sm:mb-4 mt-0.5 flex flex-wrap items-center gap-2 sm:gap-3 ${isHomeTab ? 'justify-end' : 'justify-between'}">
      ${!isHomeTab ? `<h2 class="text-base sm:text-lg font-semibold tracking-tight text-zinc-950 dark:text-zinc-100 m-0">${escapeHtml(filterBarHeading)}</h2>` : ''}
      <div class="flex items-center gap-2 flex-wrap">
        <div class="relative">
          <div class="flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg px-3 py-1 text-xs sm:text-[13px] font-medium text-zinc-700 dark:text-zinc-300 select-none tabular-nums">
            <span class="flex items-center gap-1.5 whitespace-nowrap" aria-hidden="true">
              <svg class="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
              <span>Rating: All</span>
            </span>
            <svg class="w-3.5 h-3.5 text-zinc-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
          </div>
        </div>
        <div class="relative">
          <div class="flex items-center gap-1.5 min-h-[40px] sm:min-h-[36px] bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg px-3 py-1 text-xs sm:text-[13px] font-medium text-zinc-700 dark:text-zinc-300 select-none">
            <span class="flex items-center gap-1.5 whitespace-nowrap" aria-hidden="true">
              <svg class="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="21" x2="14" y1="4" y2="4"/><line x1="10" x2="3" y1="4" y2="4"/><line x1="21" x2="12" y1="12" y2="12"/><line x1="8" x2="3" y1="12" y2="12"/><line x1="21" x2="16" y1="20" y2="20"/><line x1="12" x2="3" y1="20" y2="20"/><line x1="14" x2="14" y1="2" y2="6"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="16" x2="16" y1="18" y2="22"/></svg>
              <span>Recommended</span>
            </span>
            <svg class="w-3.5 h-3.5 text-zinc-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
          </div>
        </div>
      </div>
    </div>
  `;

  const renderCategoryCardsGrid = () => {
    if (publicCategories.length === 0) {
      return `
        <div class="p-8 text-center rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800">
          <p class="text-sm font-medium text-zinc-500 dark:text-zinc-400">
            No categories configured yet.
          </p>
        </div>
      `;
    }
    return `
      <div class="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5 px-0">
        ${publicCategories.map((cat: string) => {
          const slug = categoryToSlug(cat);
          const href = slug ? `/category/${encodeURIComponent(slug)}` : '/categories';
          const appCount = sortedAll.filter((app: any) => appMatchesCategory(app, cat)).length;
          const cMeta = getCategoryMetadata(cat, settings);
          const descPreview = cMeta?.meta_description?.trim() || '';
          return `
            <a href="${href}" class="group flex items-center justify-between gap-3 px-4 py-3.5 min-h-[60px] rounded-xl bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 text-left transition-colors duration-150 cursor-pointer no-underline">
              <div class="min-w-0 flex-1">
                <div class="flex items-baseline justify-between gap-2 min-w-0">
                  <span class="font-semibold text-[14px] sm:text-[15px] text-zinc-900 dark:text-zinc-100 truncate">${escapeHtml(cat)}</span>
                  ${sortedAll.length > 0 ? `<span class="text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">${appCount} ${appCount === 1 ? 'app' : 'apps'}</span>` : ''}
                </div>
                ${descPreview ? `<p class="mt-1 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">${escapeHtml(descPreview)}</p>` : ''}
              </div>
              <svg class="w-4 h-4 text-zinc-400 dark:text-zinc-500 group-hover:text-zinc-700 dark:group-hover:text-zinc-300 shrink-0 transition-colors" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
            </a>
          `;
        }).join('')}
      </div>
    `;
  };

  let mainContentHtml = '';
  if (isCategoriesTab) {
    mainContentHtml = renderCategoryCardsGrid();
  } else if (isTopChartsTab) {
    mainContentHtml = `
      <div class="space-y-1 px-0 sm:px-1">
        ${sorted.length > 0 ? appsHtml : `
          <div class="py-12 px-6 text-center bg-zinc-50/70 dark:bg-zinc-900/50 rounded-xl mt-4 border border-zinc-200 dark:border-zinc-800">
            <h2 class="text-base font-semibold text-zinc-900 dark:text-zinc-100">No applications available yet</h2>
          </div>
        `}
      </div>
    `;
  } else if (isHomeTab) {
    mainContentHtml = `
      <div class="px-0 sm:px-1">
        ${sorted.length > 0 ? `<h2 class="sr-only">${isNewAppsRoute ? 'Latest Applications' : 'Applications'}</h2>` : ''}
        <div class="space-y-1.5">
          ${sorted.length > 0 ? appsHtml : `
            <div class="py-12 px-6 text-center bg-zinc-50/70 dark:bg-zinc-900/50 rounded-xl mt-3 border border-zinc-200 dark:border-zinc-800">
              <h2 class="text-base font-semibold text-zinc-900 dark:text-zinc-100">No applications available yet</h2>
            </div>
          `}
        </div>
      </div>
    `;
  } else {
    mainContentHtml = `
      <div class="space-y-1.5 px-0 sm:px-1">
        ${sorted.length > 0 ? appsHtml : `
          <div class="text-center py-12 px-4 rounded-xl bg-zinc-50/70 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800">
            <p class="text-sm sm:text-base font-semibold text-zinc-800 dark:text-zinc-200 mb-3">No apps found in ${escapeHtml(activeTab)}</p>
            <a href="/" class="min-h-[40px] inline-flex items-center px-4 py-2 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer no-underline">Browse All Apps</a>
          </div>
        `}
      </div>
    `;
  }

  const remainingApps = isCategoriesTab ? [] : sorted.slice(startIndex + pageSize);
  const fullDirectoryHtml = remainingApps.length > 0 ? `
    <nav aria-label="Complete Application Directory" data-nosnippet class="mt-8 pt-6 border-t border-zinc-200/80 dark:border-zinc-800/80 [contain:layout_style]">
      <h2 class="text-xs sm:text-sm font-bold text-zinc-700 dark:text-zinc-300 mb-3 uppercase tracking-wider">More Applications in Catalog (${remainingApps.length})</h2>
      <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
        ${remainingApps.map((app) => {
          const rSlug = normalizeUrlSlugSegment(getField(app, 'slug') || getField(app, 'id'));
          const rName = getField(app, 'name');
          return `<a href="/app/${encodeURIComponent(rSlug)}" class="min-h-[38px] flex items-center px-3 py-1.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 hover:bg-blue-50 dark:hover:bg-blue-950/30 border border-zinc-200/60 dark:border-zinc-800/60 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-blue-600 dark:hover:text-blue-400 truncate no-underline transition-colors"><span class="truncate">${escapeHtml(rName)}</span></a>`;
        }).join('')}
      </div>
    </nav>
  ` : '';

  const paginationBasePath = isSpecificCategoryView
    ? `/category/${encodeURIComponent(categoryToSlug(activeTab))}`
    : isNewAppsRoute
    ? '/new-apps'
    : '/';

  const hasOverflowBeyondHomeCap = isHomeTab && !isNewAppsRoute && sortedAll.length > HOMEPAGE_APP_LIMIT;

  const paginationOrCaughtUpHtml = isCategoriesTab ? '' : (totalPages > 1 ? `
    <div class="py-8 flex flex-col items-center justify-center min-h-[72px]">
      <nav aria-label="Catalog pagination" class="flex items-center justify-center gap-2">
        ${currentPage > 1 ? `<a href="${currentPage === 2 ? paginationBasePath : `${paginationBasePath}?page=${currentPage - 1}`}" class="px-3.5 py-1.5 rounded-xl border border-black/10 dark:border-white/10 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition no-underline">Previous</a>` : ''}
        <span class="text-xs text-zinc-500 font-medium px-2">Page ${currentPage} of ${totalPages}</span>
        ${currentPage < totalPages ? `<a href="${paginationBasePath}?page=${currentPage + 1}" class="px-3.5 py-1.5 rounded-xl border border-black/10 dark:border-white/10 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition no-underline">Next</a>` : ''}
      </nav>
    </div>
  ` : (sorted.length > 0 ? `
    <div class="pt-4 pb-2 flex flex-col items-center justify-center text-center">
      <div class="flex items-center gap-3 w-full max-w-xs justify-center mb-1">
        <div class="h-px flex-1 bg-slate-200 dark:bg-zinc-800"></div>
        <span class="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">${hasOverflowBeyondHomeCap ? `Top ${HOMEPAGE_APP_LIMIT} Shown` : 'You&#039;re all caught up'}</span>
        <div class="h-px flex-1 bg-slate-200 dark:bg-zinc-800"></div>
      </div>
      <p class="text-xs text-slate-500 dark:text-zinc-400">${hasOverflowBeyondHomeCap ? `Showing top ${sorted.length} of ${sortedAll.length} applications. Explore remaining apps by category below.` : `Showing ${sorted.length} ${sorted.length === 1 ? 'application' : 'applications'}`}</p>
    </div>
  ` : ''));

  const browseCategoriesSectionHtml = (isHomeTab && !isNewAppsRoute && publicCategories.length > 0) ? `
    <section aria-labelledby="home-categories-heading" class="mt-7 sm:mt-10 pt-6 sm:pt-8 border-t border-zinc-200/80 dark:border-zinc-800/80">
      <div class="flex items-baseline justify-between gap-3 mb-3.5 sm:mb-4">
        <h2 id="home-categories-heading" class="text-base xs:text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight truncate m-0">Browse by Category</h2>
        <a href="/categories" class="inline-flex items-center gap-0.5 text-xs sm:text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 no-underline shrink-0 transition-colors">
          <span>All Categories</span>
          <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>
        </a>
      </div>
      ${renderCategoryCardsGrid()}
    </section>
  ` : '';

  const validFaqs = Array.isArray(settings?.website_faqs)
    ? settings.website_faqs.filter((f: any) => f && f.question && f.answer)
    : [];

  return `
    <div class="select-none min-h-screen">
      ${topHeadingHtml}
      ${featuredBannerHtml}
      ${newAdditionsHtml}
      ${categoryTabsHtml}
      ${filterBarHtml}
      ${mainContentHtml}
      ${paginationOrCaughtUpHtml}
      ${fullDirectoryHtml}
      ${browseCategoriesSectionHtml}

      ${validFaqs.length > 0 ? `
        <section aria-labelledby="home-faq-heading" class="mt-7 sm:mt-10 mb-6 pt-6 sm:pt-8 border-t border-zinc-200/80 dark:border-zinc-800/80 w-full text-left">
          <div class="flex items-baseline justify-between gap-3 mb-3.5 sm:mb-4">
            <h2 id="home-faq-heading" class="text-base xs:text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight truncate">Frequently Asked Questions</h2>
            <span class="text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">${validFaqs.length} ${validFaqs.length === 1 ? 'Question' : 'Questions'}</span>
          </div>
          <div class="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 divide-y divide-zinc-200/80 dark:divide-zinc-800 overflow-hidden">
            ${validFaqs.map((faq: any, idx: number) => {
              const numLabel = String(idx + 1).padStart(2, '0');
              return `
                <details class="group open:bg-zinc-50/50 dark:open:bg-zinc-900/80 transition-colors duration-150"${idx === 0 ? ' open' : ''}>
                  <summary class="list-none [&::-webkit-details-marker]:hidden w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4 min-h-[50px] text-left cursor-pointer select-none focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-zinc-400 hover:bg-zinc-50/80 dark:hover:bg-white/[0.02] transition-colors">
                    <h3 class="flex items-baseline gap-2.5 sm:gap-3 min-w-0 flex-1 m-0">
                      <span class="text-xs font-semibold text-zinc-400 dark:text-zinc-500 tabular-nums shrink-0">${numLabel}.</span>
                      <span class="text-[13.5px] xs:text-[14px] sm:text-[15px] font-semibold text-zinc-900 dark:text-zinc-100 leading-snug break-words">${escapeHtml(cleanFaqQuestion(faq.question))}</span>
                    </h3>
                    <svg aria-hidden="true" class="w-4 h-4 text-zinc-400 dark:text-zinc-500 shrink-0 group-open:rotate-180 group-open:text-zinc-700 dark:group-open:text-zinc-200 transition-transform duration-200" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>
                  </summary>
                  <div class="px-4 sm:px-5 pb-4 pt-0.5 sm:pl-[46px] text-[13.5px] sm:text-[14.5px] text-zinc-600 dark:text-zinc-300 leading-relaxed select-text">
                    <div class="rich-html-boundary open-page-body max-w-none w-full break-words whitespace-normal text-[13.5px] sm:text-[14.5px]">
                      ${sanitizeHtml(String(faq.answer || ''))}
                    </div>
                  </div>
                </details>
              `;
            }).join('')}
          </div>
        </section>
      ` : ''}
    </div>
  `;
}

export function renderCategory(categoryName: string, _categorySlug: string, categoryApps: any[], settings: any): string {
  const siteTitle = getField(settings, 'site_title') || '';
  
  let appsHtml = '';
  const sorted = [...categoryApps].sort((a, b) => {
    const rawA = parseInt(getField(a, 'serial_number', '999999'), 10);
    const rawB = parseInt(getField(b, 'serial_number', '999999'), 10);
    const sa = !isNaN(rawA) && rawA > 0 ? rawA : 999999;
    const sb = !isNaN(rawB) && rawB > 0 ? rawB : 999999;
    return sa - sb;
  });
  
  sorted.forEach((app, i) => {
    const name = getField(app, 'name');
    const slug = normalizeUrlSlugSegment(getField(app, 'slug') || getField(app, 'id'));
    const category = getField(app, 'category');
    const ratingRaw = getField(app, 'rating', '');
    const ratingVal = typeof ratingRaw === 'number' ? ratingRaw : parseFloat(String(ratingRaw));
    const rating = !isNaN(ratingVal) && ratingVal > 0 ? ratingVal.toFixed(1) : '';
    const rawIcon = getField(app, 'icon_url') || '';
    const icon = rawIcon ? optimizeImageUrl(rawIcon, 128) : '';
    const isNew = app.is_new === true || (app.is_new && app.is_new.booleanValue === true);
    const isTopItem = i < 4;
    
    appsHtml += `
      <a href="/app/${encodeURIComponent(slug)}" class="flex items-center gap-4 p-4 hover:bg-black/5 dark:hover:bg-white/5 rounded-2xl transition border-b border-black/5 dark:border-white/5 text-left" title="${escapeHtml(name)} review and details">
        <span class="text-sm font-bold text-zinc-400 shrink-0 w-8 text-center">${i + 1}</span>
        ${icon ? `<img src="${escapeHtml(icon)}" ${isTopItem ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"'} decoding="async" width="64" height="64" class="w-16 h-16 rounded-[18px] object-cover bg-white shadow-sm shrink-0" alt="${escapeHtml(name)} app icon"/>` : `<div class="w-16 h-16 rounded-[18px] bg-zinc-100 dark:bg-zinc-800 shrink-0" aria-hidden="true"></div>`}
        <div class="flex-1 min-w-0">
          <h3 class="font-bold text-base text-zinc-900 dark:text-zinc-100 truncate">${escapeHtml(name)}</h3>
          ${category ? `<p class="text-xs text-zinc-500 truncate">${escapeHtml(category)}</p>` : ''}
          ${(rating || isNew) ? `<div class="flex items-center gap-1.5 text-xs text-zinc-500 mt-1">
            ${rating ? `<span>${escapeHtml(rating)}</span><span class="text-amber-500 font-bold">★</span>` : ''}
            ${isNew ? `<span class="bg-blue-500/10 text-blue-600 text-[10px] font-bold px-1.5 py-0.5 rounded">NEW</span>` : ''}
          </div>` : ''}
        </div>
        <span class="bg-black/5 dark:bg-white/10 text-zinc-900 dark:text-zinc-100 px-4 py-1 text-xs font-bold rounded-full select-none">DETAILS</span>
      </a>
    `;
  });

  return `
    <div class="max-w-4xl mx-auto py-6 px-2 sm:px-4">
      <nav aria-label="Breadcrumb" class="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 mb-6">
        <a href="/" class="hover:text-blue-600">Home</a>
        <span>/</span>
        <a href="/categories" class="hover:text-blue-600">Categories</a>
        <span>/</span>
        <span class="font-bold text-zinc-800 dark:text-zinc-200">${escapeHtml(categoryName)}</span>
      </nav>
      <div class="text-center py-8 mb-6 bg-white dark:bg-zinc-900 rounded-[28px] border border-black/5 p-6 shadow-sm">
        <h1 class="text-3xl sm:text-4xl font-extrabold text-zinc-900 dark:text-white mb-2">${escapeHtml(categoryName)} Apps & Reviews</h1>
        <p class="text-sm text-zinc-500 dark:text-zinc-400 max-w-2xl mx-auto">Explore all ${categoryApps.length} verified ${escapeHtml(categoryName)} applications, ratings, download specifications, and reviews.</p>
      </div>
      <div class="bg-white dark:bg-zinc-900 p-6 rounded-[28px] border border-black/5 shadow-sm">
        <div class="flex flex-col">${appsHtml || '<p class="text-center text-zinc-400 py-10">No applications listed under this category.</p>'}</div>
      </div>
    </div>
  `;
}

export function renderNewApps(newApps: any[], settings: any): string {
  const siteTitle = getField(settings, 'site_title') || '';
  
  let appsHtml = '';
  newApps.forEach((app, i) => {
    const name = getField(app, 'name');
    const slug = normalizeUrlSlugSegment(getField(app, 'slug') || getField(app, 'id'));
    const category = getField(app, 'category');
    const ratingRaw = getField(app, 'rating', '');
    const ratingVal = typeof ratingRaw === 'number' ? ratingRaw : parseFloat(String(ratingRaw));
    const rating = !isNaN(ratingVal) && ratingVal > 0 ? ratingVal.toFixed(1) : '';
    const rawIcon = getField(app, 'icon_url') || '';
    const icon = rawIcon ? optimizeImageUrl(rawIcon, 128) : '';
    const isTopItem = i < 4;
    
    appsHtml += `
      <a href="/app/${encodeURIComponent(slug)}" class="flex items-center gap-4 p-4 hover:bg-black/5 dark:hover:bg-white/5 rounded-2xl transition border-b border-black/5 dark:border-white/5 text-left" title="${escapeHtml(name)} review and details">
        <span class="text-sm font-bold text-zinc-400 shrink-0 w-8 text-center">${i + 1}</span>
        ${icon ? `<img src="${escapeHtml(icon)}" ${isTopItem ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"'} decoding="async" width="64" height="64" class="w-16 h-16 rounded-[18px] object-cover bg-white shadow-sm shrink-0" alt="${escapeHtml(name)} app icon"/>` : `<div class="w-16 h-16 rounded-[18px] bg-zinc-100 dark:bg-zinc-800 shrink-0" aria-hidden="true"></div>`}
        <div class="flex-1 min-w-0">
          <h3 class="font-bold text-base text-zinc-900 dark:text-zinc-100 truncate">${escapeHtml(name)}</h3>
          ${category ? `<p class="text-xs text-zinc-500 truncate">${escapeHtml(category)}</p>` : ''}
          <div class="flex items-center gap-1.5 text-xs text-zinc-500 mt-1">
            ${rating ? `<span>${escapeHtml(rating)}</span><span class="text-amber-500 font-bold">★</span>` : ''}
            <span class="bg-blue-500/10 text-blue-600 text-[10px] font-bold px-1.5 py-0.5 rounded">NEW</span>
          </div>
        </div>
        <span class="bg-black/5 dark:bg-white/10 text-zinc-900 dark:text-zinc-100 px-4 py-1 text-xs font-bold rounded-full select-none">DETAILS</span>
      </a>
    `;
  });

  return `
    <div class="max-w-4xl mx-auto py-6 px-2 sm:px-4">
      <nav aria-label="Breadcrumb" class="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400 mb-6">
        <a href="/" class="hover:text-blue-600">Home</a>
        <span>/</span>
        <span class="font-bold text-zinc-800 dark:text-zinc-200">New Apps</span>
      </nav>
      <div class="text-center py-8 mb-6 bg-white dark:bg-zinc-900 rounded-[28px] border border-black/5 p-6 shadow-sm">
        <h1 class="text-3xl sm:text-4xl font-extrabold text-zinc-900 dark:text-white mb-2">Newly Added & Updated Applications</h1>
        <p class="text-sm text-zinc-500 dark:text-zinc-400 max-w-2xl mx-auto">Discover the latest verified applications.</p>
      </div>
      <div class="bg-white dark:bg-zinc-900 p-6 rounded-[28px] border border-black/5 shadow-sm">
        <div class="flex flex-col">${appsHtml || '<p class="text-center text-zinc-400 py-10">No new applications available.</p>'}</div>
      </div>
    </div>
  `;
}
