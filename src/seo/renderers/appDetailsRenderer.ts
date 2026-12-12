import { getField, optimizeImageUrl, getOptimizedImageSrcSet, stripHtml, cleanFaqQuestion, generateNaturalStarDistribution } from '../utils';
import { resolveAppSlug, computeSimilarApps, checkAppIsNew, checkAppIsHot, extractPrimaryCategory } from '../../lib/slugResolver';
import { categoryToSlug, isRootAllAppsCategory } from '../../lib/seoUtils';
import { getRelatedNewsForApp } from '../../lib/newsUtils';
import communityCatalogStats from '../../lib/communityCatalogStats.json';
import { formatReviewDate } from '../../lib/communityFirebase';
import { escapeHtml, sanitizeHtml } from './common';

const AVATAR_COLORS = [
  'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border border-zinc-200/80 dark:border-zinc-700',
  'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700',
  'bg-stone-100 dark:bg-stone-800/80 text-stone-700 dark:text-stone-200 border border-stone-200/80 dark:border-stone-700',
  'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/70',
];

function getAvatarStyle(name: string): string {
  const index = name ? name.toLowerCase().charCodeAt(0) % AVATAR_COLORS.length : 0;
  return AVATAR_COLORS[index];
}

const RICH_HTML_CONTENT_STYLE = `
  rich-html-boundary open-page-body w-full text-[15px] sm:text-[15.5px] text-zinc-700 dark:text-zinc-300 leading-[1.7]
  [&_strong]:text-zinc-900 dark:[&_strong]:text-zinc-100 [&_strong]:font-semibold
  [&_b]:text-zinc-900 dark:[&_b]:text-zinc-100 [&_b]:font-semibold
  [&_p]:mb-3 [&_p]:leading-[1.7] [&_p]:text-zinc-700 dark:[&_p]:text-zinc-300
  [&_a]:text-emerald-700 dark:[&_a]:text-emerald-400 [&_a]:font-medium [&_a]:underline [&_a]:underline-offset-2 [&_a]:hover:text-emerald-800
  [&_h1]:text-lg sm:[&_h1]:text-2xl [&_h1]:font-bold [&_h1]:tracking-tight [&_h1]:text-zinc-900 dark:[&_h1]:text-zinc-100 [&_h1]:mt-5 [&_h1]:mb-2
  [&_h2]:text-base sm:[&_h2]:text-xl [&_h2]:font-bold [&_h2]:tracking-tight [&_h2]:text-zinc-900 dark:[&_h2]:text-zinc-100 [&_h2]:mt-5 [&_h2]:mb-2 [&_h2]:pt-3 [&_h2]:border-t [&_h2]:border-zinc-200 dark:[&_h2]:border-zinc-800 [&_h2:first-child]:border-t-0 [&_h2:first-child]:pt-0 [&_h2:first-child]:mt-0
  [&_h3]:text-[15px] sm:[&_h3]:text-lg [&_h3]:font-semibold [&_h3]:tracking-tight [&_h3]:text-zinc-900 dark:[&_h3]:text-zinc-100 [&_h3]:mt-4 [&_h3]:mb-1.5
  [&_h4]:text-sm sm:[&_h4]:text-base [&_h4]:font-semibold [&_h4]:tracking-tight [&_h4]:text-zinc-900 dark:[&_h4]:text-zinc-100 [&_h4]:mt-3 [&_h4]:mb-1
  [&_ul]:my-2.5 [&_ul]:space-y-1.5 [&_ul]:list-disc [&_ul]:pl-5
  [&_ol]:my-2.5 [&_ol]:space-y-1.5 [&_ol]:list-decimal [&_ol]:pl-5
  [&_li]:leading-[1.65] [&_li]:pl-1 [&_li::marker]:text-zinc-400 dark:[&_li::marker]:text-zinc-500
  [&_blockquote]:border [&_blockquote]:border-zinc-200 dark:[&_blockquote]:border-zinc-800 [&_blockquote]:px-4 [&_blockquote]:py-3 [&_blockquote]:my-3.5 [&_blockquote]:bg-zinc-50 dark:[&_blockquote]:bg-zinc-900/60 [&_blockquote]:rounded-xl [&_blockquote]:not-italic
  [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-xl [&_table]:block [&_table]:w-full [&_table]:overflow-x-auto [&_pre]:overflow-x-auto
`.trim().replace(/\s+/g, ' ');

function getYouTubeId(url: string): string | null {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11) ? match[2] : null;
}

