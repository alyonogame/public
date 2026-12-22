import { useParams, useLocation, Link } from 'react-router-dom';
import { useState, useEffect, useRef, useMemo } from 'react';
import ClearanceButton from '../components/ClearanceButton';
import { NAV_BREADCRUMB_TTL_MS } from '../lib/gateConfig';
import { collectEnv, inspectClientMobileGate } from '../lib/deviceProbe';
import { normalizeUrlSlugSegment } from '../lib/urlNormalizer';

interface GatewayAppSummary {
  id: string;
  slug: string;
  name: string;
  icon_url?: string;
  version?: string;
  is_coming_soon?: boolean;
  safety_status?: string;
}

interface GatewayLocationState {
  nav?: number;
  gwApp?: GatewayAppSummary;
}

const VALID_GATEWAY_SLUG_RE = /^[a-z0-9][a-z0-9\-_]{0,63}$/i;
const DISALLOWED_SLUG_EXT_RE = /\.(php|env|git|sql|asp|jsp|xml|json)$/i;
const MINIMAL_APP_FETCH_TIMEOUT_MS = 8_000;

function isValidGatewaySlug(slug: string): boolean {
  return Boolean(slug) && VALID_GATEWAY_SLUG_RE.test(slug) && !DISALLOWED_SLUG_EXT_RE.test(slug);
}

function optimizeGatewayIconUrl(url?: string): string {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (
    trimmed.includes('res.cloudinary.com') &&
    trimmed.includes('/image/upload/') &&
    !trimmed.includes('/image/upload/f_auto')
  ) {
    return trimmed.replace('/image/upload/', '/image/upload/f_auto,q_auto,w_256/');
  }
  return trimmed;
}

function matchMinimalAppRecord(cleanSlug: string, item: any): GatewayAppSummary | null {
  if (!item || typeof item !== 'object') return null;
  const s = String(item.slug || '').toLowerCase().trim();
  const id = String(item.id || '').toLowerCase().trim();
  if (s === cleanSlug || id === cleanSlug) {
    return {
      id: String(item.id || cleanSlug),
      slug: String(item.slug || cleanSlug),
      name: String(item.name || ''),
      icon_url: item.icon_url || '',
      version: item.version || '',
      is_coming_soon: Boolean(item.is_coming_soon),
      safety_status: item.safety_status || '',
    };
  }
  return null;
}

function useGatewayDocumentMeta(title: string): void {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title = title;
    const ensureMeta = (name: string, content: string) => {
      let el = document.head.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.name = name;
        document.head.appendChild(el);
      }
      el.content = content;
    };
    ensureMeta('robots', 'noindex, nofollow, noarchive, nosnippet, noimageindex, notranslate');
    ensureMeta('googlebot', 'noindex, nofollow, noarchive, nosnippet, noimageindex, notranslate');
    ensureMeta('referrer', 'no-referrer');
  }, [title]);
}

function ArrowLeftIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="m12 19-7-7 7-7" />
      <path d="M19 12H5" />
    </svg>
  );
}

function DisguisedNotFoundView() {
  useGatewayDocumentMeta('404 — Page Not Found');
  return (
    <div className="min-h-[100dvh] w-full flex flex-col items-center justify-center px-6 py-16 text-center bg-white dark:bg-[#090d16]">
      <div className="max-w-xs w-full flex flex-col items-center">
        <div className="w-14 h-14 bg-zinc-100 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 rounded-2xl flex items-center justify-center mb-5 text-lg font-bold tracking-tight">
          404
        </div>
        <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100 mb-2">
          404 — Page Not Found
        </h1>
        <p className="text-zinc-500 dark:text-zinc-400 text-sm leading-relaxed mb-7">
          The page you are looking for does not exist or is unavailable.
        </p>
        <Link
          to="/"
          className="inline-flex items-center justify-center min-h-[44px] px-7 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-sm transition-colors"
        >
          Home
        </Link>
      </div>
    </div>
  );
}

