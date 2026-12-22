import { useState, useEffect, useRef, useCallback } from 'react';
import {
  TURNSTILE_ACTION,
  NONCE_REFRESH_MS,
  CLIENT_TAP_HOLD_MS,
  TURNSTILE_UI_TIMEOUT_MS,
  SESSION_RETRY_MAX,
} from '../lib/gateConfig';
import { collectEnv, inspectClientMobileGate, type FrozenEnvProbe } from '../lib/deviceProbe';

declare global {
  interface Window {
    turnstile?: {
      render: (container: string | HTMLElement, options: Record<string, unknown>) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

export interface UseTurnstileVerificationOptions {
  appId: string;
  adminTurnstileSiteKey?: string;
}

const TURNSTILE_ORIGIN = 'https://challenges.cloudflare.com';
const TURNSTILE_SCRIPT_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
const SESSION_INIT_TIMEOUT_MS = 10_000;
const SCRIPT_RETRY_BASE_MS = 1_500;
const MAX_SCRIPT_LOAD_ATTEMPTS = 3;

const turnstileLoadListeners = new Set<() => void>();
let scriptLoadAttempts = 0;
let scriptRetryNotBefore = 0;

/**
 * Classifies Cloudflare Turnstile error codes into permanent key/domain misconfigurations
 * versus transient mobile network/challenge timeouts.
 * Only permanent key/domain errors may rotate/blacklist a sitekey; transient errors MUST
 * retry cleanly on the same valid sitekey.
 */
export function isPermanentTurnstileKeyError(errorCode: unknown): boolean {
  const code = String(errorCode ?? '').trim();
  if (!code) return false;
  return (
    code === '110100' || // Invalid sitekey
    code === '110110' || // Sitekey not found
    code === '110200' || // Domain not authorized for sitekey
    code === '400020'    // Invalid/malformed sitekey parameter
  );
}

export function ensureTurnstilePreconnect(): void {
  if (typeof document === 'undefined') return;
  try {
    if (!document.head.querySelector(`link[rel="preconnect"][href="${TURNSTILE_ORIGIN}"]`)) {
      const preconnect = document.createElement('link');
      preconnect.rel = 'preconnect';
      preconnect.href = TURNSTILE_ORIGIN;
      preconnect.crossOrigin = 'anonymous';
      document.head.appendChild(preconnect);
    }
    if (!document.head.querySelector(`link[rel="dns-prefetch"][href="${TURNSTILE_ORIGIN}"]`)) {
      const dnsPrefetch = document.createElement('link');
      dnsPrefetch.rel = 'dns-prefetch';
      dnsPrefetch.href = TURNSTILE_ORIGIN;
      document.head.appendChild(dnsPrefetch);
    }
  } catch {
    // Ignore preconnect injection errors
  }
}

function notifyTurnstileLoaded(): void {
  scriptLoadAttempts = 0;
  scriptRetryNotBefore = 0;
  const listeners = Array.from(turnstileLoadListeners);
  turnstileLoadListeners.clear();
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // Ignore individual listener errors
    }
  }
}

export function ensureTurnstileScriptLoaded(forceReload = false, onLoad?: () => void): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  ensureTurnstilePreconnect();
  if (window.turnstile) {
    if (onLoad) onLoad();
    return;
  }
  if (onLoad) {
    turnstileLoadListeners.add(onLoad);
  }
  if (forceReload) {
    scriptLoadAttempts = 0;
    scriptRetryNotBefore = 0;
  }

  const existing = document.querySelector(
    'script[src*="challenges.cloudflare.com/turnstile/v0/api.js"]'
  ) as HTMLScriptElement | null;
  if (existing) {
    if (!forceReload) {
      if (!(existing as any).__rdLoadBound) {
        (existing as any).__rdLoadBound = true;
        existing.addEventListener('load', () => notifyTurnstileLoaded(), { once: true });
        existing.addEventListener(
          'error',
          () => {
            scriptLoadAttempts += 1;
            scriptRetryNotBefore = Date.now() + SCRIPT_RETRY_BASE_MS * scriptLoadAttempts;
            try {
              existing.remove();
            } catch {
              // Ignore removal error
            }
          },
          { once: true }
        );
      }
      return;
    }
    try {
      existing.remove();
    } catch {
      // Ignore removal error
    }
  }

  // Prevent 50ms script injection storms on flaky cellular connections
  if (!forceReload) {
    if (scriptLoadAttempts >= MAX_SCRIPT_LOAD_ATTEMPTS) return;
    if (Date.now() < scriptRetryNotBefore) return;
  }

  try {
    const s = document.createElement('script');
    (s as any).__rdLoadBound = true;
    s.src = TURNSTILE_SCRIPT_SRC;
    s.async = true;
    s.defer = true;
    s.onload = () => {
      notifyTurnstileLoaded();
    };
    s.onerror = () => {
      scriptLoadAttempts += 1;
      scriptRetryNotBefore = Date.now() + SCRIPT_RETRY_BASE_MS * scriptLoadAttempts;
      try {
        s.remove();
      } catch {
        // Ignore removal error
      }
    };
    document.head.appendChild(s);
  } catch {
    // Ignore DOM injection errors
  }
}

