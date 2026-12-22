/**
 * Home landing page layout
 * Features the showcase carousel, real-time download tabs, and categorized app directories.
 */

import { useState, useEffect, useMemo, useCallback, useDeferredValue, useRef } from 'react';
import { useSearchParams, useLocation, useNavigate, useNavigationType, useParams, Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useData } from '../contexts/DataContextPublic';
import Meta from '../components/Meta';
import {
  HOMEPAGE_APP_LIMIT,
  appMatchesCategory,
  categoryToSlug,
  formatCategoryExplanationHtml,
  getAllPublicCategories,
  getCategoryMetadata,
  isRootAllAppsCategory,
  isSpecialCategoryTab,
  normalizeNonWwwDomain,
  resolveCategoryNameFromSlug
} from '../lib/seoUtils';
import { safeHtml } from '../lib/safeHtmlPublic';
import { normalizeUrlSlugSegment } from '../lib/urlNormalizer';
import { FeaturedBanner, PlayStoreTabs, TopChartItem, AppListItem } from '../components/PlayStoreUI';
import { WebsiteTitleHero } from '../components/WebsiteTitleHero';
import NewAdditions from '../components/public/NewAdditions';
import HomeFilterBar from '../components/public/HomeFilterBar';
import HomeFaqSection from '../components/public/HomeFaqSection';
import HomeCategoryGrid from '../components/public/home/HomeCategoryGrid';
import HomeSearchResults from '../components/public/home/HomeSearchResults';

const ITEMS_PER_PAGE = 24;
const STORAGE_KEY_PREFIX = 'home_feed_state:';

function getFeedStorageKey(pathname: string): string {
  const clean = (pathname || '/').toLowerCase().replace(/\/+$/, '') || '/';
  return `${STORAGE_KEY_PREFIX}${clean}`;
}

