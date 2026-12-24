/**
 * Front-end entry point of the Portal Directory application.
 * Isolates /moreinfo* cold boots into a minimal gateway shell so mobile visitors on slow
 * networks never download the full catalog, Firebase, reviews, or icon bundles just to verify.
 */

import { StrictMode, Suspense, lazy, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import './index.css';

// Clean query parameters like _v to guarantee 100% clean canonical SEO URLs
if (typeof window !== 'undefined' && window.location.search && window.location.search.includes('_v=')) {
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('_v');
    const newSearch = url.searchParams.toString();
    const cleanUrl = url.pathname + (newSearch ? '?' + newSearch : '') + url.hash;
    window.history.replaceState(null, '', cleanUrl);
  } catch (_) {}
}

// One-time cleanup of legacy local storage keys on version bump
const CACHE_VERSION = '5.0';
if (typeof window !== 'undefined') {
  try {
    if (window.localStorage && localStorage.getItem('platform_cache_version') !== CACHE_VERSION) {
      localStorage.removeItem('platform_apps');
      localStorage.removeItem('platform_settings');
      localStorage.removeItem('platform_news');
      localStorage.removeItem('platform_blogs');
      localStorage.removeItem('platform_videos');
      localStorage.removeItem('platform_public_data');
      localStorage.removeItem('platform_cache');
      localStorage.removeItem('cached_firestore_data');
      localStorage.removeItem('platform_firestore_cache');
      localStorage.removeItem('platform_public_data_cache');
      localStorage.setItem('platform_cache_version', CACHE_VERSION);
    }
  } catch (_) {}
}

// Global chunk loading error handler: only reload if an actual dynamic JavaScript module fails to load after a deployment
if (typeof window !== 'undefined') {
  const handleChunkError = (event: ErrorEvent | PromiseRejectionEvent) => {
    if ('target' in event && event.target && event.target !== window && (event.target as any).tagName) {
      return;
    }

    const error = 'reason' in event ? event.reason : event.error;
    const errorMsg = String(error?.message || error || (event as ErrorEvent).message || '');

    const isChunkError =
      error?.name === 'ChunkLoadError' ||
      /Failed to fetch dynamically imported module/i.test(errorMsg) ||
      /Loading chunk .* failed/i.test(errorMsg) ||
      /Importing a module script failed/i.test(errorMsg);

    if (isChunkError) {
      const reloadKey = 'global_chunk_err_reload';
      const hasReloaded = sessionStorage.getItem(reloadKey);
      if (!hasReloaded) {
        sessionStorage.setItem(reloadKey, 'true');
        console.warn('[Global] Dynamic module chunk fetch failed. Reloading page for updated deployment bundle...', errorMsg);
        window.location.reload();
      }
    }
  };

  window.addEventListener('error', handleChunkError);
  window.addEventListener('unhandledrejection', handleChunkError);

  const reloadOnceForMissingStylesheet = () => {
    try {
      const cssReloadKey = 'global_css_err_reload';
      if (!sessionStorage.getItem(cssReloadKey)) {
        sessionStorage.setItem(cssReloadKey, 'true');
        window.location.reload();
      }
    } catch (_) {}
  };

  window.addEventListener(
    'error',
    (event: Event) => {
      const target = event.target as HTMLLinkElement | null;
      if (
        target &&
        target.tagName === 'LINK' &&
        target.rel === 'stylesheet' &&
        (target.id === 'vite-inline-css' || (typeof target.href === 'string' && target.href.includes('/assets/')))
      ) {
        reloadOnceForMissingStylesheet();
      }
    },
    true
  );

  const verifyPrimaryStylesheetLoaded = () => {
    try {
      const cssLink = document.getElementById('vite-inline-css') as HTMLLinkElement | null;
      if (
        cssLink &&
        cssLink.rel === 'stylesheet' &&
        typeof cssLink.href === 'string' &&
        cssLink.href.includes('/assets/') &&
        !cssLink.sheet
      ) {
        reloadOnceForMissingStylesheet();
      }
    } catch (_) {}
  };

  if (document.readyState === 'complete') {
    verifyPrimaryStylesheetLoaded();
  } else {
    window.addEventListener('load', verifyPrimaryStylesheetLoaded, { once: true });
  }
}

