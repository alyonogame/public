import React, { memo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Clock, Calendar, Pin, Share2 } from 'lucide-react';
import { getOptimizedImageUrl } from '../../../seo/utils';
import { calculateReadingTime, formatNewsDate, getPlainTextSnippet } from './newsUtils';
import { normalizeUrlSlugSegment } from '../../../lib/urlNormalizer';

interface NewsCardProps {
  item: any;
  index?: number;
  onShare: (item: any) => void;
}

function NewsCardComponent({ item, index, onShare }: NewsCardProps) {
  const navigate = useNavigate();
  const [imgError, setImgError] = useState(false);
  const coverImage = item.og_image_url || item.image_url || item.logo_url || item.image || '';
  const optimizedCover = coverImage ? (getOptimizedImageUrl(coverImage, 600) || coverImage) : '';
  const readingTime = calculateReadingTime(item.content || item.description_html || item.description);
  const formattedDate = formatNewsDate(item.date, item.published_at, item.created_at);
  const snippet = getPlainTextSnippet(item.description || item.seo_description || item.content);
  const slugOrId = normalizeUrlSlugSegment(item.slug || item.id);
  const articleUrl = `/news/${encodeURIComponent(slugOrId)}`;
  const category = (item.category || '').trim();
  const isEager = typeof index === 'number' && index < 3;

  const handleCardClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button') || (e.target as HTMLElement).closest('a')) {
      return;
    }
    navigate(articleUrl);
  };

  return (
    <article 
      onClick={handleCardClick}
      className="group bg-white dark:bg-zinc-900 overflow-hidden flex flex-col hover:shadow-lg transition-shadow duration-200 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 cursor-pointer text-left"
    >
      <Link 
        to={articleUrl} 
        className="relative w-full aspect-[16/9] overflow-hidden bg-zinc-100 dark:bg-zinc-800/60 block shrink-0 no-underline"
        aria-label={`Read full news article: ${item.title || 'News Article'}`}
      >
        {optimizedCover && !imgError ? (
          <img 
            src={optimizedCover} 
            alt={item.title || 'News article thumbnail'} 
            className="w-full h-full object-cover object-center block transition-transform duration-200 group-hover:scale-[1.02]"
            loading={isEager ? 'eager' : 'lazy'}
            decoding={index === 0 ? 'sync' : 'async'}
            fetchPriority={index === 0 ? 'high' : undefined}
            width={600}
            height={338}
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-zinc-100 dark:bg-zinc-800/70">
            <span className="text-sm font-semibold text-zinc-400 dark:text-zinc-500 tracking-wider uppercase">
              {category || 'News'}
            </span>
          </div>
        )}
      </Link>

      <div className="p-4 sm:p-5 flex-1 flex flex-col">
        {(item.is_pinned || category || formattedDate || readingTime) && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400 mb-2">
            {item.is_pinned && (
              <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
                <Pin className="w-3 h-3" aria-hidden="true" />
                <span>Pinned</span>
              </span>
            )}
            {category && (
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                {category}
              </span>
            )}
            {formattedDate && (
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{formattedDate}</span>
              </span>
            )}
            {readingTime && (
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{readingTime}</span>
              </span>
            )}
          </div>
        )}

        <Link 
          to={articleUrl} 
          className="hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors block mb-2 no-underline"
        >
          <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white line-clamp-2 leading-snug">
            {item.title}
          </h2>
        </Link>

        {snippet && (
          <p className="text-[13px] sm:text-sm text-zinc-600 dark:text-zinc-400 line-clamp-3 leading-relaxed mb-4 flex-1">
            {snippet}
          </p>
        )}

        <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between text-xs font-semibold mt-auto">
          <Link 
            to={articleUrl}
            className="min-h-[44px] text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 no-underline"
          >
            <span>Read Article →</span>
          </Link>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onShare(item);
            }}
            className="w-11 h-11 -mr-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 flex items-center justify-center transition-colors cursor-pointer"
            title="Share article"
            aria-label="Share article"
          >
            <Share2 className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}

export default memo(NewsCardComponent);

