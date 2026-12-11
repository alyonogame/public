import React from 'react';
import { Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { categoryToSlug, isRootAllAppsCategory } from '../../lib/seoUtils';

interface AppSpecsBarProps {
  rating?: number;
  hasReviews?: boolean;
  file_size?: string;
  category?: string;
  version?: string;
}

export function AppSpecsBar({ rating, hasReviews, file_size, category, version }: AppSpecsBarProps) {
  // Extract specific meaningful category
  const displayCategory = React.useMemo(() => {
    if (!category) return 'General';
    const parts = category.split(',').map(c => c.trim()).filter(Boolean);
    const nonGeneric = parts.filter(c => {
      const lower = c.toLowerCase();
      return lower !== 'all apps' && lower !== 'all' && lower !== 'apps' && lower !== 'general';
    });
    return nonGeneric.length > 0 ? nonGeneric[0] : (parts[0] || 'General');
  }, [category]);

  const categoryHref = React.useMemo(() => {
    if (!displayCategory || isRootAllAppsCategory(displayCategory)) return '/';
    const slug = categoryToSlug(displayCategory);
    return slug ? `/category/${encodeURIComponent(slug)}` : '/';
  }, [displayCategory]);

  const isRated = typeof rating === 'number' && rating > 0;

  return (
    <div className="w-full grid grid-cols-4 py-3.5 sm:py-4 mb-5 sm:mb-6 border-y border-zinc-200 dark:border-zinc-800">
      {/* Column 1: Rating */}
      <div className="flex flex-col items-center justify-center px-1.5 xs:px-2 text-center min-w-0">
        <div className="min-h-[26px] flex items-center justify-center gap-1 font-bold tabular-nums text-[13.5px] xs:text-sm sm:text-base text-zinc-900 dark:text-zinc-100">
          <span>{isRated ? rating.toFixed(1) : '--'}</span>
          <Star aria-hidden="true" className={`w-3.5 h-3.5 ${isRated ? 'fill-current text-amber-400' : 'text-zinc-300 dark:text-zinc-600'}`} />
        </div>
        <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mt-0.5 truncate max-w-full">
          {isRated ? 'Rating' : 'Unrated'}
        </div>
      </div>

      {/* Column 2: Size */}
      <div className="flex flex-col items-center justify-center px-1.5 xs:px-2 text-center border-l border-zinc-200 dark:border-zinc-800 min-w-0">
        <div className="min-h-[26px] flex items-center justify-center font-bold tabular-nums text-[13.5px] xs:text-sm sm:text-base text-zinc-900 dark:text-zinc-100 truncate max-w-full">
          {file_size || '45 MB'}
        </div>
        <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mt-0.5">Size</div>
      </div>

      {/* Column 3: Type */}
      <div className="flex flex-col items-center justify-center px-1.5 xs:px-2 text-center border-l border-zinc-200 dark:border-zinc-800 min-w-0">
        <Link 
          to={categoryHref}
          aria-label={`Browse ${displayCategory} apps`}
          className="min-h-[26px] inline-flex items-center justify-center font-bold text-[13px] xs:text-sm sm:text-base text-zinc-900 dark:text-zinc-100 hover:text-emerald-700 dark:hover:text-emerald-400 underline-offset-4 hover:underline leading-none truncate max-w-full transition-colors"
          title={`View all ${displayCategory} apps`}
        >
          {displayCategory}
        </Link>
        <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mt-0.5">Category</div>
      </div>

      {/* Column 4: Version */}
      <div className="flex flex-col items-center justify-center px-1.5 xs:px-2 text-center border-l border-zinc-200 dark:border-zinc-800 min-w-0">
        <div className="min-h-[26px] flex items-center justify-center font-bold tabular-nums text-[13.5px] xs:text-sm sm:text-base text-zinc-900 dark:text-zinc-100 truncate max-w-full">
          {version || '1.0'}
        </div>
        <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mt-0.5">Version</div>
      </div>
    </div>
  );
}

export default AppSpecsBar;
