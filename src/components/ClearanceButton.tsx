import { useEffect } from 'react';
import { useTurnstileVerification } from '../hooks/useTurnstileVerification';
import { useClearanceDispatch } from '../hooks/useClearanceDispatch';

interface ClearanceButtonProps {
  appId: string;
  appSlug?: string;
  nv: 0 | 1;
  status?: 'Verified' | 'Caution' | 'Unsafe';
  onBotBlocked?: () => void;
}

function ArrowRightIcon({ className }: { className?: string }) {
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
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </svg>
  );
}

function RefreshIcon({ className }: { className?: string }) {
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
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
      <path d="M8 16H3v5" />
    </svg>
  );
}

function InfoIcon({ className }: { className?: string }) {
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
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </svg>
  );
}

export default function ClearanceButton({
  appId,
  appSlug,
  nv,
  onBotBlocked,
}: ClearanceButtonProps) {
  const cleanSlug = (appSlug || appId || 'item').replace(/[^a-zA-Z0-9_-]/g, '-');

  const {
    isReady,
    isBotBlocked,
    setIsBotBlocked,
    uiTimeoutExceeded,
    widgetRef,
    cfTokenRef,
    nonceRef,
    envRef,
    restartVerification,
    wipeSessionSecrets,
  } = useTurnstileVerification({
    appId,
  });

  const {
    setButtonRef,
    isDispatching,
    unavailableMessage,
    needsManualRetry,
    handleManualRetry,
  } = useClearanceDispatch({
    appId,
    nv,
    isReady,
    cfTokenRef,
    nonceRef,
    envRef,
    setIsBotBlocked,
    restartVerification,
    wipeSessionSecrets,
  });

  useEffect(() => {
    if (isBotBlocked && onBotBlocked) {
      onBotBlocked();
    }
  }, [isBotBlocked, onBotBlocked]);

  if (isBotBlocked) {
    return null;
  }

  return (
    <div className="w-full flex flex-col items-center gap-4 select-none">
      {/* Unframed Visible Cloudflare Turnstile Widget Slot (§5.5: appearance: 'always', 65px reserved height) */}
      <div
        className={
          unavailableMessage || needsManualRetry || (uiTimeoutExceeded && !isReady)
            ? 'hidden'
            : 'w-full min-h-[65px] flex items-center justify-center'
        }
      >
        <div
          ref={widgetRef}
          className="w-full min-h-[65px] flex items-center justify-center"
        />
      </div>

      {/* Unavailable Package Notice (§5.7 G7 & §5.9) */}
      {unavailableMessage ? (
        <div className="w-full rounded-xl bg-amber-500/10 px-4 py-4 text-center flex flex-col items-center gap-2">
          <InfoIcon className="w-5 h-5 text-amber-500 shrink-0" />
          <p className="text-xs sm:text-sm font-medium text-zinc-800 dark:text-zinc-200 leading-relaxed">
            {unavailableMessage}
          </p>
        </div>
      ) : needsManualRetry ? (
        <div className="w-full rounded-xl bg-zinc-100 dark:bg-zinc-900 px-4 py-4 text-center flex flex-col items-center gap-3">
          <p className="text-xs sm:text-sm font-medium text-zinc-700 dark:text-zinc-300">
            Please try again
          </p>
          <button
            type="button"
            onClick={handleManualRetry}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            <RefreshIcon className="w-4 h-4" />
            <span>Try Again</span>
          </button>
        </div>
      ) : uiTimeoutExceeded && !isReady ? (
        <div className="w-full rounded-xl bg-zinc-100 dark:bg-zinc-900 px-4 py-4 text-center flex flex-col items-center gap-3">
          <p className="text-xs sm:text-sm font-medium text-zinc-700 dark:text-zinc-300 leading-relaxed">
            Verification could not be completed. Please check your connection and reload.
          </p>
          <button
            type="button"
            onClick={handleManualRetry}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-colors cursor-pointer"
          >
            <RefreshIcon className="w-4 h-4" />
            <span>Reload Verification</span>
          </button>
        </div>
      ) : (
        <button
          ref={setButtonRef}
          type="button"
          id={`clearance-btn-${cleanSlug}`}
          disabled={!isReady || isDispatching}
          className={`w-full min-h-[52px] py-3.5 px-6 rounded-xl flex items-center justify-center gap-2 font-semibold text-sm sm:text-[15px] tracking-wide transition-colors outline-none focus-visible:ring-2 focus-visible:ring-blue-500/40 ${
            isReady && !isDispatching
              ? 'bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white cursor-pointer'
              : 'bg-zinc-100 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 cursor-not-allowed'
          }`}
        >
          {isDispatching ? (
            <>
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              <span>CONNECTING…</span>
            </>
          ) : isReady ? (
            <>
              <span>PROCEED</span>
              <ArrowRightIcon className="w-4 h-4" />
            </>
          ) : (
            <>
              <span className="w-4 h-4 border-2 border-zinc-400/30 border-t-zinc-500 dark:border-t-zinc-300 rounded-full animate-spin" />
              <span>VERIFYING…</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}

