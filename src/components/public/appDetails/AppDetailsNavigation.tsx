import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Newspaper, ArrowRight } from 'lucide-react';
import { normalizeUrlSlugSegment } from '../../../lib/urlNormalizer';

interface AppDetailsNavigationProps {
  appName: string;
  relatedNewsCount: number;
  relatedNewsSlug?: string;
}

export const AppDetailsNavigation: React.FC<AppDetailsNavigationProps> = ({ appName, relatedNewsCount, relatedNewsSlug }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const cleanNewsSlug = relatedNewsSlug ? normalizeUrlSlugSegment(relatedNewsSlug) : '';
  const newsLink = cleanNewsSlug ? `/news/${encodeURIComponent(cleanNewsSlug)}` : `/news?q=${encodeURIComponent(appName)}`;
  const cameFromCatalog = Boolean((location.state as { fromCatalog?: boolean } | null)?.fromCatalog);

  const handleBackClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (
      cameFromCatalog &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.shiftKey &&
      !e.altKey &&
      e.button === 0
    ) {
      e.preventDefault();
      navigate(-1);
    }
  };

  return (
    <nav aria-label="Application navigation" className="flex items-center justify-between gap-2 xs:gap-3 px-0 sm:px-4 md:px-6 mb-2.5 xs:mb-3.5">
      <Link 
        to="/" 
        onClick={handleBackClick}
        className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] py-1 text-xs xs:text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline transition-colors group shrink-0"
      >
        <span className="inline-flex p-1 rounded-full bg-blue-50 dark:bg-blue-900/20 group-hover:-translate-x-1 transition-transform" aria-hidden="true">
          <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        </span>
        <span>Back to storefront</span>
      </Link>

      {/* Lightweight Related News Gateway Button */}
      <Link
        to={newsLink}
        className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[36px] px-3 py-1 rounded-full text-xs font-semibold text-zinc-700 dark:text-zinc-200 bg-zinc-100 hover:bg-zinc-200/90 dark:bg-zinc-800/80 dark:hover:bg-zinc-700/80 border border-black/5 dark:border-white/10 transition-all shadow-xs group cursor-pointer active:scale-95 shrink-0"
        title={`Read latest news and updates for ${appName}`}
      >
        <span className="inline-flex p-1 rounded-full bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 group-hover:scale-110 transition-transform" aria-hidden="true">
          <Newspaper className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
        </span>
        <span>News</span>
        {relatedNewsCount > 0 && (
          <span className="px-1.5 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold leading-none">
            {relatedNewsCount}
          </span>
        )}
        <ArrowRight className="w-3 h-3 text-zinc-500 dark:text-zinc-400 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
      </Link>
    </nav>
  );
};