export default function Home() {
  const { apps: mockApps, settings: mockSettings, ensureFullCatalogLoaded } = useData();
  const { category: categoryParam } = useParams<{ category?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const storageKey = getFeedStorageKey(location.pathname);

  const [searchTerm, setSearchTerm] = useState(searchParams.get('q') || searchParams.get('s') || '');
  const [activeTab, setActiveTab] = useState(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam) return tabParam;
    const pLower = location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
    if (pLower === '/categories') return 'Categories';
    if (categoryParam) {
      return resolveCategoryNameFromSlug(categoryParam, mockSettings?.categories, mockApps);
    }
    return 'All Apps';
  });
  const [ratingFilter, setRatingFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('default');

  const navType = useNavigationType();

  const pageFromUrl = parseInt(searchParams.get('page') || '1', 10) || 1;
  const [visibleCount, setVisibleCount] = useState<number>(() => {
    if (navType === 'POP') {
      try {
        const saved = sessionStorage.getItem(getFeedStorageKey(location.pathname));
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && typeof parsed.visibleCount === 'number' && parsed.visibleCount > 0) {
            return parsed.visibleCount;
          }
        }
      } catch (e) {
        // Fallback
      }
    }
    return Math.max(ITEMS_PER_PAGE, pageFromUrl * ITEMS_PER_PAGE);
  });

  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const tabBarRef = useRef<HTMLDivElement | null>(null);
  const isInitialScrollMountRef = useRef(true);
  const lastScrollYRef = useRef<number>(typeof window !== 'undefined' ? window.scrollY : 0);

  const deferredSearchTerm = useDeferredValue(searchTerm);
  const deferredActiveTab = useDeferredValue(activeTab);
  const deferredRatingFilter = useDeferredValue(ratingFilter);
  const deferredSortBy = useDeferredValue(sortBy);

  useEffect(() => {
    ensureFullCatalogLoaded?.();
    if (typeof window !== 'undefined' && mockApps.length < 25) {
      window.dispatchEvent(new Event('open-catalog-route'));
    }
  }, [ensureFullCatalogLoaded, mockApps.length]);

  useEffect(() => {
    const wasInitialMount = isInitialScrollMountRef.current;
    isInitialScrollMountRef.current = false;

    if (navType === 'POP') {
      try {
        const saved = sessionStorage.getItem(storageKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && typeof parsed.visibleCount === 'number' && parsed.visibleCount > ITEMS_PER_PAGE) {
            setVisibleCount((prev) => Math.max(prev, parsed.visibleCount));
          }
          if (parsed && typeof parsed.scrollY === 'number' && parsed.scrollY > 0) {
            lastScrollYRef.current = parsed.scrollY;
            window.scrollTo({ top: parsed.scrollY, behavior: 'instant' });
            const rafId = window.requestAnimationFrame(() => {
              if (Math.abs(window.scrollY - parsed.scrollY) > 24) {
                window.scrollTo({ top: parsed.scrollY, behavior: 'instant' });
              }
            });
            const lateTimer = window.setTimeout(() => {
              if (Math.abs(window.scrollY - parsed.scrollY) > 24) {
                window.scrollTo({ top: parsed.scrollY, behavior: 'instant' });
              }
            }, 120);
            return () => {
              window.cancelAnimationFrame(rafId);
              window.clearTimeout(lateTimer);
            };
          }
        }
      } catch (e) {
        // Ignore
      }
    } else {
      try {
        sessionStorage.removeItem(storageKey);
      } catch (e) {
        // Ignore
      }
      // On initial SSR takeover, avoid yanking the user back to 0 if they already began scrolling
      if (!wasInitialMount) {
        lastScrollYRef.current = 0;
        window.scrollTo(0, 0);
      }
    }
  }, [navType, storageKey]);

  const feedStateRef = useRef({ visibleCount, activeTab, storageKey });
  useEffect(() => {
    feedStateRef.current = { visibleCount, activeTab, storageKey };
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({
        visibleCount,
        scrollY: lastScrollYRef.current,
        activeTab
      }));
    } catch (e) {
      // Ignore
    }
  }, [visibleCount, activeTab, storageKey]);

  useEffect(() => {
    let scrollDebounceTimer: ReturnType<typeof setTimeout> | null = null;

    const persistFeedState = () => {
      try {
        sessionStorage.setItem(feedStateRef.current.storageKey, JSON.stringify({
          visibleCount: feedStateRef.current.visibleCount,
          scrollY: lastScrollYRef.current,
          activeTab: feedStateRef.current.activeTab
        }));
      } catch (e) {
        // Ignore
      }
    };

    const handleScroll = () => {
      lastScrollYRef.current = window.scrollY;
      if (scrollDebounceTimer) clearTimeout(scrollDebounceTimer);
      scrollDebounceTimer = setTimeout(persistFeedState, 180);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('beforeunload', persistFeedState);
    return () => {
      if (scrollDebounceTimer) clearTimeout(scrollDebounceTimer);
      persistFeedState();
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('beforeunload', persistFeedState);
    };
  }, []);

  useEffect(() => {
    const q = searchParams.get('q') ?? searchParams.get('s');
    if (q !== null) {
      if (q !== searchTerm) setSearchTerm(q);
    } else if (searchTerm !== '') {
      setSearchTerm('');
    }
    const tab = searchParams.get('tab');
    const pathLower = location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
    if (tab) {
      const tabLower = tab.toLowerCase().trim();
      if (tabLower === 'top charts') {
        setActiveTab('Top Charts');
      } else if (tabLower === 'categories') {
        setActiveTab('Categories');
        navigate('/categories', { replace: true });
      } else if (isRootAllAppsCategory(tab)) {
        setActiveTab('All Apps');
        navigate('/', { replace: true });
      } else {
        const canonicalName = resolveCategoryNameFromSlug(tab, mockSettings?.categories, mockApps);
        const slug = categoryToSlug(canonicalName);
        setActiveTab(canonicalName);
        if (slug) {
          navigate(`/category/${slug}`, { replace: true });
        }
      }
    } else if (pathLower === '/categories') {
      setActiveTab('Categories');
    } else if (categoryParam) {
      const resolved = resolveCategoryNameFromSlug(categoryParam, mockSettings?.categories, mockApps);
      setActiveTab(resolved);
    } else if (pathLower === '/' || pathLower === '/new-apps') {
      setActiveTab('All Apps');
    }
  }, [searchParams, categoryParam, location.pathname, mockSettings.categories, mockApps, navigate]);

  const handleTabSelect = useCallback((nextTab: string) => {
    setActiveTab(nextTab);
    const lower = (nextTab || '').toLowerCase().trim();
    const pathLower = location.pathname.toLowerCase().replace(/\/+$/, '') || '/';

    if (isRootAllAppsCategory(nextTab)) {
      if (pathLower !== '/' || searchParams.has('tab') || searchParams.has('page')) {
        navigate('/');
      }
      return;
    }
    if (lower === 'categories') {
      if (pathLower !== '/categories') {
        navigate('/categories');
      }
      return;
    }
    if (lower === 'top charts') {
      navigate('/?tab=Top%20Charts');
      return;
    }

    const slug = categoryToSlug(nextTab);
    if (slug) {
      const targetPath = `/category/${slug}`;
      if (pathLower !== targetPath) {
        navigate(targetPath);
      }
    }
  }, [location.pathname, searchParams, navigate]);

  const handleClearSearch = useCallback(() => {
    setSearchTerm('');
    navigate('/', { replace: true });
  }, [navigate]);

  const isInitialFilterMount = useRef(true);
  useEffect(() => {
    if (isInitialFilterMount.current) {
      isInitialFilterMount.current = false;
      return;
    }
    setVisibleCount(ITEMS_PER_PAGE);
  }, [deferredSearchTerm, deferredActiveTab, deferredRatingFilter, deferredSortBy]);

  const sortedBaseApps = useMemo(() => {
    return [...mockApps].sort((a, b) => {
      const sa = typeof a.serial_number === 'number' && a.serial_number > 0 ? a.serial_number : 999999;
      const sb = typeof b.serial_number === 'number' && b.serial_number > 0 ? b.serial_number : 999999;
      return sa - sb;
    });
  }, [mockApps]);

  const filteredApps = useMemo(() => {
    const term = deferredSearchTerm.toLowerCase().trim();
    if (!term && deferredRatingFilter === 'all' && deferredSortBy === 'default') {
      return sortedBaseApps;
    }
    let baseApps = [...sortedBaseApps];

    if (deferredRatingFilter !== 'all') {
      const minRating = parseFloat(deferredRatingFilter);
      if (!isNaN(minRating)) {
        baseApps = baseApps.filter(app => {
          const r = typeof app.rating === 'number' ? app.rating : parseFloat(app.rating) || 0;
          return r >= minRating;
        });
      }
    }

    if (!term) {
      if (deferredSortBy === 'rating_desc') {
        baseApps.sort((a, b) => {
          const ra = typeof a.rating === 'number' ? a.rating : parseFloat(a.rating) || 0;
          const rb = typeof b.rating === 'number' ? b.rating : parseFloat(b.rating) || 0;
          return rb - ra;
        });
      } else if (deferredSortBy === 'rating_asc') {
        baseApps.sort((a, b) => {
          const ra = typeof a.rating === 'number' ? a.rating : parseFloat(a.rating) || 0;
          const rb = typeof b.rating === 'number' ? b.rating : parseFloat(b.rating) || 0;
          return ra - rb;
        });
      } else {
        baseApps.sort((a, b) => {
          const sa = typeof a.serial_number === 'number' && a.serial_number > 0 ? a.serial_number : 999999;
          const sb = typeof b.serial_number === 'number' && b.serial_number > 0 ? b.serial_number : 999999;
          return sa - sb;
        });
      }
      return baseApps;
    }

    const scored = baseApps
      .map(app => {
        let score = 0;
        const name = (app.name || "").toLowerCase();
        const cat = (app.category || "").toLowerCase();
        const keywords = app.seo_keywords?.toLowerCase() || "";

        if (name === term) score += 1000;
        if (name.startsWith(term)) score += 500;

        const nameWords = name.split(/\s+/);
        if (nameWords.some(w => w === term)) score += 300;
        if (nameWords.some(w => w.startsWith(term))) score += 200;

        if (keywords.includes(term)) {
          const keywordList = keywords.split(/,\s*/);
          if (keywordList.some(k => k === term)) score += 250;
          else score += 100;
        }

        if (name.includes(term)) score += 50;
        if (cat.includes(term)) score += 30;

        return { app, score };
      })
      .filter(item => item.score > 0);

    const resultingApps = scored
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        const sa = typeof a.app.serial_number === 'number' && a.app.serial_number > 0 ? a.app.serial_number : 999999;
        const sb = typeof b.app.serial_number === 'number' && b.app.serial_number > 0 ? b.app.serial_number : 999999;
        return sa - sb;
      })
      .map(item => item.app);

    if (deferredSortBy === 'rating_desc') {
      resultingApps.sort((a, b) => {
        const ra = typeof a.rating === 'number' ? a.rating : parseFloat(a.rating) || 0;
        const rb = typeof b.rating === 'number' ? b.rating : parseFloat(b.rating) || 0;
        return rb - ra;
      });
    } else if (deferredSortBy === 'rating_asc') {
      resultingApps.sort((a, b) => {
        const ra = typeof a.rating === 'number' ? a.rating : parseFloat(a.rating) || 0;
        const rb = typeof b.rating === 'number' ? b.rating : parseFloat(b.rating) || 0;
        return ra - rb;
      });
    }

    return resultingApps;
  }, [sortedBaseApps, deferredSearchTerm, deferredRatingFilter, deferredSortBy]);

  const activeTabLower = deferredActiveTab.toLowerCase().trim();
  const isHomeTab = isRootAllAppsCategory(deferredActiveTab);

  const cleanPathLower = location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const isNewAppsRoute = cleanPathLower === '/new-apps';
  const isCategoriesIndexRoute = cleanPathLower === '/categories';
  const isSpecificCategoryView =
    !deferredSearchTerm &&
    !isHomeTab &&
    !isSpecialCategoryTab(deferredActiveTab);
  const isCategoriesView = !deferredSearchTerm && activeTabLower === 'categories';

  const tabFilteredApps = useMemo(() => {
    if (deferredSearchTerm) return filteredApps;
    if (isNewAppsRoute && isHomeTab) {
      const newOrHot = filteredApps.filter((app: any) => Boolean(app.is_new || app.is_hot));
      return newOrHot.length > 0 ? newOrHot : filteredApps.slice(0, HOMEPAGE_APP_LIMIT);
    }
    if (isHomeTab) {
      return filteredApps.slice(0, HOMEPAGE_APP_LIMIT);
    }
    if (activeTabLower === 'top charts' || activeTabLower === 'categories') return filteredApps;
    return filteredApps.filter(app => appMatchesCategory(app, deferredActiveTab));
  }, [filteredApps, deferredSearchTerm, isHomeTab, activeTabLower, isNewAppsRoute, deferredActiveTab]);

  const publicCategories = useMemo(
    () => getAllPublicCategories(mockSettings, sortedBaseApps),
    [mockSettings, sortedBaseApps]
  );

  const hasMore = visibleCount < tabFilteredApps.length;

  useEffect(() => {
    if (!sentinelRef.current || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          setVisibleCount((prev) => {
            const nextCount = Math.min(prev + ITEMS_PER_PAGE, tabFilteredApps.length);
            const nextPage = Math.ceil(nextCount / ITEMS_PER_PAGE);
            try {
              if (typeof window !== 'undefined' && window.scrollY > 50) {
                const url = new URL(window.location.href);
                url.searchParams.set('page', String(nextPage));
                window.history.replaceState(null, '', url.toString());
              }
            } catch (_) {}
            return nextCount;
          });
        }
      },
      { rootMargin: '0px 0px 300px 0px', threshold: 0 }
    );

    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [hasMore, tabFilteredApps.length]);

  const bannerItems = mockSettings.banners || [];
  const origin = typeof window !== 'undefined' ? normalizeNonWwwDomain(window.location.origin) : '';

  const categorySlug = isSpecificCategoryView ? categoryToSlug(activeTab) : '';
  const categoryMeta = useMemo(
    () => (isSpecificCategoryView ? getCategoryMetadata(activeTab, mockSettings) : null),
    [isSpecificCategoryView, activeTab, mockSettings]
  );
  const categoryHeading = categoryMeta?.heading?.trim() || activeTab;
  const categoryExplanationHtml = useMemo(
    () => (categoryMeta?.description ? safeHtml(formatCategoryExplanationHtml(categoryMeta.description)) : ''),
    [categoryMeta?.description]
  );

  const resolvedTitle = isNewAppsRoute
    ? ((mockSettings as any).new_apps_meta_title?.trim() || 'New Apps')
    : isCategoriesIndexRoute || isCategoriesView
    ? ((mockSettings as any).categories_meta_title?.trim() || 'Categories')
    : isSpecificCategoryView
    ? (categoryMeta?.meta_title?.trim() || activeTab)
    : (mockSettings.seo_title || mockSettings.site_title);

  const resolvedDescription = isNewAppsRoute
    ? ((mockSettings as any).new_apps_meta_description?.trim() || mockSettings.seo_description || mockSettings.meta_description || '')
    : isCategoriesIndexRoute || isCategoriesView
    ? ((mockSettings as any).categories_meta_description?.trim() || mockSettings.seo_description || mockSettings.meta_description || '')
    : isSpecificCategoryView
    ? (categoryMeta?.meta_description?.trim() || mockSettings.seo_description || mockSettings.meta_description || '')
    : (mockSettings.seo_description || mockSettings.meta_description || '');

  const resolvedCanonical = isNewAppsRoute
    ? `${origin}/new-apps`
    : isCategoriesIndexRoute || isCategoriesView
    ? `${origin}/categories`
    : isSpecificCategoryView && categorySlug
    ? `${origin}/category/${categorySlug}`
    : (origin || '/');

  const categoryPageSchema = useMemo(() => {
    if (!origin) return undefined;
    if (isSpecificCategoryView && categorySlug) {
      const catUrl = `${origin}/category/${categorySlug}`;
      return {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': `${catUrl}#webpage`,
        url: catUrl,
        name: resolvedTitle || activeTab,
        description: resolvedDescription || undefined,
        isPartOf: { '@id': `${origin}/#website` },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: tabFilteredApps.length,
          itemListElement: tabFilteredApps.slice(0, 50).map((app: any, idx: number) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: app.name,
            url: `${origin}/app/${encodeURIComponent(normalizeUrlSlugSegment(app.slug || app.id))}`
          }))
        }
      };
    }
    if (isCategoriesIndexRoute || isCategoriesView) {
      const hubUrl = `${origin}/categories`;
      return {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': `${hubUrl}#webpage`,
        url: hubUrl,
        name: resolvedTitle || 'Categories',
        description: resolvedDescription || undefined,
        isPartOf: { '@id': `${origin}/#website` },
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: publicCategories.length,
          itemListElement: publicCategories.map((cat, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: cat,
            url: `${origin}/category/${categoryToSlug(cat)}`
          }))
        }
      };
    }
    return undefined;
  }, [origin, isSpecificCategoryView, isCategoriesIndexRoute, isCategoriesView, categorySlug, resolvedTitle, resolvedDescription, activeTab, tabFilteredApps, publicCategories]);

  const categoryBreadcrumbSchema = useMemo(() => {
    if (!origin) return undefined;
    if (isSpecificCategoryView && categorySlug) {
      return {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Categories', item: `${origin}/categories` },
          { '@type': 'ListItem', position: 3, name: activeTab, item: `${origin}/category/${categorySlug}` }
        ]
      };
    }
    if (isCategoriesIndexRoute || isCategoriesView) {
      return {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Categories', item: `${origin}/categories` }
        ]
      };
    }
    return undefined;
  }, [origin, isSpecificCategoryView, isCategoriesIndexRoute, isCategoriesView, categorySlug, activeTab]);

  const paginationBasePath = isSpecificCategoryView && categorySlug
    ? `/category/${categorySlug}`
    : isNewAppsRoute
    ? '/new-apps'
    : '/';

  const hasOverflowBeyondHomeCap =
    isHomeTab && !isNewAppsRoute && !deferredSearchTerm && filteredApps.length > HOMEPAGE_APP_LIMIT;

  return (
    <div className="select-none min-h-screen">
      <Meta
        title={resolvedTitle}
        description={resolvedDescription}
        keywords={mockSettings.seo_keywords}
        canonical={resolvedCanonical}
        noindex={Boolean(deferredSearchTerm.trim())}
        schema={categoryPageSchema}
        breadcrumbSchema={categoryBreadcrumbSchema}
      />

      {!deferredSearchTerm && !isSpecificCategoryView && !isCategoriesView && !isNewAppsRoute && (
        <WebsiteTitleHero settings={mockSettings} />
      )}

      {!deferredSearchTerm && isNewAppsRoute && isHomeTab && (
        <header className="mb-3 sm:mb-4 pt-1">
          <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs text-zinc-600 dark:text-zinc-400 mb-2">
            <Link to="/" className="hover:text-zinc-900 dark:hover:text-zinc-100 no-underline transition-colors">
              Home
            </Link>
            <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" aria-hidden="true" />
            <span className="font-semibold text-zinc-800 dark:text-zinc-200" aria-current="page">
              New Apps
            </span>
          </nav>
          <div className="flex items-baseline justify-between gap-3 flex-wrap">
            <h1 className="text-lg xs:text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight m-0">
              New Apps
            </h1>
            <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400 tabular-nums">
              {tabFilteredApps.length} {tabFilteredApps.length === 1 ? 'App' : 'Apps'}
            </span>
          </div>
        </header>
      )}

      {isSpecificCategoryView && (
        <header className="mb-3 sm:mb-4 pt-1">
          <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 mb-2">
            <Link to="/" className="hover:text-blue-600 dark:hover:text-blue-400 no-underline transition-colors">
              Home
            </Link>
            <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" aria-hidden="true" />
            <Link to="/categories" className="hover:text-blue-600 dark:hover:text-blue-400 no-underline transition-colors">
              Categories
            </Link>
            <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" aria-hidden="true" />
            <span className="font-semibold text-zinc-800 dark:text-zinc-200 truncate" aria-current="page">
              {activeTab}
            </span>
          </nav>

          <div className="rounded-xl bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 px-4 sm:px-5 py-3.5 sm:py-4">
            <div className="flex items-baseline justify-between gap-3 flex-wrap">
              <h1 className="text-lg xs:text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight m-0">
                {categoryHeading}
              </h1>
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
                {tabFilteredApps.length} {tabFilteredApps.length === 1 ? 'App' : 'Apps'}
              </span>
            </div>
            {categoryExplanationHtml && (
              <div
                className="mt-2.5 pt-2.5 border-t border-zinc-100 dark:border-zinc-800/80 rich-html-boundary max-w-none text-[13.5px] sm:text-[14.5px] text-zinc-700 dark:text-zinc-300 leading-relaxed select-text"
                dangerouslySetInnerHTML={{ __html: categoryExplanationHtml }}
              />
            )}
          </div>
        </header>
      )}

      {isCategoriesView && (
        <header className="mb-3 sm:mb-4 pt-1">
          <nav aria-label="Breadcrumb" className="flex items-center flex-wrap gap-1.5 text-xs text-zinc-500 dark:text-zinc-400 mb-2">
            <Link to="/" className="hover:text-zinc-900 dark:hover:text-zinc-100 no-underline transition-colors">
              Home
            </Link>
            <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" aria-hidden="true" />
            <span className="font-semibold text-zinc-800 dark:text-zinc-200" aria-current="page">
              Categories
            </span>
          </nav>
          <div className="flex items-baseline justify-between gap-3 flex-wrap">
            <h1 className="text-lg xs:text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight m-0">
              Categories
            </h1>
            <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
              {publicCategories.length} {publicCategories.length === 1 ? 'Category' : 'Categories'}
            </span>
          </div>
        </header>
      )}

      {!deferredSearchTerm && isHomeTab && (
        <FeaturedBanner items={bannerItems} />
      )}

      {!deferredSearchTerm && isHomeTab && (
        <NewAdditions loading={false} apps={sortedBaseApps} />
      )}

      <div ref={tabBarRef} className="h-0 w-full" aria-hidden="true" />
      <PlayStoreTabs activeTab={activeTab} onTabChange={handleTabSelect} hideOnSearch={!!deferredSearchTerm} />

      {(tabFilteredApps.length > 0 || ratingFilter !== 'all' || sortBy !== 'default' || Boolean(deferredSearchTerm)) && (
        <HomeFilterBar
          ratingFilter={ratingFilter}
          setRatingFilter={setRatingFilter}
          sortBy={sortBy}
          setSortBy={setSortBy}
          searchTerm={deferredSearchTerm}
          activeTab={deferredActiveTab}
        />
      )}

      <HomeSearchResults
        searchTerm={deferredSearchTerm}
        filteredApps={filteredApps}
        visibleCount={visibleCount}
        onClearSearch={handleClearSearch}
      />

      {deferredActiveTab.toLowerCase() === 'top charts' && !deferredSearchTerm && (
        <div className="space-y-1 px-0 sm:px-1">
          {filteredApps.slice(0, visibleCount).map((app, index) => (
            <TopChartItem key={app.id || app.slug || index} rank={index + 1} app={app} />
          ))}
          {mockApps.length === 0 && (
            <div className="py-12 px-6 text-center bg-zinc-50/70 dark:bg-zinc-900/50 rounded-xl mt-4 border border-zinc-200 dark:border-zinc-800">
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">No applications available yet</h2>
            </div>
          )}
        </div>
      )}

      {!deferredSearchTerm && isHomeTab && (
        <div className="px-0 sm:px-1">
          {tabFilteredApps.length > 0 && (
            <h2 className="sr-only">{isNewAppsRoute ? 'Latest Applications' : 'Applications'}</h2>
          )}
          <div className="space-y-1.5">
            {tabFilteredApps.slice(0, visibleCount).map((app, index) => (
              <AppListItem key={app.id || app.slug || index} app={app} index={index + 1} />
            ))}
            {tabFilteredApps.length === 0 && (
              <div className="py-12 px-6 text-center bg-zinc-50/70 dark:bg-zinc-900/50 rounded-xl mt-3 border border-zinc-200 dark:border-zinc-800">
                <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  {ratingFilter !== 'all' ? 'No matching applications' : 'No applications available yet'}
                </h2>
                {ratingFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => {
                      setRatingFilter('all');
                      setSortBy('default');
                    }}
                    className="mt-3 min-h-[40px] px-4 py-2 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {isCategoriesView && (
        <HomeCategoryGrid
          categories={mockSettings.categories || []}
          apps={sortedBaseApps}
          settings={mockSettings}
          setActiveTab={handleTabSelect}
        />
      )}

      {isSpecificCategoryView && (
        <div className="space-y-1.5 px-0 sm:px-1">
          {tabFilteredApps.length > 0 ? (
            tabFilteredApps.slice(0, visibleCount).map((app, index) => (
              <AppListItem key={app.id || app.slug || index} app={app} index={index + 1} />
            ))
          ) : (
            <div className="text-center py-12 px-4 rounded-xl bg-zinc-50/70 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800">
              <p className="text-sm sm:text-base font-semibold text-zinc-800 dark:text-zinc-200 mb-3">
                No apps found in {deferredActiveTab}
              </p>
              <button
                type="button"
                onClick={() => handleTabSelect('All Apps')}
                className="min-h-[40px] px-4 py-2 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold hover:bg-zinc-800 dark:hover:bg-zinc-200 transition-colors cursor-pointer"
              >
                Browse All Apps
              </button>
            </div>
          )}
        </div>
      )}

      {hasMore && (
        <div ref={sentinelRef} className="py-8 flex flex-col items-center justify-center min-h-[72px]">
          {(() => {
            const totalPages = Math.max(1, Math.ceil(tabFilteredApps.length / ITEMS_PER_PAGE));
            const currentPage = Math.min(totalPages, Math.max(1, Math.ceil(visibleCount / ITEMS_PER_PAGE)));
            return (
              <nav aria-label="Catalog pagination" className="flex items-center justify-center gap-2">
                {currentPage > 1 && (
                  <a
                    href={currentPage === 2 ? paginationBasePath : `${paginationBasePath}?page=${currentPage - 1}`}
                    onClick={(e) => {
                      e.preventDefault();
                      const nextPage = Math.max(1, currentPage - 1);
                      setVisibleCount(Math.max(ITEMS_PER_PAGE, nextPage * ITEMS_PER_PAGE));
                      try {
                        const nextUrl = nextPage <= 1 ? paginationBasePath : `${paginationBasePath}?page=${nextPage}`;
                        window.history.replaceState(null, '', nextUrl);
                      } catch {}
                    }}
                    className="px-3.5 py-1.5 rounded-xl border border-black/10 dark:border-white/10 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition no-underline"
                  >
                    Previous
                  </a>
                )}
                <span className="text-xs text-zinc-500 font-medium px-2">
                  Page {currentPage} of {totalPages}
                </span>
                {currentPage < totalPages && (
                  <a
                    href={`${paginationBasePath}?page=${currentPage + 1}`}
                    onClick={(e) => {
                      e.preventDefault();
                      const nextPage = Math.min(totalPages, currentPage + 1);
                      setVisibleCount(Math.min(tabFilteredApps.length, nextPage * ITEMS_PER_PAGE));
                      try {
                        window.history.replaceState(null, '', `${paginationBasePath}?page=${nextPage}`);
                      } catch {}
                    }}
                    className="px-3.5 py-1.5 rounded-xl border border-black/10 dark:border-white/10 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition no-underline"
                  >
                    Next
                  </a>
                )}
              </nav>
            );
          })()}
        </div>
      )}

      {!hasMore && tabFilteredApps.length > 0 && !deferredSearchTerm && activeTabLower !== 'categories' && (
        <div className="pt-4 pb-2 flex flex-col items-center justify-center text-center">
          <div className="flex items-center gap-3 w-full max-w-xs justify-center mb-1">
            <div className="h-px flex-1 bg-slate-200 dark:bg-zinc-800" />
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              {hasOverflowBeyondHomeCap ? `Top ${HOMEPAGE_APP_LIMIT} Shown` : "You're all caught up"}
            </span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-zinc-800" />
          </div>
          <p className="text-xs text-slate-500 dark:text-zinc-400">
            {hasOverflowBeyondHomeCap
              ? `Showing top ${tabFilteredApps.length} of ${filteredApps.length} applications. Explore remaining apps by category below.`
              : `Showing ${tabFilteredApps.length} ${tabFilteredApps.length === 1 ? 'application' : 'applications'}`}
          </p>
        </div>
      )}

      {!deferredSearchTerm && activeTabLower !== 'categories' && tabFilteredApps.length > visibleCount && (
        <nav aria-label="Complete Application Directory" data-nosnippet className="mt-8 pt-6 border-t border-zinc-200/80 dark:border-zinc-800/80 [contain:layout_style]">
          <h2 className="text-xs sm:text-sm font-bold text-zinc-700 dark:text-zinc-300 mb-3 uppercase tracking-wider">
            More Applications in Catalog ({tabFilteredApps.length - visibleCount})
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {tabFilteredApps.slice(visibleCount).map((app: any) => (
              <Link
                key={app.id || app.slug}
                to={`/app/${encodeURIComponent(normalizeUrlSlugSegment(app.slug || app.id))}`}
                state={{ fromCatalog: true }}
                className="min-h-[38px] flex items-center px-3 py-1.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 hover:bg-blue-50 dark:hover:bg-blue-950/30 border border-zinc-200/60 dark:border-zinc-800/60 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:text-blue-600 dark:hover:text-blue-400 truncate no-underline transition-colors"
              >
                <span className="truncate">{app.name}</span>
              </Link>
            ))}
          </div>
        </nav>
      )}

      {!deferredSearchTerm && isHomeTab && !isNewAppsRoute && publicCategories.length > 0 && (
        <section
          aria-labelledby="home-categories-heading"
          className="mt-7 sm:mt-10 pt-6 sm:pt-8 border-t border-zinc-200/80 dark:border-zinc-800/80"
        >
          <div className="flex items-baseline justify-between gap-3 mb-3.5 sm:mb-4">
            <h2
              id="home-categories-heading"
              className="text-base xs:text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight truncate m-0"
            >
              Browse by Category
            </h2>
            <Link
              to="/categories"
              className="inline-flex items-center gap-0.5 text-xs sm:text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 no-underline shrink-0 transition-colors"
            >
              <span>All Categories</span>
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
          <HomeCategoryGrid
            categories={mockSettings.categories || []}
            apps={sortedBaseApps}
            settings={mockSettings}
            setActiveTab={handleTabSelect}
          />
        </section>
      )}

      <HomeFaqSection faqs={mockSettings.website_faqs} searchTerm={deferredSearchTerm} />
    </div>
  );
}

