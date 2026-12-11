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

export function AppSpecsBar({ rating, file_size, category, version }: AppSpecsBarProps) {
  const displayCategory = React.useMemo(() => {
    if (!category) return '';
    const parts = category.split(',').map(c => c.trim()).filter(Boolean);
    const nonGeneric = parts.filter(c => {
      const lower = c.toLowerCase();
      return lower !== 'all apps' && lower !== 'all' && lower !== 'apps' && lower !== 'general';
    });
    return nonGeneric.length > 0 ? nonGeneric[0] : (parts[0] || '');
  }, [category]);

  const categoryHref = React.useMemo(() => {
    if (!displayCategory || isRootAllAppsCategory(displayCategory)) return '/';
    const slug = categoryToSlug(displayCategory);
    return slug ? `/category/${encodeURIComponent(slug)}` : '/';
  }, [displayCategory]);

  const isRated = typeof rating === 'number' && !isNaN(rating) && rating > 0;
  const cleanSize = String(file_size || '').trim();
  const cleanVersion = String(version || '').trim();

  const items: Array<{ key: string; label: string; node: React.ReactNode }> = [];

  if (isRated) {
    items.push({
      key: 'rating',
      label: 'Rating',
      node: (
        <div className="min-h-[26px] flex items-center justify-center gap-1 font-bold tabular-nums text-[13.5px] xs:text-sm sm:text-base text-zinc-900 dark:text-zinc-100">
          <span>{rating.toFixed(1)}</span>
          <Star aria-hidden="true" className="w-3.5 h-3.5 fill-current text-amber-400" />
        </div>
      ),
    });
  }

  if (cleanSize) {
    items.push({
      key: 'size',
      label: 'Size',
      node: (
        <div className="min-h-[26px] flex items-center justify-center font-bold tabular-nums text-[13.5px] xs:text-sm sm:text-base text-zinc-900 dark:text-zinc-100 truncate max-w-full">
          {cleanSize}
        </div>
      ),
    });
  }

  if (displayCategory) {
    items.push({
      key: 'category',
      label: 'Category',
      node: (
        <Link
          to={categoryHref}
          aria-label={`Browse ${displayCategory} apps`}
          className="min-h-[26px] inline-flex items-center justify-center font-bold text-[13px] xs:text-sm sm:text-base text-zinc-900 dark:text-zinc-100 hover:text-emerald-700 dark:hover:text-emerald-400 underline-offset-4 hover:underline leading-none truncate max-w-full transition-colors"
          title={`View all ${displayCategory} apps`}
        >
          {displayCategory}
        </Link>
      ),
    });
  }

  if (cleanVersion) {
    items.push({
      key: 'version',
      label: 'Version',
      node: (
        <div className="min-h-[26px] flex items-center justify-center font-bold tabular-nums text-[13.5px] xs:text-sm sm:text-base text-zinc-900 dark:text-zinc-100 truncate max-w-full">
          {cleanVersion}
        </div>
      ),
    });
  }

  if (items.length === 0) return null;

  const gridColsClass =
    items.length === 1
      ? 'grid-cols-1'
      : items.length === 2
      ? 'grid-cols-2'
      : items.length === 3
      ? 'grid-cols-3'
      : 'grid-cols-4';

  return (
    <div className={`w-full grid ${gridColsClass} py-3.5 sm:py-4 mb-5 sm:mb-6 border-y border-zinc-200 dark:border-zinc-800`}>
      {items.map((item, idx) => (
        <div
          key={item.key}
          className={`flex flex-col items-center justify-center px-1.5 xs:px-2 text-center min-w-0 ${
            idx > 0 ? 'border-l border-zinc-200 dark:border-zinc-800' : ''
          }`}
        >
          {item.node}
          <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mt-0.5 truncate max-w-full">
            {item.label}
          </div>
        </div>
      ))}
    </div>
  );
}

export default AppSpecsBar;
