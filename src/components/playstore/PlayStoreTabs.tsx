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
    let list = settings?.categories && settings.categories.length > 0 
      ? settings.categories 
      : ["All Apps", "Games", "Apps", "Entertainment"];
      
    if (list.length > 0 && !list.some(c => isRootAllAppsCategory(c))) {
      list = ["All Apps", ...list];
    }
    return list;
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
      baseList.push(cleanActive);
    }
    return baseList.filter(tab => {
      const lower = tab.toLowerCase().trim();
      if (seen.has(lower)) return false;
      seen.add(lower);
      return true;
    });
  }, [tabs, activeTab]);

  if (hideOnSearch) return null;
  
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
      className="mb-2.5 sm:mb-3 sticky top-14 sm:top-16 z-30 bg-[var(--bg-primary)] -mx-2.5 px-2.5 xs:-mx-3 xs:px-3 ml:-mx-4 ml:px-4 sm:mx-0 sm:px-0 py-1.5 sm:py-2 border-b border-black/[0.05] dark:border-white/[0.06]"
    >
      <div ref={tabListRef} className="flex overflow-x-auto no-scrollbar gap-1.5 sm:gap-2">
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
                "whitespace-nowrap min-h-[44px] sm:min-h-[38px] px-3.5 sm:px-4 text-xs xs:text-[13px] sm:text-[13.5px] font-semibold transition-colors rounded-full border no-underline inline-flex items-center cursor-pointer shrink-0",
                isSelected 
                  ? "bg-blue-600 text-white border-blue-600 shadow-xs" 
                  : "bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border-zinc-200/80 dark:border-zinc-700/60 hover:bg-zinc-200/80 dark:hover:bg-zinc-700"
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
