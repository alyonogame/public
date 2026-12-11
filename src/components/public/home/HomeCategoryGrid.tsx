import { FolderOpen, ChevronRight } from 'lucide-react';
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

  return (
    <div className="grid grid-cols-1 xs:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5 animate-fade-in px-0">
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
            className="group flex items-start justify-between gap-2.5 sm:gap-3 p-3.5 sm:p-4 min-h-[64px] rounded-xl sm:rounded-2xl bg-white dark:bg-zinc-900/70 border border-zinc-200/80 dark:border-zinc-800 hover:border-blue-400/70 dark:hover:border-blue-500/50 hover:shadow-sm text-left active:scale-[0.99] transition-all duration-200 cursor-pointer no-underline"
          >
            <div className="flex items-start gap-2.5 sm:gap-3 min-w-0 flex-1">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-50 dark:bg-blue-900/25 flex items-center justify-center text-blue-600 dark:text-blue-400 shrink-0 mt-0.5">
                <FolderOpen className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-semibold text-[13.5px] sm:text-[15px] text-zinc-900 dark:text-zinc-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 truncate transition-colors">
                    {cat}
                  </span>
                  {apps.length > 0 && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 tabular-nums shrink-0">
                      {appCount}
                    </span>
                  )}
                </div>
                {descPreview && (
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                    {descPreview}
                  </p>
                )}
              </div>
            </div>
            <ChevronRight className="w-4 h-4 text-zinc-400 dark:text-zinc-500 group-hover:text-blue-500 shrink-0 mt-2.5 transition-colors" />
          </a>
        );
      })}
    </div>
  );
}

