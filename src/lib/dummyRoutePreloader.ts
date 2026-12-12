/**
 * Dummy route preloader fallback module for Admin-only split-repo builds
 * where public pages and src/lib/routePreloader.ts are stripped.
 */

export function resolveLazyRouteComponent(_rawPath: string): null {
  return null;
}

export function isLazyPublicRoute(_rawPath: string): boolean {
  return false;
}

export function preloadRoute(_rawPath: string): Promise<void> {
  return Promise.resolve();
}

export function startIdleRoutePreloader(): void {}

export function setupInteractionPreloader(): () => void {
  return () => {};
}
