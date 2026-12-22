import { ChevronRight } from 'lucide-react';
import {
  appMatchesCategory,
  categoryToSlug,
  getAllPublicCategories,
  getCategoryMetadata,
  isRootAllAppsCategory,
  isSpecialCategoryTab
} from '../../../lib/seoUtils';

interface HomeCategoryGridProps {
  categories: string[];
  setActiveTab: (tab: string) => void;
  apps?: any[];
  settings?: any;
}

export default function HomeCategoryGrid({
  categories,
  setActiveTab,
  apps = [],
  settings
}: HomeCategoryGridProps) {
  const uniqueCats =
    settings || (apps && apps.length > 0)
      ? getAllPublicCategories(settings || { categories }, apps)
      : (() => {
          const seen = new Set<string>();
          return (categories || []).filter((c) => {
            const slug = categoryToSlug(c);
            if (!slug || seen.has(slug)) return false;
            if (isRootAllAppsCategory(c) || isSpecialCategoryTab(c)) return false;
            seen.add(slug);
            return true;
          });
        })();

  if (uniqueCats.length === 0) {
    return (
      <div className="p-8 text-center rounded-2xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/80 dark:border-zinc-800">
        <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
          No categories configured yet.
        </p>
      </div>
    );
  }

  const isSsrInitial =
    typeof window !== 'undefined' &&
    Boolean((window as any).__SSR_PATH__ || (window as any).__INITIAL_DATA__?._ssrPath);

  return (
    <div className={`grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5 ${isSsrInitial ? '' : 'animate-fade-in '}px-0`}>
      {uniqueCats.map((cat, idx) => {
        const slug = categoryToSlug(cat);
        const href = slug ? `/category/${slug}` : '/categories';
        const appCount = apps.length > 0 ? apps.filter((app) => appMatchesCategory(app, cat)).length : 0;
        const catMeta = getCategoryMetadata(cat, settings);
        const descPreview = catMeta?.meta_description?.trim() || '';

        return (
          <a
            key={`cat-grid-${slug || cat}-${idx}`}
            href={href}
            onClick={(e) => {
              if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                e.preventDefault();
                setActiveTab(cat);
              }
            }}
            className="group flex items-center justify-between gap-3 px-4 py-3.5 min-h-[60px] rounded-xl bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40 text-left transition-colors duration-150 cursor-pointer no-underline"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2 min-w-0">
                <span className="font-semibold text-[14px] sm:text-[15px] text-zinc-900 dark:text-zinc-100 truncate">
                  {cat}
                </span>
                {apps.length > 0 && (
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
                    {appCount} {appCount === 1 ? 'app' : 'apps'}
                  </span>
                )}
              </div>
              {descPreview && (
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                  {descPreview}
                </p>
              )}
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-400 dark:text-zinc-500 group-hover:text-zinc-700 dark:group-hover:text-zinc-300 shrink-0 transition-colors" />
          </a>
        );
      })}
    </div>
  );
}

