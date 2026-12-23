import { getField } from '../utils';
import { escapeHtml } from './common';
import { normalizeUrlSlugSegment } from '../../lib/urlNormalizer';

function extractYoutubeId(urlStr: string): string {
  if (!urlStr) return '';
  try {
    const url = new URL(urlStr);
    if (url.hostname.includes('youtube.com')) {
      if (url.pathname.startsWith('/shorts/') || url.pathname.startsWith('/live/') || url.pathname.startsWith('/embed/') || url.pathname.startsWith('/v/')) {
        return url.pathname.split('/')[2] || url.pathname.split('/')[1] || '';
      }
      return url.searchParams.get('v') || '';
    } else if (url.hostname.includes('youtu.be')) {
      return url.pathname.slice(1);
    }
  } catch (e) {
    if (urlStr.length === 11 && !urlStr.includes('/')) return urlStr;
  }
  const m = urlStr.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=|watch\?.+&v=))([^&?\s]+)/);
  if (m && m[1]) return m[1];
  return urlStr.split('/').pop()?.split('?')[0] || '';
}

export function renderVideosList(videos: any[], _settings: any): string {
  const publicVideos = (Array.isArray(videos) ? videos : []).filter(
    video =>
      video &&
      video.sync_to_public !== false &&
      String(video.sync_to_public) !== 'false' &&
      video.is_published !== false &&
      video.is_draft !== true
  );
  const safeVideos = publicVideos.slice(0, 6);
  let cards = '';
  safeVideos.forEach((v, idx) => {
    const title = getField(v, 'title');
    const slug = normalizeUrlSlugSegment(getField(v, 'slug') || getField(v, 'id'));
    const desc = getField(v, 'description', '');
    const videoUrl = getField(v, 'youtube_url') || getField(v, 'url', '');
    const videoId = extractYoutubeId(videoUrl);
    const thumb = getField(v, 'og_image_url') || getField(v, 'thumbnail_url') || getField(v, 'image_url') || (videoId
      ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
      : '');
    const createdAt = getField(v, 'created_at');
    const dateLabel = createdAt ? new Date(createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : 'Recent';
    const shortId = String(getField(v, 'id') || slug || '').substring(0, 8).toUpperCase();
    const isPrimaryLcp = idx === 0;
    const isEager = idx < 3;

    cards += `
      <article class="group flex flex-col bg-white dark:bg-zinc-900 border border-black/5 dark:border-white/10 rounded-2xl overflow-hidden hover:shadow-lg hover:border-blue-500/30 transition-all duration-300">
        <a href="/videos/${encodeURIComponent(slug)}" aria-label="Watch guide: ${escapeHtml(title || 'Video Guide')}" class="relative aspect-video w-full overflow-hidden bg-zinc-100 dark:bg-zinc-800 block">
          ${thumb ? `
            <img src="${escapeHtml(thumb)}" alt="${escapeHtml(title)}" referrerpolicy="no-referrer" decoding="${isPrimaryLcp ? 'sync' : 'async'}" loading="${isEager ? 'eager' : 'lazy'}"${isPrimaryLcp ? ' fetchpriority="high"' : ''} width="400" height="225" class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105" />
          ` : `
            <div class="w-full h-full bg-gradient-to-br from-blue-600/20 via-indigo-500/15 to-zinc-900/20 flex items-center justify-center"></div>
          `}
          <div class="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent opacity-70 group-hover:opacity-90 transition-opacity" aria-hidden="true"></div>
          <div class="absolute inset-0 flex items-center justify-center" aria-hidden="true">
            <div class="p-3.5 rounded-full bg-black/50 text-white border border-white/20 shadow-xl scale-95 group-hover:scale-110 group-hover:bg-blue-600 group-hover:border-transparent transition-all duration-300">
              <svg class="w-5 h-5 fill-current ml-0.5" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 3 20 12 6 21 6 3"></polygon></svg>
            </div>
          </div>
          <div class="absolute top-3 right-3 flex items-center gap-1 px-2.5 py-0.5 bg-black/70 rounded-full border border-white/10" aria-hidden="true">
            <svg class="w-3 h-3 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"></path><path d="m9 12 2 2 4-4"></path></svg>
            <span class="text-[10px] font-semibold text-white/90">Verified</span>
          </div>
        </a>
        <div class="p-5 flex-1 flex flex-col">
          <div class="flex items-center gap-2 mb-2 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
            <svg class="w-3.5 h-3.5" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"></rect><line x1="16" x2="16" y1="2" y2="6"></line><line x1="8" x2="8" y1="2" y2="6"></line><line x1="3" x2="21" y1="10" y2="10"></line></svg>
            <span>${escapeHtml(dateLabel)}</span>
          </div>
          <h2 class="text-base font-bold text-zinc-900 dark:text-zinc-100 leading-snug group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-2 mb-2">
            <a href="/videos/${encodeURIComponent(slug)}">${escapeHtml(title)}</a>
          </h2>
          ${desc ? `<p class="text-zinc-600 dark:text-zinc-400 text-xs font-normal leading-relaxed mb-4 line-clamp-2">${escapeHtml(desc)}</p>` : ''}
          <div class="mt-auto pt-3 border-t border-black/5 dark:border-white/5 flex items-center justify-between">
            <span class="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">ID: ${escapeHtml(shortId)}</span>
            <a href="/videos/${encodeURIComponent(slug)}" class="inline-flex items-center gap-1 min-h-[36px] text-xs font-bold text-blue-600 dark:text-blue-400 group-hover:underline">
              Watch Guide
              <svg class="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"></path><path d="m12 5 7 7-7 7"></path></svg>
            </a>
          </div>
        </div>
      </article>
    `;
  });

  return `
    <div class="min-h-screen max-w-[1550px] mx-auto pt-1 sm:pt-3 pb-16 px-0 sm:px-2 md:px-4">
      <div class="mb-2 sm:mb-4">
        <a href="/" class="inline-flex items-center gap-1.5 min-h-[44px] py-1 text-xs sm:text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline transition-colors group">
          <span class="inline-flex p-1 rounded-full bg-blue-50 dark:bg-blue-950/50 group-hover:-translate-x-1 transition-transform" aria-hidden="true">
            <svg class="w-3.5 h-3.5 sm:w-4 sm:h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 12H5M12 19l-7-7 7-7"></path></svg>
          </span>
          Home
        </a>
      </div>
      <div class="mb-6 sm:mb-8">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 sm:mb-6">
          <div class="flex items-center gap-3">
            <div class="p-2.5 sm:p-3 bg-blue-50 dark:bg-blue-900/30 rounded-2xl border border-blue-100 dark:border-blue-500/20 text-blue-600 dark:text-blue-400" aria-hidden="true">
              <svg class="w-6 h-6 sm:w-7 sm:h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"></path><rect x="2" y="6" width="14" height="12" rx="2"></rect></svg>
            </div>
            <div>
              <h1 class="text-xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-white m-0">Videos &amp; Guides</h1>
              <p class="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">Verified visual walkthroughs and platform guides</p>
            </div>
          </div>
          <div class="relative w-full sm:w-80">
            <input type="text" readonly class="block w-full min-h-[44px] py-2.5 bg-zinc-50 dark:bg-zinc-900 border border-black/10 dark:border-white/10 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/50 transition-all font-medium text-base sm:text-sm rounded-xl px-4 pr-11 text-zinc-900 dark:text-zinc-100" placeholder="Search videos..." value="" aria-label="Search videos" />
            <svg class="absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400 pointer-events-none" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8" stroke-width="2"></circle><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="m21 21-4.3-4.3"></path></svg>
          </div>
        </div>
      </div>
      ${safeVideos.length === 0 ? `
        <div class="text-center py-24 max-w-md mx-auto">
          <div class="w-16 h-16 bg-zinc-100 dark:bg-zinc-800 rounded-2xl flex items-center justify-center mx-auto mb-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true">
            <svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"></path><rect x="2" y="6" width="14" height="12" rx="2"></rect></svg>
          </div>
          <h2 class="text-lg font-bold text-zinc-900 dark:text-zinc-100 mb-2">No videos found</h2>
          <p class="text-sm text-zinc-600 dark:text-zinc-400 mb-6">No videos have been published yet.</p>
        </div>
      ` : `
        <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">${cards}</div>
      `}
      ${(() => {
        const ITEMS_PER_PAGE = 6;
        const totalPages = Math.max(1, Math.ceil(publicVideos.length / ITEMS_PER_PAGE));
        if (totalPages <= 1) return '';
        const safeCurrentPage = 1;
        const pagesHtml = Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => {
          const isCurrent = p === safeCurrentPage;
          if (p === 1 || p === totalPages || (p >= safeCurrentPage - 1 && p <= safeCurrentPage + 1)) {
            return `<a href="${p === 1 ? '/videos' : `/videos?page=${p}`}" ${isCurrent ? 'aria-current="page"' : ''} class="w-10 h-10 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center no-underline ${isCurrent ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20' : 'bg-zinc-100 dark:bg-zinc-800/80 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'}" aria-label="Go to page ${p}">${p}</a>`;
          }
          if (p === safeCurrentPage + 2 && safeCurrentPage < totalPages - 2) {
            return '<span class="px-1 text-xs text-zinc-500 dark:text-zinc-400 select-none">...</span>';
          }
          return '';
        }).join('');
        return `
          <nav aria-label="Videos pagination" class="mt-14 pt-8 border-t border-black/5 dark:border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p class="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
              Showing <span class="text-zinc-900 dark:text-zinc-100">1</span>–<span class="text-zinc-900 dark:text-zinc-100">${Math.min(ITEMS_PER_PAGE, publicVideos.length)}</span> of <span class="text-zinc-900 dark:text-zinc-100">${publicVideos.length}</span> guides
            </p>
            <div class="flex items-center gap-1.5 flex-wrap justify-center">
              <span class="min-h-[40px] min-w-[40px] flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 opacity-40 pointer-events-none transition-all select-none" aria-disabled="true" aria-label="Previous page">
                <svg class="w-4 h-4" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"></path></svg>
                <span class="hidden sm:inline">Prev</span>
              </span>
              ${pagesHtml}
              <a href="/videos?page=2" class="min-h-[40px] min-w-[40px] flex items-center justify-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-all cursor-pointer no-underline" aria-label="Next page">
                <span class="hidden sm:inline">Next</span>
                <svg class="w-4 h-4" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"></path></svg>
              </a>
            </div>
          </nav>
        `;
      })()}
    </div>
  `;
}

export function renderVideoDetail(slug: string, videos: any[], _settings: any): string {
  const cleanSlug = decodeURIComponent(slug).toLowerCase();
  const v = (Array.isArray(videos) ? videos : []).find(item =>
    item &&
    item.sync_to_public !== false &&
    String(item.sync_to_public) !== 'false' &&
    item.is_published !== false &&
    item.is_draft !== true &&
    ((getField(item, 'slug') || '').toLowerCase() === cleanSlug || (getField(item, 'id') || '').toLowerCase() === cleanSlug)
  );
  if (!v) return `<div class="py-20 text-center max-w-md mx-auto min-h-[60vh]"><h1 class="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100 mb-2">Transmission Not Found</h1><a href="/videos" class="text-blue-500 hover:underline">View other videos</a></div>`;
  const title = getField(v, 'title');
  const desc = getField(v, 'description', '');
  const videoUrl = getField(v, 'youtube_url') || getField(v, 'url', '');
  const videoId = extractYoutubeId(videoUrl);
  const createdAt = getField(v, 'created_at');
  const dateLabel = createdAt ? new Date(createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : 'Recently Published';

  return `
    <div class="max-w-[1550px] mx-auto px-0 sm:px-2 md:px-4 pb-12">
      <div class="mb-3 sm:mb-5 pt-1 sm:pt-3">
        <a href="/videos" class="inline-flex items-center gap-2 min-h-[44px] py-1 text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-700 transition-colors group">
          <span class="inline-flex p-1.5 rounded-full bg-blue-50 dark:bg-blue-900/20 group-hover:-translate-x-1 transition-transform" aria-hidden="true">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 12H5M12 19l-7-7 7-7"></path></svg>
          </span>
          Videos
        </a>
      </div>
      <div class="bg-transparent sm:bg-zinc-50 sm:dark:bg-zinc-800/30 rounded-none sm:rounded-[32px] overflow-hidden shadow-none sm:shadow-sm border-0 sm:border sm:border-black/5 sm:dark:border-white/5 relative">
        <div class="relative w-full bg-black rounded-2xl sm:rounded-none overflow-hidden">
          <div class="aspect-video w-full max-w-5xl mx-auto">
            ${videoId ? `<iframe class="w-full h-full" src="https://www.youtube.com/embed/${escapeHtml(videoId)}?autoplay=0" title="${escapeHtml(title)}" frameborder="0" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>` : `<div class="flex items-center justify-center h-full text-zinc-500 font-medium text-sm">Invalid video URL</div>`}
          </div>
        </div>
        <div class="py-4 px-0.5 sm:p-10">
          <div class="flex items-center gap-2 mb-3">
            <span class="bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400 text-[10px] font-semibold px-2.5 py-0.5 rounded-full uppercase tracking-wider">Video Hub</span>
          </div>
          <h1 class="text-xl sm:text-4xl font-bold leading-tight mb-3 tracking-tight text-zinc-900 dark:text-zinc-100">${escapeHtml(title)}</h1>
          <div class="flex items-center gap-2 mb-8 text-sm font-medium text-zinc-600 dark:text-zinc-400">
            <svg class="w-4 h-4" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"></rect><line x1="16" x2="16" y1="2" y2="6"></line><line x1="8" x2="8" y1="2" y2="6"></line><line x1="3" x2="21" y1="10" y2="10"></line></svg>
            <span>${escapeHtml(dateLabel)}</span>
          </div>
          <div class="rich-html-boundary max-w-none text-zinc-700 dark:text-zinc-300 leading-relaxed text-base">
            <p>${escapeHtml(desc)}</p>
          </div>
          <div class="mt-12 pt-10 border-t border-black/5 dark:border-white/5">
            <h2 class="text-xl font-bold flex items-center gap-2 mb-8 tracking-tight text-zinc-900 dark:text-zinc-100">
              <svg class="w-5 h-5 text-blue-500" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
              Comments (0)
            </h2>
            <form class="mb-10" action="#" method="post">
              <div class="relative">
                <textarea readonly aria-label="Add a comment" placeholder="Add a comment..." class="w-full bg-white dark:bg-zinc-900 border border-black/10 dark:border-white/10 rounded-2xl p-4 pr-16 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500/30 transition-all min-h-[120px] resize-y outline-none text-base sm:text-sm font-normal text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400"></textarea>
                <button type="button" disabled class="absolute bottom-3.5 right-3.5 w-11 h-11 bg-blue-600 text-white rounded-xl flex items-center justify-center hover:bg-blue-700 transition-all disabled:opacity-50 active:scale-[0.95] cursor-pointer" aria-label="Submit comment">
                  <svg class="w-4 h-4 mr-0.5" aria-hidden="true" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4Z"></path><path d="M22 2 11 13"></path></svg>
                </button>
              </div>
            </form>
            <div class="space-y-4">
              <div class="py-16 text-center">
                <p class="text-sm font-medium text-zinc-600 dark:text-zinc-400">No comments yet. Be the first!</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}