export default function GatewayPage() {
  const { slug: routeSlug, '*': splat } = useParams();
  const location = useLocation();
  const locState = (location.state as GatewayLocationState | null) || null;

  let decodedSplat = '';
  if (splat) {
    try {
      decodedSplat = decodeURIComponent(splat);
    } catch {
      decodedSplat = splat;
    }
  }
  const splatStripped = decodedSplat
    .replace(/^\/moreinfo\//, '/')
    .replace(/^\/|\/$/g, '');
  const slug = routeSlug || splatStripped;
  const cleanSlugKey = slug?.toLowerCase().trim() || '';

  const [fetchedApp, setFetchedApp] = useState<GatewayAppSummary | null>(null);
  const [confirmedNotFoundSlug, setConfirmedNotFoundSlug] = useState<string>('');
  const [iconError, setIconError] = useState<boolean>(false);
  const [isBotBlocked, setIsBotBlocked] = useState<boolean>(() =>
    typeof window !== 'undefined' ? inspectClientMobileGate().failed : false
  );
  const [navState, setNavState] = useState<{ checked: boolean; nv: 0 | 1 }>(() => {
    if (!cleanSlugKey || typeof window === 'undefined') {
      return { checked: Boolean(!cleanSlugKey), nv: 0 };
    }
    const now = Date.now();
    const stateNav = locState?.nav;
    if (typeof stateNav === 'number' && now - stateNav >= 0 && now - stateNav <= NAV_BREADCRUMB_TTL_MS) {
      return { checked: true, nv: 1 };
    }
    if (
      window.__rdNav &&
      window.__rdNav.slug === cleanSlugKey &&
      typeof window.__rdNav.ts === 'number' &&
      now - window.__rdNav.ts >= 0 &&
      now - window.__rdNav.ts <= NAV_BREADCRUMB_TTL_MS
    ) {
      return { checked: true, nv: 1 };
    }
    try {
      const storedTs = Number(sessionStorage.getItem(`rd_nav_${cleanSlugKey}`) || '0');
      if (storedTs > 0 && now - storedTs >= 0 && now - storedTs <= NAV_BREADCRUMB_TTL_MS) {
        return { checked: true, nv: 1 };
      }
    } catch {
      // Storage blocked in private/in-app browser
    }
    return { checked: true, nv: 0 };
  });

  const syncAttemptedRef = useRef<Record<string, boolean>>({});
  const activeSlugRef = useRef<string>(cleanSlugKey);
  activeSlugRef.current = cleanSlugKey;

  useEffect(() => {
    window.scrollTo(0, 0);
    setIconError(false);
    setConfirmedNotFoundSlug('');
    setFetchedApp((prev) => {
      if (!prev || !cleanSlugKey) return null;
      return matchMinimalAppRecord(cleanSlugKey, prev);
    });
  }, [slug, cleanSlugKey]);

  // Step 5.2: Re-evaluate 3-source navProof when route slug changes
  useEffect(() => {
    if (!cleanSlugKey) {
      setNavState({ checked: true, nv: 0 });
      return;
    }

    const now = Date.now();
    let hasValidNavProof = false;

    const stateNav = locState?.nav;
    if (
      typeof stateNav === 'number' &&
      now - stateNav >= 0 &&
      now - stateNav <= NAV_BREADCRUMB_TTL_MS
    ) {
      hasValidNavProof = true;
    }

    if (!hasValidNavProof && typeof window !== 'undefined' && window.__rdNav) {
      const mem = window.__rdNav;
      if (
        mem.slug === cleanSlugKey &&
        typeof mem.ts === 'number' &&
        now - mem.ts >= 0 &&
        now - mem.ts <= NAV_BREADCRUMB_TTL_MS
      ) {
        hasValidNavProof = true;
      }
    }

    if (!hasValidNavProof) {
      try {
        const storedTs = Number(sessionStorage.getItem(`rd_nav_${cleanSlugKey}`) || '0');
        if (storedTs > 0 && now - storedTs >= 0 && now - storedTs <= NAV_BREADCRUMB_TTL_MS) {
          hasValidNavProof = true;
        }
      } catch {
        // Storage blocked in private/in-app browser
      }
    }

    setNavState({ checked: true, nv: hasValidNavProof ? 1 : 0 });
  }, [cleanSlugKey, locState?.nav]);

  // Step 5.3: Run client mobile gate & frozen probes once on mount + re-check on viewport resize ("Desktop site" toggle)
  useEffect(() => {
    let active = true;
    if (inspectClientMobileGate().failed) {
      setIsBotBlocked(true);
      return;
    }
    collectEnv()
      .then((env) => {
        if (active && env.gate.failed) {
          setIsBotBlocked(true);
        }
      })
      .catch(() => {});

    const onResize = () => {
      if (inspectClientMobileGate().failed) {
        setIsBotBlocked(true);
      }
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      active = false;
      window.removeEventListener('resize', onResize);
    };
  }, []);

  // Zero-bloat single-app resolution: in-memory router state -> fetched minimal -> SSR initial data
  const resolvedLocalApp = useMemo<GatewayAppSummary | null>(() => {
    if (!cleanSlugKey) return null;

    if (locState?.gwApp) {
      const matchedState = matchMinimalAppRecord(cleanSlugKey, locState.gwApp);
      if (matchedState) return matchedState;
    }

    if (fetchedApp) {
      const matchedFetched = matchMinimalAppRecord(cleanSlugKey, fetchedApp);
      if (matchedFetched) return matchedFetched;
    }

    if (typeof window !== 'undefined' && Array.isArray((window as any).__INITIAL_DATA__?.apps)) {
      const initApps = (window as any).__INITIAL_DATA__.apps as any[];
      for (const item of initApps) {
        const matched = matchMinimalAppRecord(cleanSlugKey, item);
        if (matched) return matched;
      }
    }

    return null;
  }, [cleanSlugKey, locState?.gwApp, fetchedApp]);

  // Non-blocking optimistic summary for valid slugs on cold loads so Turnstile + session-init start immediately at T=0ms
  const app = useMemo<GatewayAppSummary | null>(() => {
    if (confirmedNotFoundSlug && confirmedNotFoundSlug === cleanSlugKey) return null;
    if (resolvedLocalApp) return resolvedLocalApp;
    if (isValidGatewaySlug(cleanSlugKey)) {
      return {
        id: cleanSlugKey,
        slug: cleanSlugKey,
        name: cleanSlugKey.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        version: '',
        safety_status: 'Verified',
      };
    }
    return null;
  }, [resolvedLocalApp, cleanSlugKey, confirmedNotFoundSlug]);

  // Fetch ONLY the minimal ~250B single-app summary in parallel if NOT already available locally (cold direct URL visit)
  useEffect(() => {
    if (!cleanSlugKey || !isValidGatewaySlug(cleanSlugKey) || !navState.checked || isBotBlocked) return;
    if (resolvedLocalApp && resolvedLocalApp.name) return;

    if (!syncAttemptedRef.current[cleanSlugKey]) {
      syncAttemptedRef.current[cleanSlugKey] = true;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), MINIMAL_APP_FETCH_TIMEOUT_MS);

      fetch(`/api/v1/public/app/${encodeURIComponent(cleanSlugKey)}?minimal=1`, {
        signal: controller.signal,
      })
        .then(async (res) => {
          if (res.status === 404) {
            if (activeSlugRef.current === cleanSlugKey) {
              setConfirmedNotFoundSlug(cleanSlugKey);
            }
            return null;
          }
          if (!res.ok) return null;
          return res.json().catch(() => null);
        })
        .then((data) => {
          if (data?.status === 'OK' && data?.app && activeSlugRef.current === cleanSlugKey) {
            setFetchedApp({
              id: String(data.app.id || cleanSlugKey),
              slug: String(data.app.slug || cleanSlugKey),
              name: String(data.app.name || ''),
              icon_url: data.app.icon_url || '',
              version: data.app.version || '',
              is_coming_soon: Boolean(data.app.is_coming_soon),
              safety_status: data.app.safety_status || '',
            });
          }
        })
        .catch(() => {
          // Transient mobile network error: keep slug-based verification active instead of false 404
        })
        .finally(() => {
          clearTimeout(timeoutId);
        });
    }
  }, [cleanSlugKey, navState.checked, isBotBlocked, resolvedLocalApp]);

  useGatewayDocumentMeta(
    isBotBlocked || !app ? '404 — Page Not Found' : `Verification Portal — ${app.name}`
  );

  // Disguised 404 UI (§5.3 & §5.9): clean neutral 404 screen with "Home" link to "/"
  if (isBotBlocked) {
    return <DisguisedNotFoundView />;
  }

  if (!navState.checked) {
    return null;
  }

  if (!app) {
    return <DisguisedNotFoundView />;
  }

  const isActuallyComingSoon = Boolean(app.is_coming_soon);
  const appMonogram = String(app.name || 'A').trim().charAt(0).toUpperCase() || 'A';
  const optimizedIconUrl = optimizeGatewayIconUrl(app.icon_url);

  return (
    <div className="min-h-[100dvh] w-full bg-white dark:bg-[#090d16] text-zinc-900 dark:text-slate-100 flex flex-col justify-between px-5 py-5 sm:py-8 select-none">
      {/* Minimal Borderless Back Action */}
      <div className="w-full max-w-sm mx-auto flex items-center">
        <Link
          to={`/app/${encodeURIComponent(normalizeUrlSlugSegment(app.slug || app.id))}`}
          className="inline-flex items-center gap-1.5 min-h-[44px] -ml-2 px-2 text-sm font-medium text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white transition-colors"
        >
          <ArrowLeftIcon className="w-4 h-4 shrink-0" />
          <span>Back</span>
        </Link>
      </div>

      {/* Centered Borderless Minimal Verification Flow */}
      <div className="w-full max-w-[360px] mx-auto my-auto py-8 flex flex-col items-center text-center gap-6">
        {/* App Icon (reuses 256w cached asset from AppDetails for 0 extra bytes) */}
        <div className="w-20 h-20 rounded-[22px] bg-zinc-100 dark:bg-zinc-900 overflow-hidden shrink-0 flex items-center justify-center">
          {optimizedIconUrl && !iconError ? (
            <img
              src={optimizedIconUrl}
              alt={app.name}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              width={80}
              height={80}
              onError={() => setIconError(true)}
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-full h-full bg-blue-600 text-white font-bold text-2xl flex items-center justify-center select-none">
              {appMonogram}
            </div>
          )}
        </div>

        {/* Clean Title & Minimal Version Line */}
        <div className="flex flex-col items-center gap-1 w-full min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white leading-snug max-w-full break-words">
            {app.name}
          </h1>
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums min-h-[1rem]">
            {app.version ? `Version ${app.version}` : ''}
          </p>
        </div>

        {/* Unchanged Verification & Dispatch Action */}
        <div className="w-full">
          {isActuallyComingSoon ? (
            <button
              type="button"
              disabled
              className="w-full min-h-[52px] py-3.5 px-6 rounded-xl flex items-center justify-center text-sm font-semibold cursor-not-allowed bg-amber-500/10 text-amber-600 dark:text-amber-400"
            >
              Coming Soon
            </button>
          ) : (
            <ClearanceButton
              appId={String(app.slug || app.id)}
              appSlug={app.slug}
              nv={navState.nv}
              status={app.safety_status as 'Verified' | 'Caution' | 'Unsafe'}
              onBotBlocked={() => setIsBotBlocked(true)}
            />
          )}
        </div>
      </div>

      {/* Optical Bottom Balance Spacer */}
      <div className="h-6" aria-hidden="true" />
    </div>
  );
}

