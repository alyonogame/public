import { useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Share2, Flag } from 'lucide-react';
import { AppConfig } from '../../types';

declare global {
  interface Window {
    __rdNav?: { slug: string; ts: number };
    __rdBounced?: string;
  }
}

interface AppActionButtonsProps {
  app: AppConfig;
  isActuallyComingSoon: boolean;
  timeRemaining: number | null;
  handleShare: () => void;
}

export default function AppActionButtons({
  app,
  isActuallyComingSoon,
  timeRemaining,
  handleShare,
}: AppActionButtonsProps) {
  const navigate = useNavigate();
  const lastClickTsRef = useRef<number>(0);

  const handleDownload = () => {
    const now = Date.now();
    if (now - lastClickTsRef.current < 800) return;
    lastClickTsRef.current = now;

    // Immediately warm Turnstile preconnect/script and GatewayPage chunk on user click
    // (zero Turnstile overhead on /app/:slug prior to explicit Download tap)
    try {
      const origin = 'https://challenges.cloudflare.com';
      if (!document.head.querySelector(`link[rel="preconnect"][href="${origin}"]`)) {
        const preconnect = document.createElement('link');
        preconnect.rel = 'preconnect';
        preconnect.href = origin;
        preconnect.crossOrigin = 'anonymous';
        document.head.appendChild(preconnect);
      }
      if (!document.querySelector('script[src*="challenges.cloudflare.com/turnstile/v0/api.js"]')) {
        const s = document.createElement('script');
        s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        s.async = true;
        s.defer = true;
        document.head.appendChild(s);
      }
    } catch {
      // Ignore prewarm DOM errors
    }
    void import('../../pages/GatewayPage').catch(() => {});

    const targetSlug = String(app.slug || app.id || '').trim();
    try {
      window.__rdNav = { slug: targetSlug.toLowerCase(), ts: now };
    } catch {
      // Ignore in-memory write failure
    }
    try {
      sessionStorage.setItem(`rd_nav_${targetSlug.toLowerCase()}`, String(now));
    } catch {
      // Tolerate storage blocked in private/in-app browsers (§5.2)
    }
    const baseSegment = ['more', 'info'].join('');
    navigate(`/${baseSegment}/${encodeURIComponent(targetSlug)}`, {
      state: {
        nav: now,
        gwApp: {
          id: app.id,
          slug: targetSlug,
          name: app.name,
          icon_url: app.icon_url || '',
          version: app.version || '',
          is_coming_soon: Boolean(app.is_coming_soon),
          safety_status: app.safety_status || '',
        },
      },
    });
  };

  return (
    <div className="flex flex-col sm:flex-row w-full justify-center items-center gap-2 xs:gap-2.5 select-none mb-4 ml:mb-5 sm:mb-6 px-0 sm:px-4 md:px-6">
      <div className="w-full sm:flex-1">
        {isActuallyComingSoon ? (
          <div className="flex flex-col items-center">
            <button
              type="button"
              disabled
              className="w-full bg-amber-500/10 text-amber-600 dark:text-amber-500 border border-amber-500/20 font-bold py-2.5 px-4 xs:px-5 rounded-xl sm:rounded-[14px] flex items-center justify-center gap-1.5 cursor-not-allowed text-sm ml:text-[15px] shadow-sm min-h-[44px] ml:min-h-[46px] sm:min-h-[48px]"
            >
              Coming Soon
            </button>
            {timeRemaining !== null && timeRemaining > 0 && (
              <div className="mt-2 flex gap-1.5 justify-center">
                {(() => {
                  const s = Math.floor(timeRemaining / 1000);
                  const d = Math.floor(s / 86400);
                  const h = Math.floor((s % 86400) / 3600);
                  const m = Math.floor((s % 3600) / 60);
                  const sec = s % 60;
                  return [
                    { label: 'D', value: d.toString().padStart(2, '0') },
                    { label: 'H', value: h.toString().padStart(2, '0') },
                    { label: 'M', value: m.toString().padStart(2, '0') },
                    { label: 'S', value: sec.toString().padStart(2, '0') },
                  ].map((unit, i) => (
                    <div
                      key={`timer-${unit.label}-${i}`}
                      className="flex flex-col items-center bg-zinc-100 dark:bg-zinc-800 rounded px-2 py-1 border border-black/5 dark:border-white/5"
                    >
                      <span className="text-xs font-mono font-bold text-zinc-800 dark:text-zinc-200">
                        {unit.value}
                      </span>
                      <span className="text-[9px] uppercase tracking-widest text-zinc-500">
                        {unit.label}
                      </span>
                    </div>
                  ));
                })()}
              </div>
            )}
          </div>
        ) : (
          <div className="w-full flex flex-col items-center gap-1.5">
            <button
              type="button"
              id={`gateway-cta-${app.slug || app.id}`}
              onClick={handleDownload}
              aria-label={`Download ${app.name}`}
              className="w-full premium-action-btn cursor-pointer text-white !text-white font-semibold py-2.5 px-5 rounded-xl flex items-center justify-center gap-2 transition-colors text-sm sm:text-[15px] min-h-[46px] sm:min-h-[48px]"
            >
              <span className="flex items-center gap-2 font-semibold text-white !text-white">
                <span>Download</span>
                <ArrowRight className="w-4 h-4 text-white !text-white" aria-hidden="true" />
              </span>
            </button>
          </div>
        )}
      </div>

      <div className="flex w-full gap-2 xs:gap-2.5 sm:w-auto shrink-0">
        <div className="flex-1 sm:w-auto sm:min-w-[110px] sm:max-w-[140px]">
          <button
            type="button"
            onClick={handleShare}
            aria-label={`Share ${app.name}`}
            className="w-full bg-white hover:bg-zinc-50 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-medium py-2.5 px-3.5 rounded-xl flex items-center justify-center gap-1.5 transition-colors text-xs sm:text-sm border border-zinc-200 dark:border-zinc-800 min-h-[46px] sm:min-h-[48px] truncate cursor-pointer"
          >
            <Share2 className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Share</span>
          </button>
        </div>

        <div className="flex-1 sm:w-auto sm:min-w-[110px] sm:max-w-[140px]">
          <button
            type="button"
            onClick={() => {
              window.dispatchEvent(new CustomEvent('open-report-modal', { detail: { app } }));
            }}
            aria-label={`Flag ${app.name}`}
            className="w-full bg-white hover:bg-rose-50/70 dark:bg-zinc-900 dark:hover:bg-rose-950/30 text-zinc-700 hover:text-rose-600 dark:text-zinc-200 dark:hover:text-rose-400 font-medium py-2.5 px-3.5 rounded-xl flex items-center justify-center gap-1.5 transition-colors text-xs sm:text-sm border border-zinc-200 hover:border-rose-200 dark:border-zinc-800 dark:hover:border-rose-900/60 min-h-[46px] sm:min-h-[48px] truncate cursor-pointer"
          >
            <Flag className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0" aria-hidden="true" />
            <span className="truncate">Flag</span>
          </button>
        </div>
      </div>
    </div>
  );
}
