/**
 * Intelligent Route Preloader & Instant Navigation Engine
 * Shares lazyWithRetry component instances with AppPublic so once preloaded (either before initial
 * React mount on direct SSR landings or on hover/focus/touchstart), components render synchronously
 * on frame 1 with 0ms blank-page flash and zero Suspense spinner flicker.
 */

import { lazyWithRetry, PreloadableComponent } from './lazyWithRetry';

// Shared preloadable route components (used by both AppPublic.tsx and preloadRoute)
export const LazyGatewayPage = lazyWithRetry(() => import('../pages/GatewayPage'));
export const LazyNewsPage = lazyWithRetry(() => import('../pages/NewsPage'));
export const LazyNewsDetailPage = lazyWithRetry(() => import('../pages/NewsDetailPage'));
export const LazyVideosPage = lazyWithRetry(() => import('../pages/VideosPage'));
export const LazyVideoDetailPage = lazyWithRetry(() => import('../pages/VideoDetailPage'));
export const LazyDevelopers = lazyWithRetry(() => import('../pages/Developers'));
export const LazyAbout = lazyWithRetry(() => import('../pages/About'));
export const LazyContact = lazyWithRetry(() => import('../pages/Contact'));
export const LazyPrivacy = lazyWithRetry(() => import('../pages/Privacy'));
export const LazyTerms = lazyWithRetry(() => import('../pages/Terms'));
export const LazyResponsibility = lazyWithRetry(() => import('../pages/Responsibility'));
export const LazyNotice = lazyWithRetry(() => import('../pages/Notice'));
export const LazyEthics = lazyWithRetry(() => import('../pages/Ethics'));
export const LazyDisclaimer = lazyWithRetry(() => import('../pages/Disclaimer'));
export const LazyReportRemoval = lazyWithRetry(() => import('../pages/ReportRemoval'));
export const LazySafetyStatus = lazyWithRetry(() => import('../pages/SafetyStatus'));
export const LazyFaqPage = lazyWithRetry(() => import('../pages/FaqPage'));

function normalizePathname(rawPath: string): string {
  if (!rawPath) return '/';
  try {
    const base = typeof window !== 'undefined' ? window.location.origin : 'https://example.invalid';
    return new URL(rawPath, base).pathname.toLowerCase().replace(/\/+$/, '') || '/';
  } catch {
    return rawPath.split('?')[0].split('#')[0].toLowerCase().replace(/\/+$/, '') || '/';
  }
}

export function resolveLazyRouteComponent(rawPath: string): PreloadableComponent<any> | null {
  const pathname = normalizePathname(rawPath);
  if (pathname === '/news') return LazyNewsPage;
  if (pathname.startsWith('/news/')) return LazyNewsDetailPage;
  if (pathname === '/videos') return LazyVideosPage;
  if (pathname.startsWith('/videos/') || pathname.startsWith('/video/')) return LazyVideoDetailPage;
  if (pathname === '/developers' || pathname === '/developer' || pathname.startsWith('/developer/')) return LazyDevelopers;
  if (pathname === '/about') return LazyAbout;
  if (pathname === '/contact') return LazyContact;
  if (pathname === '/faq' || pathname === '/faqs') return LazyFaqPage;
  if (pathname === '/privacy') return LazyPrivacy;
  if (pathname === '/terms') return LazyTerms;
  if (pathname === '/disclaimer') return LazyDisclaimer;
  if (pathname === '/notice') return LazyNotice;
  if (pathname === '/ethics') return LazyEthics;
  if (pathname === '/responsibility') return LazyResponsibility;
  if (pathname === '/report-removal') return LazyReportRemoval;
  if (pathname === '/safety' || pathname === '/safety-status') return LazySafetyStatus;
  if (pathname.startsWith('/moreinfo/')) return LazyGatewayPage;
  return null;
}

export function isLazyPublicRoute(rawPath: string): boolean {
  return resolveLazyRouteComponent(rawPath) !== null;
}

const inFlightPreloads = new Map<string, Promise<void>>();

/**
 * Prefetches code-split secondary page chunks on demand (direct SSR landing or link interaction)
 * and populates the shared lazyWithRetry ResolvedComponent cache so React renders synchronously.
 */
export function preloadRoute(rawPath: string): Promise<void> {
  if (!rawPath || typeof window === 'undefined') return Promise.resolve();
  try {
    const pathname = normalizePathname(rawPath);
    const existing = inFlightPreloads.get(pathname);
    if (existing) return existing;

    const component = resolveLazyRouteComponent(pathname);
    if (!component) return Promise.resolve();

    const p = Promise.resolve(component.preload())
      .then(() => undefined)
      .catch(() => {
        inFlightPreloads.delete(pathname);
      });
    inFlightPreloads.set(pathname, p);
    return p;
  } catch (_) {}
  return Promise.resolve();
}

/**
 * Retained as a no-op export for callers; chunks load only on interaction or navigation to save mobile bandwidth.
 */
export function startIdleRoutePreloader(): void {}

const preloadedSet = new Set<string>();

/**
 * Listens for mouse/pen hover, keyboard focus, and mobile touchstart on anchor links
 * to warm secondary route chunks before click navigation completes (0ms transition, zero spinner).
 */
export function setupInteractionPreloader(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const handleInteraction = (e: Event) => {
    const isTouch = e.type === 'touchstart' || ('pointerType' in e && (e as PointerEvent).pointerType === 'touch');
    const target = (e.target as HTMLElement)?.closest('a');
    if (!target) return;

    const href = target.getAttribute('href');
    if (href && (href.startsWith('/') || href.startsWith(window.location.origin))) {
      preloadRoute(href);
      // Warm link thumbnail images only on non-touch hover/focus so mobile scrolling stays light
      if (!isTouch) {
        try {
          const img = target.querySelector('img');
          if (img && img.src && !preloadedSet.has(img.src)) {
            preloadedSet.add(img.src);
            const warmImg = new Image();
            warmImg.src = img.src;
          }
        } catch (_) {}
      }
    }
  };

  document.addEventListener('pointerover', handleInteraction, { passive: true });
  document.addEventListener('focusin', handleInteraction, { passive: true });
  document.addEventListener('touchstart', handleInteraction, { passive: true });

  return () => {
    document.removeEventListener('pointerover', handleInteraction);
    document.removeEventListener('focusin', handleInteraction);
    document.removeEventListener('touchstart', handleInteraction);
  };
}

