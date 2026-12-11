import React from 'react';
import { useData } from '../../contexts/DataContextPublic';
import { cn } from '../../lib/utilsPublic';
import { categoryToSlug, isRootAllAppsCategory } from '../../lib/seoUtils';

interface TabProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  hideOnSearch?: boolean;
}

export const PlayStoreTabs = React.memo(({ activeTab, onTabChange, hideOnSearch }: TabProps) => {
  const { settings } = useData();

  const tabs = React.useMemo(() => {
    const raw = Array.isArray(settings?.categories)
      ? settings.categories.map((c: string) => String(c || '').trim()).filter(Boolean)
      : [];
    if (raw.length === 0) return [];
    return raw.some(c => isRootAllAppsCategory(c)) ? raw : ["All Apps", ...raw];
  }, [settings?.categories]);
  
  const uniqueTabs = React.useMemo(() => {
    const seen = new Set<string>();
    const baseList = [...tabs];
    const cleanActive = (activeTab || '').trim();
    if (
      cleanActive &&
      !isRootAllAppsCategory(cleanActive) &&
      !baseList.some(t => t.toLowerCase().trim() === cleanActive.toLowerCase())
    ) {
      if (baseList.length === 0) baseList.push('All Apps');
      baseList.push(cleanActive);
    }
    return baseList.filter(tab => {
      const lower = tab.toLowerCase().trim();
      if (seen.has(lower)) return false;
      seen.add(lower);
      return true;
    });
  }, [tabs, activeTab]);

  if (hideOnSearch || uniqueTabs.length <= 1) return null;
  
  const getTabHref = (tab: string): string => {
    const lower = tab.toLowerCase().trim();
    if (isRootAllAppsCategory(tab)) {
      return '/';
    }
    if (lower === 'categories') {
      return '/categories';
    }
    if (lower === 'top charts') {
      return '/?tab=Top%20Charts';
    }
    const slug = categoryToSlug(tab);
    return slug ? `/category/${slug}` : '/';
  };

  const activeLower = (activeTab || '').toLowerCase().trim();
  const tabListRef = React.useRef<HTMLDivElement | null>(null);
  const activeTabRef = React.useRef<HTMLAnchorElement | null>(null);

  React.useEffect(() => {
    const container = tabListRef.current;
    const activeEl = activeTabRef.current;
    if (container && activeEl) {
      const targetLeft = activeEl.offsetLeft - (container.clientWidth / 2) + (activeEl.offsetWidth / 2);
      const prefersReducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      try {
        container.scrollTo({ left: Math.max(0, targetLeft), behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      } catch (e) {
        container.scrollLeft = Math.max(0, targetLeft);
      }
    }
  }, [activeLower]);

  return (
    <nav
      aria-label="Application categories"
      className="mb-3 sm:mb-4 sticky top-14 sm:top-16 z-30 bg-[var(--bg-primary)] -mx-2.5 px-2.5 xs:-mx-3 xs:px-3 ml:-mx-4 ml:px-4 sm:mx-0 sm:px-0 border-b border-zinc-200/80 dark:border-zinc-800/80"
    >
      <div ref={tabListRef} className="flex overflow-x-auto no-scrollbar gap-5 sm:gap-7">
        {uniqueTabs.map((tab) => {
          const isSelected = tab.toLowerCase().trim() === activeLower;
          return (
            <a
              key={tab}
              ref={isSelected ? activeTabRef : undefined}
              href={getTabHref(tab)}
              aria-current={isSelected ? 'page' : undefined}
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) {
                  e.preventDefault();
                  onTabChange(tab);
                }
              }}
              className={cn(
                "whitespace-nowrap min-h-[44px] py-2.5 text-[13px] sm:text-sm transition-colors border-b-2 -mb-px no-underline inline-flex items-center cursor-pointer shrink-0",
                isSelected 
                  ? "border-zinc-900 dark:border-white text-zinc-950 dark:text-white font-semibold" 
                  : "border-transparent text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 font-medium"
              )}
            >
              {tab}
            </a>
          );
        })}
      </div>
    </nav>
  );
});