const scheduleFullStylesheetHydration = () => {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const fullCssHref = (window as any).__FULL_CSS_HREF__;
  if (!fullCssHref || typeof fullCssHref !== 'string') return;
  if (document.getElementById('vite-full-css')) return;

  let loaded = false;
  const onFirstInteract = () => {
    loadFullCss();
  };
  const cleanupListeners = () => {
    document.removeEventListener('pointerdown', onFirstInteract, true);
    document.removeEventListener('keydown', onFirstInteract, true);
  };
  const loadFullCss = () => {
    if (loaded || document.getElementById('vite-full-css')) {
      cleanupListeners();
      return;
    }
    loaded = true;
    cleanupListeners();
    try {
      const link = document.createElement('link');
      link.id = 'vite-full-css';
      link.rel = 'stylesheet';
      link.href = fullCssHref;
      link.media = 'print';
      const activate = () => {
        link.media = 'all';
      };
      link.addEventListener('load', activate, { once: true });
      const inlineStyleEl = document.getElementById('vite-inline-css');
      if (inlineStyleEl && inlineStyleEl.parentNode) {
        inlineStyleEl.parentNode.insertBefore(link, inlineStyleEl.nextSibling);
      } else {
        document.head.appendChild(link);
      }
      if (link.sheet) {
        activate();
      }
    } catch (_) {}
  };

  document.addEventListener('pointerdown', onFirstInteract, { once: true, capture: true, passive: true });
  document.addEventListener('keydown', onFirstInteract, { once: true, capture: true, passive: true });

  if (typeof window.requestAnimationFrame === 'function') {
    window.requestAnimationFrame(() => loadFullCss());
  } else {
    window.setTimeout(loadFullCss, 0);
  }
};

function isGatewayBootPath(pathname: string): boolean {
  const clean = pathname.toLowerCase();
  return clean === '/moreinfo' || clean.startsWith('/moreinfo/');
}

const rootEl = document.getElementById('root');
if (rootEl) {
  const currentPath = typeof window !== 'undefined' ? window.location.pathname : '/';

  if (isGatewayBootPath(currentPath)) {
    // Ultra-lightweight isolated boot for /moreinfo*: zero AppPublic, Home, AppDetails, Firebase, or lucide-react chunks
    const LazyGatewayOnly = lazy(() => import('./pages/GatewayPage'));
    const ExitGatewayToRoute = () => {
      useEffect(() => {
        if (typeof window !== 'undefined') {
          window.location.replace(window.location.href);
        }
      }, []);
      return null;
    };

    createRoot(rootEl).render(
      <StrictMode>
        <BrowserRouter>
          <Suspense fallback={null}>
            <Routes>
              <Route path="/moreinfo/:slug" element={<LazyGatewayOnly />} />
              <Route path="/moreinfo/*" element={<LazyGatewayOnly />} />
              <Route path="/moreinfo" element={<LazyGatewayOnly />} />
              <Route path="*" element={<ExitGatewayToRoute />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </StrictMode>
    );
  } else {
    void (async () => {
      const [, { default: App }, { default: GlobalErrorBoundary }, preloaderMod] = await Promise.all([
        import('./i18n'),
        import('./App'),
        import('./components/GlobalErrorBoundary'),
        import('./lib/routePreloader'),
      ]);

      const mountFullApp = () => {
        createRoot(rootEl).render(
          <StrictMode>
            <GlobalErrorBoundary>
              <App />
            </GlobalErrorBoundary>
          </StrictMode>
        );
        scheduleFullStylesheetHydration();
      };

      if (preloaderMod.isLazyPublicRoute(currentPath)) {
        Promise.race([
          preloaderMod.preloadRoute(currentPath),
          new Promise<void>((resolve) => setTimeout(resolve, 2500)),
        ]).finally(mountFullApp);
      } else {
        mountFullApp();
      }
    })();
  }
}