export function renderAppDetails(slug: string, apps: any[], _settings: any, sampleReviews: any[] = [], liveStats: any = null, news: any[] = []): string {
  const cleanSlug = decodeURIComponent(slug).toLowerCase().trim().replace(/\/+$/, '');
  const app = resolveAppSlug(cleanSlug, apps) || apps.find(a => getField(a, 'slug').toLowerCase() === cleanSlug || String(getField(a, 'id')).toLowerCase() === cleanSlug);
  if (!app) return `<div class="py-12 text-center"><h1 class="text-2xl font-bold mb-4 text-zinc-900 dark:text-zinc-100">App Not Found</h1><a href="/" class="text-blue-600 dark:text-blue-400 font-semibold hover:underline">Go Home</a></div>`;

  const name = getField(app, 'name');
  const cat = getField(app, 'category', '');
  const version = getField(app, 'version', '');
  const size = getField(app, 'file_size', '');
  const developer = getField(app, 'developer', '');
  const cleanId = String(getField(app, 'id')).toLowerCase().trim();

  // Compute relatedNewsArticles identically to AppDetails.tsx & initialDataOptimizer.ts
  const relatedNewsArticles = getRelatedNewsForApp(app, news);
  const relatedNewsCount = relatedNewsArticles.length;
  const primaryNewsSlug = (relatedNewsArticles.length > 0 && (getField(relatedNewsArticles[0], 'slug') || getField(relatedNewsArticles[0], 'id')))
    ? String(getField(relatedNewsArticles[0], 'slug') || getField(relatedNewsArticles[0], 'id')).trim()
    : '';
  const topNewsHref = primaryNewsSlug ? `/news/${encodeURIComponent(primaryNewsSlug)}` : `/news?q=${encodeURIComponent(name)}`;

  // Unified single source of truth for SEO ratings & counts
  const catStats = (communityCatalogStats as any)?.appCounts || {};
  const hit = (cleanId && catStats[cleanId]) || (cleanSlug && catStats[cleanSlug]);

  const parsedRawRating = parseFloat(getField(app, 'rating'));
  const rawRating = !isNaN(parsedRawRating) && parsedRawRating > 0 ? parsedRawRating : 0;
  const rawCount = parseInt(String(getField(app, 'review_count') || getField(app, 'reviews') || '0').replace(/[^0-9]/g, ''), 10) || 0;

  let finalRating = rawRating;
  let finalCount = rawCount;
  let rawStarCounts: Record<string, number> | null = null;

  if (liveStats && Number(liveStats.totalReviews) > 0) {
    finalRating = Number(liveStats.averageRating) || rawRating;
    finalCount = Number(liveStats.totalReviews) || rawCount;
    if (liveStats.starCounts && Object.values(liveStats.starCounts).some((v: any) => Number(v) > 0)) {
      rawStarCounts = liveStats.starCounts;
    }
  } else if (hit && Number(hit.published) > 0) {
    finalRating = Number(hit.avgRating) || rawRating;
    finalCount = Number(hit.published) || rawCount;
    if (hit.starCounts && Object.values(hit.starCounts).some((v: any) => Number(v) > 0)) {
      rawStarCounts = hit.starCounts;
    }
  } else if (sampleReviews.length > 0 && finalCount === 0) {
    finalCount = sampleReviews.length;
  }

  // Strictly slice to 5 initial reviews to match UserReviews.tsx (PAGE_SIZE = 5) and window.__INITIAL_DATA__.appReviews
  const validReviews = Array.isArray(sampleReviews)
    ? sampleReviews
        .filter((r: any) => r && stripHtml(r.reviewText || r.comment || '').trim().length >= 3)
        .slice(0, 5)
    : [];

  const totalCount = Math.max(finalCount, validReviews.length);
  const hasRealReviews = totalCount > 0;
  const ratingVal = finalRating > 0 ? finalRating : 0;
  const rating = ratingVal > 0 ? ratingVal.toFixed(1) : '—';

  const starCounts: Record<string, number> = rawStarCounts || (hasRealReviews ? generateNaturalStarDistribution(ratingVal, totalCount) : { '5': 0, '4': 0, '3': 0, '2': 0, '1': 0 });
  const getPercentage = (starNum: number) => {
    if (!hasRealReviews || totalCount <= 0) return '0%';
    const count = starCounts[String(starNum)] || 0;
    const pct = Math.min(100, Math.max(0, Math.round((count / totalCount) * 100)));
    return `${pct}%`;
  };

  const rawIcon = getField(app, 'icon_url');
  const icon = rawIcon ? optimizeImageUrl(rawIcon, 256) : '';
  const iconSrcSet = rawIcon ? getOptimizedImageSrcSet(rawIcon, [160, 240, 320]) : '';

  const rawDesc = app.description_html ? sanitizeHtml(app.description_html) : '';
  const desc = rawDesc;
  const rawFeatures = app.features_html ? sanitizeHtml(app.features_html) : '';
  const features = (rawFeatures && (!desc || stripHtml(rawFeatures).toLowerCase() !== stripHtml(desc).toLowerCase())) ? rawFeatures : '';

  // Breadcrumbs category
  const mainCat = extractPrimaryCategory(cat);

  // Safety Advisory Messages
  const hasRed = Boolean(app.red_box_msg && app.red_box_msg.trim() !== '.' && app.red_box_msg.trim() !== '');
  const hasYellow = Boolean(app.yellow_box_msg && app.yellow_box_msg.trim() !== '.' && app.yellow_box_msg.trim() !== '');
  const hasIdea = Boolean(app.idea_box_msg && app.idea_box_msg.trim() !== '.' && app.idea_box_msg.trim() !== '');

  let alertsHtml = '';
  if (hasRed || hasYellow || hasIdea) {
    alertsHtml = `
      <div class="px-0 sm:px-4 md:px-6 space-y-2.5 mb-6 w-full">
        ${hasRed ? `
          <div class="bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200/80 dark:border-rose-900/60 px-4 py-3.5 rounded-xl flex items-start gap-3">
            <svg class="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="M12 8v4"></path><path d="M12 16h.01"></path></svg>
            <div class="text-[13.5px] sm:text-sm font-medium text-rose-900 dark:text-rose-200 leading-relaxed">
              ${escapeHtml(app.red_box_msg)}
            </div>
          </div>
        ` : ''}
        ${hasYellow ? `
          <div class="bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-900/60 px-4 py-3.5 rounded-xl flex items-start gap-3">
            <svg class="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M12 16v-4"></path><path d="M12 8h.01"></path></svg>
            <div class="text-[13.5px] sm:text-sm font-medium text-amber-900 dark:text-amber-200 leading-relaxed">
              ${escapeHtml(app.yellow_box_msg)}
            </div>
          </div>
        ` : ''}
        ${hasIdea ? `
          <div class="bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 px-4 py-3.5 rounded-xl flex items-start gap-3">
            <svg class="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0 mt-0.5" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"></path><path d="M9 18h6"></path><path d="M10 22h4"></path></svg>
            <div class="text-[13.5px] sm:text-sm font-medium text-zinc-700 dark:text-zinc-300 leading-relaxed">
              ${escapeHtml(app.idea_box_msg)}
            </div>
          </div>
        ` : ''}
      </div>
    `;
  }

  // FAQs Accordion (strictly rendered from Admin database)
  let faqsHtml = '';
  const validFaqs = (Array.isArray(app.faqs) && app.faqs.length > 0)
    ? app.faqs.filter((f: any) => f && f.question && f.answer)
    : [];

  if (validFaqs.length > 0) {
    faqsHtml = `
      <section aria-labelledby="faq-heading" class="mb-6 sm:mb-10 px-0 sm:px-4 md:px-6 text-left">
        <div class="py-5 sm:py-7 border-t border-black/5 dark:border-white/5">
          <div class="flex items-center justify-between gap-3 mb-3.5 sm:mb-4">
            <div class="flex items-center gap-2.5 min-w-0">
              <div class="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <svg class="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
              </div>
              <h2 id="faq-heading" class="text-base xs:text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight truncate">
                Frequently Asked Questions
              </h2>
            </div>
            <span class="text-[11px] sm:text-xs font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
              ${validFaqs.length} ${validFaqs.length === 1 ? 'Question' : 'Questions'}
            </span>
          </div>
          <div class="rounded-xl sm:rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/50 divide-y divide-zinc-200/70 dark:divide-zinc-800/80 overflow-hidden shadow-2xs">
            ${validFaqs.map((faq: any, idx: number) => {
              const numLabel = String(idx + 1).padStart(2, '0');
              return `
                <details class="group open:bg-zinc-50/60 dark:open:bg-zinc-900/80 transition-colors duration-200"${idx === 0 ? ' open' : ''}>
                  <summary class="list-none [&::-webkit-details-marker]:hidden w-full flex items-center justify-between gap-3 px-3.5 sm:px-5 py-3.5 sm:py-4 min-h-[50px] sm:min-h-[54px] text-left cursor-pointer select-none focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 hover:bg-zinc-50/80 dark:hover:bg-white/[0.02] transition-colors">
                    <h3 class="flex items-start gap-2.5 sm:gap-3 min-w-0 flex-1 m-0">
                      <span class="inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 group-open:bg-blue-50 dark:group-open:bg-blue-900/40 group-open:text-blue-600 dark:group-open:text-blue-400 text-[11px] font-bold tabular-nums shrink-0 mt-0.5 transition-colors">${numLabel}</span>
                      <span class="text-[13.5px] xs:text-[14px] sm:text-[15.5px] font-semibold text-zinc-900 dark:text-zinc-100 leading-snug break-words">${escapeHtml(cleanFaqQuestion(faq.question))}</span>
                    </h3>
                    <span aria-hidden="true" class="w-7 h-7 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 flex items-center justify-center shrink-0 group-open:rotate-180 group-open:bg-blue-50 dark:group-open:bg-blue-900/40 group-open:text-blue-600 dark:group-open:text-blue-400 transition-transform duration-200">
                      <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
                    </span>
                  </summary>
                  <div class="px-3.5 sm:px-5 pb-4 pt-1 sm:pl-[56px] text-[13.5px] sm:text-[15px] text-zinc-700 dark:text-zinc-300 leading-relaxed select-text">
                    <div class="rich-html-boundary open-page-body prose prose-zinc dark:prose-invert prose-sm sm:prose-base max-w-none w-full break-words whitespace-normal text-[13.5px] sm:text-[15px]">
                      ${sanitizeHtml(faq.answer)}
                    </div>
                  </div>
                </details>
              `;
            }).join('')}
          </div>
        </div>
      </section>
    `;
  }

  // 1:1 SSR Match for UserReviews.tsx + ReviewScoreSummary.tsx + ReviewItem.tsx
  const renderStarSvg = (filled: boolean, sizeClass: string) =>
    `<svg class="${sizeClass} ${filled ? 'fill-amber-400 text-amber-400' : 'text-zinc-300 dark:text-zinc-700'}" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" viewBox="0 0 24 24"><polygon stroke-linecap="round" stroke-linejoin="round" stroke-width="2" points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>`;

  let reviewsCardsHtml = '';
  if (validReviews.length > 0) {
    reviewsCardsHtml = validReviews.map((r: any) => {
      const rawName = (r.username && r.username.trim() && r.username.toLowerCase() !== 'player')
        ? r.username.trim()
        : ((r.userName && r.userName.trim()) ? r.userName.trim() : (r.username || 'Player'));
      const username = escapeHtml(rawName);
      const avatarStyle = getAvatarStyle(rawName);
      const revRating = Math.max(1, Math.min(5, Math.round(Number(r.rating) || 5)));
      const rawComment = (r.comment && r.comment.trim())
        ? r.comment.trim()
        : ((r.reviewText && r.reviewText.trim()) ? r.reviewText.trim() : '');
      const isLong = rawComment.length > 150;
      const displayedComment = isLong ? `${rawComment.substring(0, 150)}...` : rawComment;
      const dateStr = escapeHtml(formatReviewDate(r.created_at || r.timestamp));
      const helpfulCount = Number(r.helpful_count) || 0;
      const starsHtml = [1, 2, 3, 4, 5].map(s => renderStarSvg(s <= revRating, 'w-3.5 h-3.5')).join('');

      return `
        <div class="cv-auto p-4 sm:p-5 border rounded-xl flex gap-3 sm:gap-3.5 transition-colors text-left bg-white dark:bg-zinc-900/40 border-zinc-200 dark:border-zinc-800">
          <div aria-hidden="true" class="w-8 h-8 sm:w-9 sm:h-9 rounded-full font-semibold text-xs sm:text-sm flex items-center justify-center shrink-0 uppercase ${avatarStyle}">
            ${escapeHtml(rawName ? rawName.charAt(0).toUpperCase() : 'P')}
          </div>
          <div class="flex-1 flex flex-col min-w-0">
            <div class="flex items-baseline justify-between gap-3 mb-1">
              <div class="flex items-baseline gap-1.5 min-w-0 flex-wrap">
                <span class="font-semibold text-sm text-zinc-900 dark:text-zinc-100 truncate">${username}</span>
                ${r.isPinned ? '<span class="text-[11px] font-medium text-amber-700 dark:text-amber-400 shrink-0 select-none">· Pinned</span>' : ''}
              </div>
              <span class="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 shrink-0 tabular-nums">${dateStr}</span>
            </div>
            <div role="img" aria-label="Rated ${revRating} out of 5 stars" class="flex items-center gap-0.5 mb-2.5 text-amber-400">
              ${starsHtml}
            </div>
            <div class="text-[13.5px] sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed break-words whitespace-pre-wrap flex flex-col relative select-text">
              <p>${escapeHtml(displayedComment)}</p>
              ${isLong ? `
                <button type="button" class="self-start inline-flex items-center gap-1 min-h-[44px] sm:min-h-[34px] px-2 -ml-2 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white mt-0.5 cursor-pointer transition-colors select-none rounded-lg">
                  <span>Read more</span>
                  <svg class="w-3.5 h-3.5" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
                </button>
              ` : ''}
              ${r.adminReply && r.adminReply.text ? `
                <div class="mt-3 p-3.5 bg-zinc-50 dark:bg-zinc-900/70 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs sm:text-[13px] text-zinc-700 dark:text-zinc-300">
                  <div class="flex items-baseline justify-between gap-2 mb-1">
                    <span class="font-semibold text-zinc-900 dark:text-zinc-100">
                      ${escapeHtml(r.adminReply.author || 'Developer Response')}
                    </span>
                    ${r.adminReply.timestamp ? `<span class="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">${escapeHtml(formatReviewDate(r.adminReply.timestamp))}</span>` : ''}
                  </div>
                  <p class="leading-relaxed whitespace-pre-wrap">${escapeHtml(r.adminReply.text)}</p>
                </div>
              ` : ''}
            </div>
            <div class="flex flex-wrap items-center gap-2 xs:gap-3 mt-3 pt-3 border-t border-zinc-100 dark:border-zinc-800/80">
              <span class="text-xs text-zinc-500 dark:text-zinc-400 hidden xs:inline">Was this helpful?</span>
              <button type="button" class="flex items-center gap-1.5 min-h-[44px] sm:min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-lg border tabular-nums transition-colors bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer">
                <svg class="w-3.5 h-3.5" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path></svg>
                <span>Helpful ${helpfulCount > 0 ? `(${helpfulCount})` : ''}</span>
              </button>
              <button type="button" class="flex items-center gap-1.5 min-h-[44px] sm:min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ml-auto bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:border-rose-200 dark:hover:border-rose-900/60 hover:text-rose-600 dark:hover:text-rose-400 text-zinc-600 dark:text-zinc-400 cursor-pointer">
                <svg class="w-3.5 h-3.5" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"></path><line x1="4" y1="22" x2="4" y2="15" stroke-width="2"></line></svg>
                <span>Report</span>
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  const canLoadMoreReviews = totalCount > 5;
  const summaryStarsHtml = [1, 2, 3, 4, 5].map(s => renderStarSvg(ratingVal > 0 && s <= Math.round(Number(ratingVal)), 'w-3 h-3 sm:w-3.5 sm:h-3.5')).join('');
  const distBarsHtml = [5, 4, 3, 2, 1].map((star) => `
    <div class="flex items-center gap-2.5">
      <span class="w-2.5 font-medium text-zinc-500 dark:text-zinc-400 text-right tabular-nums">${star}</span>
      <div class="flex-1 h-2 bg-zinc-200/80 dark:bg-zinc-800 rounded-full overflow-hidden">
        <div class="h-full bg-emerald-600 dark:bg-emerald-500 rounded-full transition-all duration-500" style="width: ${getPercentage(star)}"></div>
      </div>
    </div>
  `).join('');

  const isRated = typeof ratingVal === 'number' && ratingVal > 0;
  const reviewsSectionHtml = `
    <div class="px-0 sm:px-4 md:px-6 mb-6 xs:mb-8">
      <div id="ratings-and-reviews-section" class="py-8 border-t border-black/5 dark:border-white/5 select-none text-left">
        <div class="flex flex-col gap-6 sm:gap-8">
          <div class="w-full">
            <div class="w-full">
              <h2 class="text-base xs:text-lg sm:text-xl font-bold tracking-tight mb-3.5 text-zinc-900 dark:text-zinc-100">
                Ratings and reviews
              </h2>
              <div class="flex items-center gap-4 sm:gap-6 p-4 sm:p-5 bg-zinc-50/70 dark:bg-zinc-900/50 rounded-xl border border-zinc-200 dark:border-zinc-800">
                <div class="text-center shrink-0 min-w-[76px]">
                  <div class="text-3xl xs:text-4xl sm:text-5xl font-bold tabular-nums text-zinc-900 dark:text-white tracking-tight leading-none mb-1.5">
                    ${escapeHtml(rating)}
                  </div>
                  <div class="flex justify-center gap-0.5 mb-1.5 text-amber-400">
                    ${summaryStarsHtml}
                  </div>
                  <div class="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
                    ${totalCount > 0 ? `${escapeHtml(totalCount.toLocaleString())} ${totalCount === 1 ? 'rating' : 'ratings'}` : 'No ratings yet'}
                  </div>
                </div>
                <div class="flex-1 space-y-1.5 text-xs min-w-0">
                  ${distBarsHtml}
                </div>
              </div>
              <p class="mt-3 flex items-start gap-2 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                <svg class="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="m9 12 2 2 4-4"></path></svg>
                <span>
                  Ratings and reviews are contributed by players and moderated for safety and constructive gameplay feedback.
                </span>
              </p>
            </div>
          </div>

          <div class="w-full">
            <div class="p-4 sm:p-5 bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-xl">
              <div class="flex items-center justify-between gap-2 mb-3.5">
                <h3 class="text-sm sm:text-[15px] font-bold text-zinc-900 dark:text-zinc-100 tracking-tight">
                  Write a review
                </h3>
                <span class="text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
                  5 — Excellent
                </span>
              </div>
              <div class="space-y-3.5">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <span class="text-xs font-medium text-zinc-600 dark:text-zinc-400">Your rating</span>
                  <div class="flex items-center gap-0.5" role="group" aria-label="Star rating selector">
                    ${[1, 2, 3, 4, 5].map(s => `<button type="button" aria-label="Rate ${s} star${s > 1 ? 's' : ''}" class="w-11 h-11 inline-flex items-center justify-center rounded-lg cursor-pointer"><svg class="w-5 h-5 fill-amber-400 text-amber-400" aria-hidden="true" fill="currentColor" stroke="currentColor" viewBox="0 0 24 24"><polygon stroke-linecap="round" stroke-linejoin="round" stroke-width="2" points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg></button>`).join('')}
                  </div>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div class="sm:col-span-1">
                    <label for="reviewer-name" class="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">Your name</label>
                    <input id="reviewer-name" name="reviewerName" type="text" placeholder="Display name" class="w-full text-base sm:text-sm font-normal px-3 py-2 bg-zinc-50/70 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800 rounded-lg outline-none text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 transition-colors min-h-[44px]" readonly />
                  </div>
                  <div class="sm:col-span-2">
                    <div class="flex items-center justify-between mb-1.5">
                      <label for="comment" class="block text-xs font-medium text-zinc-600 dark:text-zinc-400">Review comment</label>
                      <span class="text-[11px] font-medium text-zinc-400 dark:text-zinc-500 tabular-nums">0/1000</span>
                    </div>
                    <textarea id="comment" name="comment" rows="2" placeholder="Share your honest experience with this app..." class="w-full bg-zinc-50/70 dark:bg-zinc-950/60 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3 text-base sm:text-sm font-normal text-zinc-900 dark:text-white placeholder-zinc-400 dark:placeholder-zinc-500 outline-none transition-colors resize-none min-h-[44px]" readonly></textarea>
                  </div>
                </div>
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                  <div class="flex-1"></div>
                  <button type="button" class="flex items-center justify-center gap-2 min-h-[44px] px-5 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold text-sm rounded-lg transition-colors shrink-0 w-full sm:w-auto cursor-pointer">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M5 12h14"/><path d="M12 5v14"/></svg>
                    <span>Post Review</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div class="w-full flex flex-col gap-4">
            <div class="space-y-4">
              ${validReviews.length > 0 ? `
                <div class="flex flex-col gap-3 pb-3 border-b border-black/5 dark:border-white/5">
                  <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div class="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 -mx-2.5 px-2.5 sm:mx-0 sm:px-0 scrollbar-none">
                      <button type="button" class="min-h-[38px] px-3.5 py-1.5 text-xs font-bold rounded-xl whitespace-nowrap transition-all cursor-pointer bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 shadow-sm">
                        All Reviews
                      </button>
                      <button type="button" class="min-h-[38px] px-3.5 py-1.5 text-xs font-bold rounded-xl whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 bg-emerald-500/5 text-emerald-600 dark:text-emerald-400 dark:bg-emerald-500/10 hover:bg-emerald-500/10">
                        <svg class="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                        Positive
                      </button>
                      <button type="button" class="min-h-[38px] px-3.5 py-1.5 text-xs font-bold rounded-xl whitespace-nowrap transition-all cursor-pointer flex items-center gap-1.5 bg-rose-500/5 text-rose-600 dark:text-rose-400 dark:bg-rose-500/10 hover:bg-rose-500/10">
                        <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" stroke-width="2"></circle><line x1="12" y1="8" x2="12" y2="12" stroke-width="2"></line><line x1="12" y1="16" x2="12.01" y2="16" stroke-width="2"></line></svg>
                        Critical
                      </button>
                    </div>
                    <div class="flex items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400 shrink-0 select-none">
                      <span>Sort:</span>
                      <div class="flex bg-zinc-100 dark:bg-zinc-800/80 rounded-xl p-1">
                        <button type="button" class="min-h-[36px] px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-sm">
                          Recent
                        </button>
                        <button type="button" class="min-h-[36px] px-3 py-1.5 text-xs font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200">
                          <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path></svg>
                          <span>Most Helpful</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
                <div class="space-y-3">
                  ${reviewsCardsHtml}
                  ${canLoadMoreReviews ? `
                    <div class="pt-4 flex flex-col items-center justify-center">
                      <button type="button" class="min-h-[42px] px-6 py-2.5 bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 font-bold text-xs uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs active:scale-[0.98]">
                        Load More Reviews
                      </button>
                    </div>
                  ` : ''}
                </div>
              ` : `
                <div class="text-center py-10 border border-dashed border-black/5 dark:border-white/10 rounded-2xl">
                  <span class="text-sm font-semibold text-zinc-400 dark:text-zinc-500">No community reviews yet. Be the first to share!</span>
                </div>
              `}
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  // Screenshots & YouTube Preview Gallery (Matching AppScreenshots.tsx + YouTubePlayer.tsx)
  const ytVideoId = getYouTubeId(getField(app, 'video_url'));
  let screenshotsHtml = '';
  if ((app.screenshots && Array.isArray(app.screenshots) && app.screenshots.length > 0) || ytVideoId) {
    screenshotsHtml = `
      <div class="w-full mb-6">
        <div class="flex overflow-x-auto hide-scrollbar gap-2.5 xs:gap-3 ml:gap-3.5 sm:gap-4 px-2.5 xs:px-3 ml:px-4 sm:px-4 md:px-6 pb-3 snap-x items-center -mx-2.5 xs:-mx-3 ml:-mx-4 sm:mx-0">
          ${ytVideoId ? `
            <button type="button" aria-label="Play video" class="flex-none w-[200px] xs:w-[228px] ml:w-[252px] sm:w-[296px] md:w-[324px] aspect-[16/9] rounded-xl ml:rounded-[14px] sm:rounded-2xl overflow-hidden snap-center bg-zinc-100 dark:bg-zinc-800 shadow-sm border border-black/[0.08] dark:border-white/[0.12] cursor-pointer relative group flex items-center justify-center text-left">
              <img src="https://img.youtube.com/vi/${escapeHtml(ytVideoId)}/hqdefault.jpg" alt="Video thumbnail" loading="lazy" width="324" height="182" class="w-full h-full object-cover" />
              <div class="absolute inset-0 bg-black/30 flex items-center justify-center">
                <div class="w-12 h-12 rounded-full bg-white/95 text-zinc-900 flex items-center justify-center shadow-lg">
                  <svg class="w-5 h-5 fill-current ml-0.5" viewBox="0 0 24 24"><polygon points="6 3 20 12 6 21 6 3"/></svg>
                </div>
              </div>
            </button>
          ` : ''}
          ${(Array.isArray(app.screenshots) ? app.screenshots : []).map((imgUrl: string, i: number) => {
            const shotUrl = optimizeImageUrl(imgUrl, 480);
            const shotSrcSet = getOptimizedImageSrcSet(imgUrl, [320, 480, 640]);
            return `
              <button type="button" class="flex-none w-[144px] xxs:w-[156px] xs:w-[172px] ml:w-[188px] sm:w-[216px] md:w-[236px] lg:w-[248px] aspect-[9/16] rounded-xl ml:rounded-[14px] sm:rounded-2xl overflow-hidden snap-center bg-zinc-100 dark:bg-zinc-800 shadow-sm border border-black/[0.08] dark:border-white/[0.12] active:scale-95 transition-transform cursor-pointer" aria-label="View screenshot ${i + 1} fullscreen">
                <img src="${escapeHtml(shotUrl)}"${shotSrcSet ? ` srcset="${escapeHtml(shotSrcSet)}" sizes="(max-width: 379px) 156px, (max-width: 419px) 172px, (max-width: 639px) 188px, (max-width: 1023px) 236px, 248px"` : ''} alt="${escapeHtml(name)} screenshot ${i + 1} - gameplay preview" width="248" height="441" loading="lazy" decoding="async" class="w-full h-full object-cover select-none pointer-events-none" />
              </button>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  // 16 Similar Applications: 2-Row Horizontal Scroll Grid (Matching AppSimilarCarousel.tsx 1:1)
  const {
    similarApps: displaySimilarApps,
    totalCategoryCount: totalCatCount,
    specificCategory: resolvedSimilarCat
  } = computeSimilarApps(app, apps, 16);
  const similarHeaderCat = resolvedSimilarCat || mainCat;
  const similarCatSlug = similarHeaderCat && !isRootAllAppsCategory(similarHeaderCat) ? categoryToSlug(similarHeaderCat) : '';
  const similarCatHref = similarCatSlug ? `/category/${encodeURIComponent(similarCatSlug)}` : '/';
  const mainCatSlug = mainCat && !isRootAllAppsCategory(mainCat) ? categoryToSlug(mainCat) : '';
  const mainCatHref = mainCatSlug ? `/category/${encodeURIComponent(mainCatSlug)}` : '/';
  let recommendedAppsHtml = '';

  if (displaySimilarApps.length > 0) {
    recommendedAppsHtml = `
      <aside data-nosnippet aria-labelledby="related-apps-heading" class="my-5 xs:my-6 px-0 sm:px-4 md:px-6 text-left">
        <div class="flex items-center justify-between gap-2 mb-3">
          <div class="flex items-center gap-1.5 xs:gap-2 min-w-0">
            <h2 id="related-apps-heading" class="text-base xs:text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-100 truncate">Similar Applications</h2>
            ${similarHeaderCat && !isRootAllAppsCategory(similarHeaderCat) ? `<a href="${similarCatHref}" class="inline-flex items-center text-[10px] xs:text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-50 hover:bg-blue-100 active:scale-95 dark:bg-blue-900/30 dark:hover:bg-blue-900/50 px-2 xs:px-2.5 py-0.5 rounded-full border border-blue-200/50 dark:border-blue-800/50 truncate transition-all no-underline shrink-0" title="Browse ${escapeHtml(similarHeaderCat)} category on storefront">${escapeHtml(similarHeaderCat)}</a>` : ''}
          </div>
          <a href="${similarCatHref}" class="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3.5 py-1 rounded-full bg-blue-50 hover:bg-blue-100 active:scale-95 dark:bg-blue-950/40 dark:hover:bg-blue-900/60 text-blue-600 dark:text-blue-400 font-bold text-xs transition-all border border-blue-200/70 dark:border-blue-800/70 shadow-2xs group shrink-0 no-underline" title="Explore all ${totalCatCount} ${escapeHtml(similarHeaderCat)} apps">
            <span>View all (${totalCatCount})</span>
            <svg class="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
          </a>
        </div>
        <div class="grid grid-rows-2 grid-flow-col auto-cols-[calc((100%-1.5rem)/4.15)] xs:auto-cols-[calc((100%-2.25rem)/4.25)] ml:auto-cols-[calc((100%-2.5rem)/4.35)] sm:auto-cols-[calc((100%-3.75rem)/5.5)] md:auto-cols-[calc((100%-4.5rem)/6.5)] lg:auto-cols-[calc((100%-5.25rem)/8)] gap-x-2 xs:gap-x-3 gap-y-3 xs:gap-y-3.5 sm:gap-y-4 overflow-x-auto pt-2.5 pb-2 -mx-2.5 px-2.5 xs:-mx-3 xs:px-3 ml:-mx-4 ml:px-4 sm:mx-0 sm:px-0 snap-x snap-mandatory touch-pan-x overscroll-x-contain [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" style="-webkit-overflow-scrolling: touch; touch-action: pan-x pan-y; overscroll-behavior-x: contain;">
          ${displaySimilarApps.slice(0, 16).map((sim) => {
            const simName = getField(sim, 'name');
            const simSlug = getField(sim, 'slug');
            const rawSimIcon = getField(sim, 'icon_url') || '';
            const simIcon = rawSimIcon ? optimizeImageUrl(rawSimIcon, 160) : '';
            const simIconSrcSet = rawSimIcon ? getOptimizedImageSrcSet(rawSimIcon, [120, 180, 240]) : '';
            const simIsHot = checkAppIsHot(sim);
            const simIsNew = checkAppIsNew(sim);
            const imgSrc = escapeHtml(simIcon);
            const simInitial = escapeHtml((simName || 'A').trim().substring(0, 1).toUpperCase());
            return `
              <a href="/app/${encodeURIComponent(simSlug)}" class="flex flex-col items-center justify-start gap-1.5 xs:gap-2 w-full snap-start group shrink-0 active:scale-95 transition-transform duration-150 ease-out no-underline">
                <div class="relative inline-block shrink-0">
                  ${simIcon ? `
                    <div class="w-[60px] h-[60px] xxs:w-[66px] xxs:h-[66px] xs:w-[72px] xs:h-[72px] ml:w-[78px] ml:h-[78px] sm:w-[84px] sm:h-[84px] md:w-[88px] md:h-[88px] lg:w-[92px] lg:h-[92px] rounded-[22%] overflow-hidden bg-zinc-100 dark:bg-zinc-800 border border-black/[0.08] dark:border-white/[0.12] shadow-[0_2px_8px_rgba(0,0,0,0.07)]">
                      <img src="${imgSrc}"${simIconSrcSet ? ` srcset="${escapeHtml(simIconSrcSet)}" sizes="(max-width: 379px) 66px, (max-width: 419px) 72px, (max-width: 639px) 78px, (max-width: 1023px) 88px, 92px"` : ''} alt="${escapeHtml(simName)}" width="92" height="92" decoding="async" fetchpriority="low" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200 block pointer-events-none select-none" loading="lazy" />
                    </div>
                  ` : `
                    <div class="w-[60px] h-[60px] xxs:w-[66px] xxs:h-[66px] xs:w-[72px] xs:h-[72px] ml:w-[78px] ml:h-[78px] sm:w-[84px] sm:h-[84px] md:w-[88px] md:h-[88px] lg:w-[92px] lg:h-[92px] rounded-[22%] shadow-[0_2px_8px_rgba(0,0,0,0.07)] bg-zinc-100 dark:bg-zinc-800 border border-black/[0.08] dark:border-white/[0.12] flex items-center justify-center text-base sm:text-xl font-bold text-zinc-500 dark:text-zinc-400 select-none pointer-events-none">
                      ${simInitial}
                    </div>
                  `}
                  ${simIsHot && simIsNew ? '<span class="absolute -top-1.5 -right-1.5 z-20 inline-flex items-center rounded-full overflow-hidden shadow-[0_2px_6px_rgba(0,0,0,0.25)] border border-white dark:border-zinc-900 font-black text-[8px] xs:text-[9px] uppercase tracking-wider leading-none select-none pointer-events-none"><span class="bg-[#d32f2f] text-white px-1 xs:px-1.5 py-0.5">HOT</span><span class="bg-[#008738] text-white px-1 xs:px-1.5 py-0.5">NEW</span></span>' : simIsHot ? '<span class="absolute -top-1.5 -right-1.5 z-20 bg-[#d32f2f] text-white font-black text-[8px] xs:text-[9px] px-1.5 py-0.5 rounded-full shadow-[0_2px_6px_rgba(0,0,0,0.25)] border border-white dark:border-zinc-900 uppercase tracking-wider leading-none select-none pointer-events-none flex items-center justify-center">HOT</span>' : simIsNew ? '<span class="absolute -top-1.5 -right-1.5 z-20 bg-[#008738] text-white font-black text-[8px] xs:text-[9px] px-1.5 py-0.5 rounded-full shadow-[0_2px_6px_rgba(0,0,0,0.25)] border border-white dark:border-zinc-900 uppercase tracking-wider leading-none select-none pointer-events-none flex items-center justify-center">NEW</span>' : ''}
                </div>
                <span class="text-[11px] xs:text-[11.5px] ml:text-xs sm:text-[12.5px] font-semibold text-center text-zinc-800 dark:text-zinc-200 line-clamp-2 w-full px-0.5 leading-tight group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors pointer-events-none select-none">${escapeHtml(simName)}</span>
              </a>
            `;
          }).join('')}
        </div>
      </aside>
    `;
  }

  const relatedNewsSectionHtml = relatedNewsArticles.length > 0 ? `
    <aside data-nosnippet aria-labelledby="app-related-news-heading" class="px-0 sm:px-4 md:px-6 mb-6 xs:mb-8 text-left">
      <div class="py-5 border-t border-black/5 dark:border-white/5">
        <h2 id="app-related-news-heading" class="text-base xs:text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight mb-3">
          Related News &amp; Updates
        </h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          ${relatedNewsArticles.slice(0, 6).map((rn: any) => {
            const rnSlug = (getField(rn, 'slug') || getField(rn, 'id') || '').trim();
            const rnTitle = getField(rn, 'title') || 'News Article';
            return `
              <a href="/news/${encodeURIComponent(rnSlug)}" class="p-3.5 min-h-[52px] rounded-xl border border-zinc-200/70 dark:border-zinc-800/80 bg-zinc-50/50 dark:bg-zinc-900/50 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/80 transition-colors flex items-center justify-between gap-2.5 no-underline">
                <span class="text-[13px] sm:text-sm font-semibold text-zinc-800 dark:text-zinc-200 line-clamp-2">${escapeHtml(rnTitle)}</span>
                <span class="text-xs font-bold text-blue-600 dark:text-blue-400 shrink-0">Read →</span>
              </a>
            `;
          }).join('')}
        </div>
      </div>
    </aside>
  ` : '';

  const safetyStatus = getField(app, 'safety_status', '') || '';

  // 1:1 Layout Match with AppDetails.tsx
  return `
    <div class="w-full max-w-5xl mx-auto">
      <!-- 1. AppDetailsNavigation -->
      <nav aria-label="Application navigation" class="flex items-center justify-between gap-2 xs:gap-3 px-0 sm:px-4 md:px-6 mb-2.5 xs:mb-3.5">
        <a href="/" class="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] py-1 text-xs xs:text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline transition-colors group shrink-0 no-underline">
          <div class="p-1 rounded-full bg-blue-50 dark:bg-blue-900/20 group-hover:-translate-x-1 transition-transform" aria-hidden="true">
            <svg class="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"></path></svg>
          </div>
          <span>Back to storefront</span>
        </a>
        <a href="${topNewsHref}" class="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-full text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-zinc-100 hover:bg-zinc-200/90 dark:bg-zinc-800/80 dark:hover:bg-zinc-700/80 border border-black/5 dark:border-white/10 transition-all shadow-xs group cursor-pointer active:scale-95 shrink-0 no-underline" title="Read latest news and updates for ${escapeHtml(name)}">
          <div class="p-1 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 group-hover:scale-110 transition-transform" aria-hidden="true">
            <svg class="w-3 h-3 sm:w-3.5 sm:h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z"></path></svg>
          </div>
          <span>News</span>
          ${relatedNewsCount > 0 ? `<span class="px-1.5 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold leading-none">${relatedNewsCount}</span>` : ''}
          <svg class="w-3 h-3 text-zinc-500 dark:text-zinc-400 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
        </a>
      </nav>

      <!-- 2. Main App Content Wrapper -->
      <div class="w-full">
        <!-- 2.1 AppHeader -->
        <div class="flex w-full items-center gap-3.5 xs:gap-4 ml:gap-4.5 sm:gap-6 mb-4 ml:mb-5 sm:mb-6 px-0 sm:px-4 md:px-6 mt-1 sm:mt-2 text-left">
          <div class="relative w-[72px] h-[72px] xxs:w-[76px] xxs:h-[76px] xs:w-[84px] xs:h-[84px] ml:w-[92px] ml:h-[92px] sm:w-[112px] sm:h-[112px] md:w-[124px] md:h-[124px] lg:w-[132px] lg:h-[132px] shrink-0">
            <div class="w-full h-full rounded-[18px] xs:rounded-[20px] ml:rounded-[22px] sm:rounded-[26px] md:rounded-[28px] overflow-hidden shadow-sm bg-zinc-100 dark:bg-zinc-800 border border-black/[0.08] dark:border-white/[0.12] relative">
              ${icon
                ? `<img src="${escapeHtml(icon)}"${iconSrcSet ? ` srcset="${escapeHtml(iconSrcSet)}" sizes="(max-width: 379px) 76px, (max-width: 419px) 84px, (max-width: 639px) 92px, (max-width: 1023px) 124px, 132px"` : ''} alt="${escapeHtml(name)} app icon" itemprop="image" loading="eager" fetchpriority="high" decoding="async" width="132" height="132" class="w-full h-full object-cover block relative z-10" />`
                : `<div class="w-full h-full flex items-center justify-center text-xl xs:text-2xl sm:text-3xl font-bold text-zinc-500 dark:text-zinc-400 select-none">${escapeHtml((name || 'A').trim().substring(0, 1).toUpperCase())}</div>`}
            </div>
          </div>
          <div class="flex flex-col justify-center flex-1 min-w-0">
            <h1 class="text-[20px] xs:text-[22px] ml:text-[24px] sm:text-3xl md:text-[34px] font-bold sm:font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100 leading-tight mb-1 break-words [text-wrap:balance]">
              ${escapeHtml(name)}
            </h1>
            ${developer ? `<div class="text-[13px] xs:text-sm sm:text-[15px] font-semibold text-emerald-700 dark:text-emerald-400 mb-1.5 truncate">${escapeHtml(developer)}</div>` : ''}
            ${(() => {
              const isAppHot = app.is_hot === true || (app.is_hot && app.is_hot.booleanValue === true);
              const isAppNew = checkAppIsNew(app);
              if (!isAppHot && !isAppNew && !safetyStatus) return '';
              return `
                <div class="text-[11.5px] sm:text-xs text-zinc-500 dark:text-zinc-400 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-medium">
                  ${isAppHot && isAppNew
                    ? '<span class="inline-flex items-center rounded-[5px] overflow-hidden font-bold uppercase tracking-wider text-[9px] xs:text-[10px]"><span class="bg-red-600 text-white px-1.5 py-0.5">HOT</span><span class="bg-emerald-700 text-white px-1.5 py-0.5">NEW</span></span>'
                    : isAppHot
                      ? '<span class="bg-red-600 text-white px-1.5 py-0.5 rounded-[5px] uppercase font-bold tracking-wider text-[9px] xs:text-[10px]">HOT</span>'
                      : isAppNew
                        ? '<span class="bg-emerald-700 text-white px-1.5 py-0.5 rounded-[5px] uppercase font-bold tracking-wider text-[9px] xs:text-[10px]">NEW</span>'
                        : ''}
                  ${safetyStatus === 'Verified' ? `
                    <span class="flex items-center text-emerald-700 dark:text-emerald-400 gap-1 font-medium">
                      <svg class="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path></svg> Verified
                    </span>
                  ` : safetyStatus ? `
                    <span class="flex items-center text-amber-600 dark:text-amber-400 gap-1 font-medium">
                      <svg class="w-3.5 h-3.5 text-amber-500" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01M20.618 5.984A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"></path></svg> ${escapeHtml(safetyStatus)}
                    </span>
                  ` : ''}
                </div>
              `;
            })()}
          </div>
        </div>

        <!-- 2.2 AppSpecsBar -->
        ${(() => {
          const specCols: string[] = [];
          if (isRated) {
            specCols.push(`
              <div class="flex flex-col items-center justify-center px-1.5 xs:px-2 text-center min-w-0${specCols.length > 0 ? ' border-l border-zinc-200 dark:border-zinc-800' : ''}">
                <div class="min-h-[26px] flex items-center justify-center gap-1 font-bold tabular-nums text-[13.5px] xs:text-sm sm:text-base text-zinc-900 dark:text-zinc-100">
                  <span>${escapeHtml(rating)}</span>
                  <svg class="w-3.5 h-3.5 fill-current text-amber-400" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                </div>
                <div class="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mt-0.5 truncate max-w-full">Rating</div>
              </div>
            `);
          }
          if (size) {
            specCols.push(`
              <div class="flex flex-col items-center justify-center px-1.5 xs:px-2 text-center min-w-0${specCols.length > 0 ? ' border-l border-zinc-200 dark:border-zinc-800' : ''}">
                <div class="min-h-[26px] flex items-center justify-center font-bold tabular-nums text-[13.5px] xs:text-sm sm:text-base text-zinc-900 dark:text-zinc-100 truncate max-w-full">${escapeHtml(size)}</div>
                <div class="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mt-0.5">Size</div>
              </div>
            `);
          }
          if (mainCat) {
            specCols.push(`
              <div class="flex flex-col items-center justify-center px-1.5 xs:px-2 text-center min-w-0${specCols.length > 0 ? ' border-l border-zinc-200 dark:border-zinc-800' : ''}">
                <a href="${mainCatHref}" class="min-h-[26px] inline-flex items-center justify-center font-bold text-[13px] xs:text-sm sm:text-base text-zinc-900 dark:text-zinc-100 hover:text-emerald-700 dark:hover:text-emerald-400 leading-none truncate max-w-full transition-colors no-underline" title="View all ${escapeHtml(mainCat)} apps">${escapeHtml(mainCat)}</a>
                <div class="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mt-0.5">Category</div>
              </div>
            `);
          }
          if (version) {
            specCols.push(`
              <div class="flex flex-col items-center justify-center px-1.5 xs:px-2 text-center min-w-0${specCols.length > 0 ? ' border-l border-zinc-200 dark:border-zinc-800' : ''}">
                <div class="min-h-[26px] flex items-center justify-center font-bold tabular-nums text-[13.5px] xs:text-sm sm:text-base text-zinc-900 dark:text-zinc-100 truncate max-w-full">${escapeHtml(version)}</div>
                <div class="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mt-0.5">Version</div>
              </div>
            `);
          }
          if (specCols.length === 0) return '';
          const colsClass = specCols.length === 1 ? 'grid-cols-1' : specCols.length === 2 ? 'grid-cols-2' : specCols.length === 3 ? 'grid-cols-3' : 'grid-cols-4';
          return `<div class="w-full grid ${colsClass} py-3.5 sm:py-4 mb-5 sm:mb-6 border-y border-zinc-200 dark:border-zinc-800">${specCols.join('')}</div>`;
        })()}

        <!-- 2.3 AppActionButtons -->
        <div class="flex flex-col sm:flex-row w-full justify-center items-center gap-2 xs:gap-2.5 select-none mb-4 ml:mb-5 sm:mb-6 px-0 sm:px-4 md:px-6">
          <div class="w-full sm:flex-1">
            ${Boolean(app.is_coming_soon && (!app.publish_date || new Date(app.publish_date).getTime() > Date.now())) ? `
              <div class="flex flex-col items-center">
                <button type="button" disabled class="w-full bg-amber-500/10 text-amber-600 dark:text-amber-500 border border-amber-500/20 font-bold py-2.5 px-4 xs:px-5 rounded-xl sm:rounded-[14px] flex items-center justify-center gap-1.5 cursor-not-allowed text-sm ml:text-[15px] shadow-sm min-h-[44px] ml:min-h-[46px] sm:min-h-[48px]">
                  Coming Soon
                </button>
              </div>
            ` : `
              <div class="w-full flex flex-col items-center gap-1.5">
                <button type="button" class="w-full premium-action-btn cursor-pointer text-white !text-white font-semibold py-2.5 px-5 rounded-xl flex items-center justify-center gap-2 transition-colors text-sm sm:text-[15px] min-h-[46px] sm:min-h-[48px]">
                  <span class="flex items-center gap-2 font-semibold text-white !text-white">
                    <span>Download</span>
                    <svg class="w-4 h-4 text-white !text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 12h14m-7-7 7 7-7 7"></path></svg>
                  </span>
                </button>
              </div>
            `}
          </div>
          <div class="flex w-full gap-2 xs:gap-2.5 sm:w-auto shrink-0">
            <div class="flex-1 sm:w-auto sm:min-w-[110px] sm:max-w-[140px]">
              <button type="button" class="w-full bg-white hover:bg-zinc-50 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-medium py-2.5 px-3.5 rounded-xl flex items-center justify-center gap-1.5 transition-colors text-xs sm:text-sm border border-zinc-200 dark:border-zinc-800 min-h-[46px] sm:min-h-[48px] truncate cursor-pointer">
                <svg class="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"></path></svg>
                <span class="truncate">Share</span>
              </button>
            </div>
            <div class="flex-1 sm:w-auto sm:min-w-[110px] sm:max-w-[140px]">
              <button type="button" class="w-full bg-white hover:bg-rose-50/70 dark:bg-zinc-900 dark:hover:bg-rose-950/30 text-zinc-700 hover:text-rose-600 dark:text-zinc-200 dark:hover:text-rose-400 font-medium py-2.5 px-3.5 rounded-xl flex items-center justify-center gap-1.5 transition-colors text-xs sm:text-sm border border-zinc-200 hover:border-rose-200 dark:border-zinc-800 dark:hover:border-rose-900/60 min-h-[46px] sm:min-h-[48px] truncate cursor-pointer">
                <svg class="w-4 h-4 text-zinc-400 dark:text-zinc-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2zm9-13.5V9"></path></svg>
                <span class="truncate">Flag</span>
              </button>
            </div>
          </div>
        </div>

        <!-- 2.4 AppSimilarCarousel (Positioned immediately after share & flag action buttons) -->
        ${recommendedAppsHtml}

        <!-- 2.5 AppScreenshots -->
        <div>
          ${screenshotsHtml}
        </div>

        <!-- 2.6 AppAboutSection -->
        ${(app.custom_admin_box_html || desc || features || app.release_notes) ? `
        <div>
          <section aria-labelledby="app-overview-heading" class="w-full my-3 px-0 sm:px-4 md:px-6 text-left">
            <div class="py-4 sm:py-6 border-t border-zinc-200/80 dark:border-zinc-800">
              <div class="w-full pb-3 mb-4 border-b border-zinc-200/70 dark:border-zinc-800/80 text-left select-none">
                <h2 id="app-overview-heading" class="text-base xs:text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight">About this app</h2>
              </div>
              <div class="space-y-4 xs:space-y-5 sm:space-y-6 select-text">
                ${app.custom_admin_box_html ? `
                  <div class="bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/40 rounded-xl p-3 sm:p-4 shadow-xs">
                    ${app.custom_admin_box_heading ? `<h3 class="text-sm sm:text-base font-bold mb-2 text-amber-900 dark:text-amber-200">${escapeHtml(app.custom_admin_box_heading)}</h3>` : ''}
                    <div class="${RICH_HTML_CONTENT_STYLE}">${sanitizeHtml(app.custom_admin_box_html)}</div>
                  </div>
                ` : ''}
                ${desc ? `<div><div class="${RICH_HTML_CONTENT_STYLE}">${desc}</div></div>` : ''}
                ${features ? `
                  <div class="pt-4 sm:pt-5 border-t border-zinc-200/70 dark:border-zinc-800/80">
                    <h3 class="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-2.5">Key App Features</h3>
                    <div class="${RICH_HTML_CONTENT_STYLE}">${features}</div>
                  </div>
                ` : ''}
                ${app.release_notes ? `
                  <div class="pt-4 sm:pt-5 border-t border-zinc-200/70 dark:border-zinc-800/80">
                    <h3 class="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-2.5">What's New${version ? ` in Version ${escapeHtml(version)}` : ''}</h3>
                    <div class="bg-zinc-50 dark:bg-zinc-900/60 rounded-xl p-4 text-[14px] sm:text-[15px] text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap border border-zinc-200 dark:border-zinc-800">${escapeHtml(app.release_notes)}</div>
                  </div>
                ` : ''}
              </div>
            </div>
          </section>
        </div>
        ` : ''}

        <!-- 2.7 AppSafetyBoxes -->
        <div>
          ${alertsHtml}
        </div>
      </div>

      ${relatedNewsSectionHtml}

      <!-- 3. Reviews Section -->
      ${reviewsSectionHtml}

      <!-- 4. FAQs Section -->
      <div>
        ${faqsHtml}
      </div>
    </div>
  `;
}