export function preloadTurnstileScript(): void {
  ensureTurnstileScriptLoaded(false);
}

function sanitizeTurnstileKey(raw: unknown): string {
  if (!raw || typeof raw !== 'string') return '';
  const cleaned = raw
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, '')
    .trim()
    .replace(/^[A-Za-z0-9_]+\s*=\s*/, '')
    .replace(/^["'`]+|["'`]+$/g, '')
    .trim();
  const match0x = cleaned.match(/0x[1-9A-Za-z][A-Za-z0-9_-]{15,45}/);
  if (match0x) return match0x[0];
  const matchTest = cleaned.match(/[123]x00000000000000000000[A-Za-z0-9_-]+/);
  if (matchTest) return matchTest[0];
  return cleaned;
}

function isTestTurnstileSiteKey(k: string): boolean {
  return (
    k.startsWith('1x00000000000000000000') ||
    k.startsWith('2x00000000000000000000') ||
    k.startsWith('3x00000000000000000000')
  );
}

function isNonProdHost(): boolean {
  if (typeof window === 'undefined') return false;
  const h = window.location.hostname.toLowerCase();
  return (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '[::1]' ||
    h.endsWith('.run.app')
  );
}

/**
 * Strictly validates that a key is a 24-character Cloudflare Turnstile Site Key (`0x4...`).
 * Rejects 35-character Secret Keys, 40-character API Tokens, and placeholders so Cloudflare's
 * iframe never renders an "Invalid sitekey" error box due to swapped keys.
 */
function isRealTurnstileKey(raw: unknown): boolean {
  const k = sanitizeTurnstileKey(raw);
  if (!k || isTestTurnstileSiteKey(k)) return false;
  if (
    k.includes('<') ||
    k.includes('>') ||
    k.includes('REPLACE_') ||
    k.includes('YOUR_') ||
    k === 'PLACEHOLDER' ||
    k === 'undefined' ||
    k === 'null'
  ) {
    return false;
  }
  return /^0x4[A-Za-z0-9_-]{16,25}$/.test(k);
}

export function useTurnstileVerification({
  appId,
}: UseTurnstileVerificationOptions) {
  const [isReady, setIsReady] = useState(false);
  const [isBotBlocked, setIsBotBlocked] = useState(false);
  const [uiTimeoutExceeded, setUiTimeoutExceeded] = useState(false);

  const widgetRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<string | null>(null);
  const cfTokenRef = useRef<string | null>(null);
  const nonceRef = useRef<string | null>(null);
  const envRef = useRef<FrozenEnvProbe | null>(null);
  const initResponseTimeRef = useRef<number>(0);
  const retryCountRef = useRef<number>(0);
  const transientWidgetRetryRef = useRef<number>(0);
  const keyIndexRef = useRef<number>(0);
  const wasHiddenRef = useRef<boolean>(false);
  const solvedWithRealKeyRef = useRef<boolean>(false);

  const serverSiteKeyRef = useRef<string>('');
  const serverSiteKeysRef = useRef<string[]>([]);
  const activeSiteKeyRef = useRef<string>('');
  const failedSiteKeysRef = useRef<Set<string>>(new Set());

  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const uiTimeoutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scriptWaitTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const callbackDeferTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const initAbortRef = useRef<AbortController | null>(null);
  const unmountedRef = useRef<boolean>(false);

  const clearTimers = useCallback(() => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
    if (uiTimeoutTimerRef.current) {
      clearTimeout(uiTimeoutTimerRef.current);
      uiTimeoutTimerRef.current = null;
    }
    if (scriptWaitTimerRef.current) {
      clearTimeout(scriptWaitTimerRef.current);
      scriptWaitTimerRef.current = null;
    }
    if (callbackDeferTimerRef.current) {
      clearTimeout(callbackDeferTimerRef.current);
      callbackDeferTimerRef.current = null;
    }
    if (retryTimerRef.current) {
      clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    if (initAbortRef.current) {
      try {
        initAbortRef.current.abort();
      } catch {
        // Ignore abort errors
      }
      initAbortRef.current = null;
    }
  }, []);

  const removeWidget = useCallback(() => {
    if (widgetIdRef.current && window.turnstile) {
      try {
        window.turnstile.remove(widgetIdRef.current);
      } catch {
        // Ignore widget cleanup errors
      }
      widgetIdRef.current = null;
    }
    activeSiteKeyRef.current = '';
    if (widgetRef.current) {
      widgetRef.current.innerHTML = '';
    }
  }, []);

  const resolveCandidateSiteKeys = useCallback((): string[] => {
    const metaEnv = ((import.meta as any).env || {}) as Record<string, unknown>;
    const buildEnv = ((globalThis as any).__APP_BUILD_ENV__ || {}) as Record<string, unknown>;
    const edgeInjectedKey =
      typeof window !== 'undefined'
        ? (window as any).__CF_EDGE_TURNSTILE_SITE_KEY__
        : undefined;

    // 1. Prioritize Cloudflare Edge injected runtime key (__CF_EDGE_TURNSTILE_SITE_KEY__) and live server runtime keys
    // (from /api/v1/app/session-init & /api/v1/public/runtime-config) FIRST, followed by build-time VITE_TURNSTILE_SITE_KEY.
    // Never fall back to Firestore/staticData settings.turnstile_site_key so a deleted widget key from a shared DB can never leak in.
    const rawSources: unknown[] = [
      edgeInjectedKey,
      serverSiteKeyRef.current,
      ...serverSiteKeysRef.current,
      metaEnv.VITE_TURNSTILE_SITE_KEY,
      metaEnv.TURNSTILE_SITE_KEY,
      metaEnv.CF_TURNSTILE_SITE_KEY,
      metaEnv.CLOUDFLARE_TURNSTILE_SITE_KEY,
      metaEnv.PUBLIC_TURNSTILE_SITE_KEY,
      metaEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
      metaEnv.VITE_TURNSTILE_KEY,
      metaEnv.TURNSTILE_KEY,
      buildEnv.VITE_TURNSTILE_SITE_KEY,
      buildEnv.TURNSTILE_SITE_KEY,
      ...Object.values(metaEnv),
      ...Object.values(buildEnv),
    ];

    const candidates: string[] = [];
    for (const raw of rawSources) {
      const k = sanitizeTurnstileKey(raw);
      if (!isRealTurnstileKey(k)) continue;
      if (failedSiteKeysRef.current.has(k)) continue;
      if (!candidates.includes(k)) {
        candidates.push(k);
      }
    }

    // Strictly restrict Cloudflare's dummy test key (1x00000000000000000000AA) to local/preview hosts ONLY.
    if (isNonProdHost()) {
      const fallbackKey = '1x00000000000000000000AA';
      if (!failedSiteKeysRef.current.has(fallbackKey) && !candidates.includes(fallbackKey)) {
        candidates.push(fallbackKey);
      }
    }

    return candidates;
  }, []);

  const markTokenReady = useCallback(() => {
    if (unmountedRef.current) return;
    if (!cfTokenRef.current || !nonceRef.current) {
      setIsReady(false);
      return;
    }
    if (uiTimeoutTimerRef.current) {
      clearTimeout(uiTimeoutTimerRef.current);
      uiTimeoutTimerRef.current = null;
    }
    setUiTimeoutExceeded(false);
    const elapsed = Date.now() - initResponseTimeRef.current;
    const remainingHold = Math.max(0, CLIENT_TAP_HOLD_MS - elapsed);

    if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
    if (remainingHold === 0) {
      setIsReady(true);
    } else {
      holdTimerRef.current = setTimeout(() => {
        if (!unmountedRef.current && cfTokenRef.current && nonceRef.current) {
          setIsReady(true);
        }
      }, remainingHold);
    }
  }, []);

  const startSessionFlow = useCallback(
    async (_isSilentRetry = false) => {
      if (unmountedRef.current || !appId) return;

      ensureTurnstileScriptLoaded();
      clearTimers();
      removeWidget();
      cfTokenRef.current = null;
      nonceRef.current = null;
      solvedWithRealKeyRef.current = false;
      setIsReady(false);
      setUiTimeoutExceeded(false);

      // UI Timeout guard (§5.5: if still unready after TURNSTILE_UI_TIMEOUT_MS, remove widget and show neutral reload message)
      uiTimeoutTimerRef.current = setTimeout(() => {
        if (!unmountedRef.current && !cfTokenRef.current) {
          removeWidget();
          setUiTimeoutExceeded(true);
        }
      }, TURNSTILE_UI_TIMEOUT_MS);

      const scheduleSessionRetry = () => {
        if (retryCountRef.current < SESSION_RETRY_MAX) {
          retryCountRef.current += 1;
          const backoffMs = Math.min(2400, 700 * retryCountRef.current);
          if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
          retryTimerRef.current = setTimeout(() => {
            retryTimerRef.current = null;
            if (!unmountedRef.current) void startSessionFlow(true);
          }, backoffMs);
        } else {
          clearTimers();
          removeWidget();
          setUiTimeoutExceeded(true);
        }
      };

      try {
        // Fast synchronous desktop/bot short-circuit before making any network call (§5.3)
        if (inspectClientMobileGate().failed) {
          clearTimers();
          removeWidget();
          setIsBotBlocked(true);
          return;
        }

        const safeAppId = appId.replace(/[^A-Za-z0-9_-]/g, '-').slice(0, 64);

        // 1 & 2. Run frozen env probe AND server-issued signed nonce request in parallel (§5.3 & §5.4)
        // Bounded with a 10s AbortController so dropped cellular packets recover automatically.
        const controller = new AbortController();
        initAbortRef.current = controller;
        const initFetchTimeout = setTimeout(() => controller.abort(), SESSION_INIT_TIMEOUT_MS);

        let env: FrozenEnvProbe;
        let res: Response;
        try {
          [env, res] = await Promise.all([
            collectEnv(),
            fetch('/api/v1/app/session-init', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'same-origin',
              body: JSON.stringify({ appId: safeAppId }),
              signal: controller.signal,
            }),
          ]);
        } finally {
          clearTimeout(initFetchTimeout);
          if (initAbortRef.current === controller) {
            initAbortRef.current = null;
          }
        }

        if (unmountedRef.current) return;
        envRef.current = env;

        if (env.gate.failed) {
          clearTimers();
          removeWidget();
          setIsBotBlocked(true);
          return;
        }

        const data = await res.json().catch(() => null);
        if (!res.ok || !data || data.status === 'retry' || typeof data.nonce !== 'string') {
          if (res.status === 404) {
            clearTimers();
            removeWidget();
            setIsBotBlocked(true);
            return;
          }
          scheduleSessionRetry();
          return;
        }

        if (typeof data.siteKey === 'string' && isRealTurnstileKey(data.siteKey)) {
          serverSiteKeyRef.current = sanitizeTurnstileKey(data.siteKey);
        }
        if (Array.isArray(data.siteKeys)) {
          serverSiteKeysRef.current = data.siteKeys
            .map((k: unknown) => sanitizeTurnstileKey(k))
            .filter((k: string) => isRealTurnstileKey(k));
        }

        // If no real siteKey is resolved yet, check /api/v1/public/runtime-config (strictly env-backed)
        if (resolveCandidateSiteKeys().length === 0) {
          try {
            const rcController = new AbortController();
            const rcTimer = setTimeout(() => rcController.abort(), 6000);
            const rcRes = await fetch('/api/v1/public/runtime-config', {
              signal: rcController.signal,
            }).catch(() => null);
            clearTimeout(rcTimer);
            if (rcRes && rcRes.ok) {
              const rcData = await rcRes.json().catch(() => null);
              const runtimeKey = rcData?.turnstileSiteKey || rcData?.turnstile?.siteKey;
              if (runtimeKey && isRealTurnstileKey(runtimeKey)) {
                serverSiteKeyRef.current = sanitizeTurnstileKey(runtimeKey);
              }
            }
          } catch {
            // Ignore runtime config lookup errors
          }
        }

        const nonce = data.nonce.trim();
        const nid = nonce.split('.')[0] || '';
        if (nid.length !== 32) {
          clearTimers();
          removeWidget();
          setUiTimeoutExceeded(true);
          return;
        }

        nonceRef.current = nonce;
        initResponseTimeRef.current = Date.now();

        // Schedule proactive silent refresh at NONCE_REFRESH_MS (90s) for idle tabs (§5.5)
        refreshTimerRef.current = setTimeout(() => {
          if (
            !unmountedRef.current &&
            typeof document !== 'undefined' &&
            document.visibilityState === 'visible'
          ) {
            retryCountRef.current = 0;
            transientWidgetRetryRef.current = 0;
            void startSessionFlow(true);
          }
        }, NONCE_REFRESH_MS);

        // 3. Render visible Turnstile widget with hardware commitment cData = `${appId}_${nid}_${hw}` (§5.5)
        const renderTurnstileWidget = () => {
          if (unmountedRef.current) return;
          if (scriptWaitTimerRef.current) {
            clearTimeout(scriptWaitTimerRef.current);
            scriptWaitTimerRef.current = null;
          }

          const candidates = resolveCandidateSiteKeys();
          if (candidates.length === 0) {
            removeWidget();
            setUiTimeoutExceeded(true);
            return;
          }

          if (!window.turnstile || !widgetRef.current) {
            ensureTurnstileScriptLoaded(false, renderTurnstileWidget);
            const waitDelay = scriptLoadAttempts > 0 ? 400 : 120;
            scriptWaitTimerRef.current = setTimeout(renderTurnstileWidget, waitDelay);
            return;
          }

          removeWidget();
          setUiTimeoutExceeded(false);

          const idx = Math.min(keyIndexRef.current, candidates.length - 1);
          const sitekey = candidates[idx];
          activeSiteKeyRef.current = sitekey;

          const handleWidgetFailure = (errorCode?: unknown) => {
            if (unmountedRef.current) return;
            cfTokenRef.current = null;
            solvedWithRealKeyRef.current = false;
            setIsReady(false);

            const permanentKeyFailure = isPermanentTurnstileKeyError(errorCode);
            if (permanentKeyFailure && sitekey) {
              failedSiteKeysRef.current.add(sitekey);
            }

            if (callbackDeferTimerRef.current) {
              clearTimeout(callbackDeferTimerRef.current);
            }

            const deferMs = permanentKeyFailure
              ? 40
              : Math.min(2400, 800 * (transientWidgetRetryRef.current + 1));

            callbackDeferTimerRef.current = setTimeout(() => {
              if (unmountedRef.current) return;
              // Destroy the failed Turnstile iframe cleanly before retrying or showing reload
              removeWidget();

              if (permanentKeyFailure) {
                const remainingCandidates = resolveCandidateSiteKeys();
                if (remainingCandidates.length > 0 && nonceRef.current) {
                  keyIndexRef.current = 0;
                  renderTurnstileWidget();
                  return;
                }
                setUiTimeoutExceeded(true);
                return;
              }

              // Transient slow-network / timeout error: retry on the SAME valid sitekey with backoff
              if (transientWidgetRetryRef.current < SESSION_RETRY_MAX && nonceRef.current) {
                transientWidgetRetryRef.current += 1;
                const nonceAgeMs = Date.now() - initResponseTimeRef.current;
                if (nonceAgeMs > NONCE_REFRESH_MS) {
                  void startSessionFlow(true);
                } else {
                  renderTurnstileWidget();
                }
                return;
              }

              setUiTimeoutExceeded(true);
            }, deferMs);
          };

          const cData = `${safeAppId}_${nid}_${env.hw}`;

          try {
            widgetRef.current.innerHTML = '';
            const id = window.turnstile.render(widgetRef.current, {
              sitekey,
              action: TURNSTILE_ACTION,
              cData,
              appearance: 'always',
              size: 'flexible',
              theme: 'auto',
              callback: (t: string) => {
                if (unmountedRef.current) return;
                solvedWithRealKeyRef.current = !isTestTurnstileSiteKey(sitekey);
                cfTokenRef.current = t;
                retryCountRef.current = 0;
                transientWidgetRetryRef.current = 0;
                markTokenReady();
              },
              'error-callback': (errorCode?: unknown) => {
                handleWidgetFailure(errorCode);
                return true;
              },
              'expired-callback': () => {
                if (unmountedRef.current) return;
                cfTokenRef.current = null;
                setIsReady(false);
                transientWidgetRetryRef.current = 0;
                void startSessionFlow(true);
              },
              'timeout-callback': () => {
                // Slow-network challenge timeout is transient — never blacklist the valid production sitekey
                handleWidgetFailure('110600');
              },
            });
            widgetIdRef.current = id;
          } catch {
            handleWidgetFailure('transient-render');
          }
        };

        renderTurnstileWidget();
      } catch {
        if (!unmountedRef.current) {
          removeWidget();
          scheduleSessionRetry();
        }
      }
    },
    [appId, clearTimers, markTokenReady, removeWidget, resolveCandidateSiteKeys]
  );

  // Initial mount + visibilitychange (hidden -> visible) & pageshow (persisted) re-verification (§5.9)
  useEffect(() => {
    unmountedRef.current = false;
    retryCountRef.current = 0;
    transientWidgetRetryRef.current = 0;
    keyIndexRef.current = 0;
    failedSiteKeysRef.current.clear();
    wasHiddenRef.current = false;
    void startSessionFlow(false);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        wasHiddenRef.current = true;
      } else if (document.visibilityState === 'visible' && wasHiddenRef.current) {
        wasHiddenRef.current = false;
        const tokenAgeMs = Date.now() - initResponseTimeRef.current;
        if (!cfTokenRef.current || !nonceRef.current || tokenAgeMs > 60000) {
          retryCountRef.current = 0;
          transientWidgetRetryRef.current = 0;
          void startSessionFlow(true);
        }
      }
    };

    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        retryCountRef.current = 0;
        transientWidgetRetryRef.current = 0;
        void startSessionFlow(true);
      }
    };

    // Mouse pointerdown trap (§5.3: only flag genuine desktop mouse if device has NO touch capability)
    const onGlobalPointerDown = (e: PointerEvent) => {
      const hasTouch =
        (typeof navigator !== 'undefined' && Number(navigator.maxTouchPoints ?? 0) >= 1) ||
        (typeof window !== 'undefined' && 'ontouchstart' in window);
      if (e.pointerType === 'mouse' && e.isTrusted && !hasTouch) {
        setIsBotBlocked(true);
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('pointerdown', onGlobalPointerDown, { passive: true });

    return () => {
      unmountedRef.current = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('pointerdown', onGlobalPointerDown);
      clearTimers();
      removeWidget();
      cfTokenRef.current = null;
      nonceRef.current = null;
    };
  }, [clearTimers, removeWidget, startSessionFlow]);

  const restartVerification = useCallback(
    (manualReset = false) => {
      if (manualReset) {
        retryCountRef.current = 0;
        transientWidgetRetryRef.current = 0;
        keyIndexRef.current = 0;
        failedSiteKeysRef.current.clear();
        ensureTurnstileScriptLoaded(true);
      }
      void startSessionFlow(!manualReset);
    },
    [startSessionFlow]
  );

  const wipeSessionSecrets = useCallback(() => {
    clearTimers();
    removeWidget();
    cfTokenRef.current = null;
    nonceRef.current = null;
    solvedWithRealKeyRef.current = false;
    setIsReady(false);
  }, [clearTimers, removeWidget]);

  return {
    isReady,
    isBotBlocked,
    setIsBotBlocked,
    uiTimeoutExceeded,
    widgetRef,
    cfTokenRef,
    nonceRef,
    envRef,
    retryCountRef,
    restartVerification,
    wipeSessionSecrets,
  };
}

