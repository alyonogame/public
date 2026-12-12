import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import YouTubePlayer from './YouTubePlayer';
import { AppConfig } from '../../types';
import { getOptimizedImageUrl, getOptimizedImageSrcSet } from '../../seo/utils';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';

interface AppScreenshotsProps {
  app: AppConfig;
}

export default function AppScreenshots({ app }: AppScreenshotsProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<number, boolean>>({});
  const scrollRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const totalCount = app.screenshots?.length || 0;

  const markImageFailed = (idx: number) => {
    setFailedImages((prev) => (prev[idx] ? prev : { ...prev, [idx]: true }));
  };

  const openLightbox = (index: number) => {
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    setCurrentIndex(index);
    setIsModalOpen(true);
  };

  const closeLightbox = useCallback(() => {
    setIsModalOpen(false);
    setTimeout(() => previousFocusRef.current?.focus?.(), 0);
  }, []);

  const scrollToIndex = useCallback((index: number, behavior?: ScrollBehavior) => {
    if (!totalCount) return;
    const bounded = (index + totalCount) % totalCount;
    setCurrentIndex(bounded);
    const container = scrollRef.current;
    if (container && container.children[bounded]) {
      const child = container.children[bounded] as HTMLElement;
      const prefersReducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const resolvedBehavior = behavior ?? (prefersReducedMotion ? 'auto' : 'smooth');
      container.scrollTo({ left: child.offsetLeft, behavior: resolvedBehavior });
    }
  }, [totalCount]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowRight') scrollToIndex(currentIndex + 1);
      else if (e.key === 'ArrowLeft') scrollToIndex(currentIndex - 1);
    };
    
    if (isModalOpen) {
      window.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
      const focusTimer = setTimeout(() => {
        closeButtonRef.current?.focus();
      }, 20);
      return () => {
        clearTimeout(focusTimer);
        window.removeEventListener('keydown', handleKeyDown);
        document.body.style.overflow = '';
      };
    } else {
      document.body.style.overflow = '';
    }
    
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [isModalOpen, currentIndex, scrollToIndex, closeLightbox]);

  useEffect(() => {
    if (!isModalOpen) return;
    const container = scrollRef.current;
    if (container) {
      const timer = setTimeout(() => {
        if (container.children[currentIndex]) {
          const child = container.children[currentIndex] as HTMLElement;
          container.scrollLeft = child.offsetLeft;
        }
      }, 10);
      return () => clearTimeout(timer);
    }
  }, [isModalOpen]); // Only jump-scroll on initial modal open

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (!isModalOpen) return;
    const container = e.currentTarget;
    const width = container.clientWidth;
    if (width === 0) return;
    
    const newIndex = Math.round(container.scrollLeft / width);
    if (newIndex !== currentIndex && newIndex >= 0 && newIndex < totalCount) {
      setCurrentIndex(newIndex);
    }
  };

  const hasVisibleScreenshot = Boolean(app.screenshots?.some((_, i) => !failedImages[i]));
  if (!hasVisibleScreenshot && !app.video_url) return null;

  return (
    <section aria-label="App screenshots and preview" className="w-full mb-6">
      {/* Inline Gallery */}
      <div className="flex overflow-x-auto hide-scrollbar gap-2.5 xs:gap-3 ml:gap-3.5 sm:gap-4 px-2.5 xs:px-3 ml:px-4 sm:px-4 md:px-6 pb-3 snap-x items-center -mx-2.5 xs:-mx-3 ml:-mx-4 sm:mx-0">
        {app.video_url && (
          <YouTubePlayer videoUrl={app.video_url} />
        )}
        {app.screenshots && app.screenshots.map((imgUrl, i) => (
          failedImages[i] ? null : (
            <button 
              type="button"
              key={`screenshot-${i}`} 
              onClick={() => openLightbox(i)}
              className="flex-none w-[144px] xxs:w-[156px] xs:w-[172px] ml:w-[188px] sm:w-[216px] md:w-[236px] lg:w-[248px] aspect-[9/16] rounded-xl ml:rounded-[14px] sm:rounded-2xl overflow-hidden snap-center bg-zinc-100 dark:bg-zinc-800 shadow-sm border border-black/[0.08] dark:border-white/[0.12] active:scale-95 transition-transform cursor-pointer"
              aria-label={`View screenshot ${i + 1} fullscreen`}
            >
              <img 
                src={getOptimizedImageUrl(imgUrl, 480)} 
                srcSet={getOptimizedImageSrcSet(imgUrl, [320, 480, 640]) || undefined}
                sizes="(max-width: 379px) 156px, (max-width: 419px) 172px, (max-width: 639px) 188px, (max-width: 1023px) 236px, 248px"
                alt={`${app.name} screenshot ${i + 1} - gameplay preview`} 
                width={248}
                height={441}
                loading="lazy" 
                decoding="async"
                onError={() => markImageFailed(i)}
                className="w-full h-full object-cover select-none pointer-events-none" 
              />
            </button>
          )
        ))}
      </div>

      {/* Fullscreen Swipeable Lightbox Modal */}
      {isModalOpen && app.screenshots && createPortal(
        <div 
          role="dialog"
          aria-modal="true"
          aria-label="Screenshot preview gallery"
          className="fixed inset-0 z-[99999] bg-white dark:bg-zinc-950 overflow-hidden overscroll-none w-screen h-[100dvh]" 
          style={{ position: 'fixed' }}
        >
          {/* Header */}
          <div className="absolute top-0 inset-x-0 flex justify-between items-center px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))] text-zinc-900 dark:text-zinc-100 z-20 pointer-events-none">
            <span
              aria-live="polite"
              aria-atomic="true"
              className="font-semibold text-sm tabular-nums px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800"
            >
              {currentIndex + 1} / {app.screenshots.length}
            </span>
            <button 
              ref={closeButtonRef}
              type="button"
              onClick={closeLightbox}
              className="w-11 h-11 flex items-center justify-center rounded-lg bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 transition-colors pointer-events-auto cursor-pointer active:scale-95"
              aria-label="Close gallery"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Mobile & Desktop Prev/Next Controls */}
          {app.screenshots.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => scrollToIndex(currentIndex - 1)}
                className="flex items-center justify-center absolute left-3 sm:left-4 bottom-[max(1.25rem,env(safe-area-inset-bottom))] sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 z-20 w-11 h-11 rounded-lg bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white transition-colors cursor-pointer active:scale-95"
                aria-label="Previous screenshot"
              >
                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollToIndex(currentIndex + 1)}
                className="flex items-center justify-center absolute right-3 sm:right-4 bottom-[max(1.25rem,env(safe-area-inset-bottom))] sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 z-20 w-11 h-11 rounded-lg bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-white transition-colors cursor-pointer active:scale-95"
                aria-label="Next screenshot"
              >
                <ChevronRight className="w-5 h-5" aria-hidden="true" />
              </button>
            </>
          )}

          {/* Full Screen Scrollable Gallery */}
          <div 
            ref={scrollRef}
            onScroll={handleScroll}
            className="absolute inset-0 w-screen h-[100dvh] flex flex-row overflow-x-auto overflow-y-hidden snap-x snap-mandatory hide-scrollbar touch-pan-x"
          >
            {app.screenshots.map((imgUrl, i) => (
              <div 
                key={`full-screenshot-${i}`}
                onClick={closeLightbox}
                className="flex-none w-screen h-[100dvh] snap-center flex items-center justify-center p-4 sm:p-8"
              >
                {failedImages[i] ? (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="px-6 py-8 rounded-2xl bg-zinc-100 dark:bg-zinc-900 text-zinc-500 dark:text-zinc-400 text-sm font-medium border border-black/5 dark:border-white/10"
                  >
                    Preview image unavailable
                  </div>
                ) : (
                  <img 
                    src={getOptimizedImageUrl(imgUrl, 1200)} 
                    alt={`${app.name} screenshot ${i + 1} - gameplay preview`} 
                    onClick={(e) => e.stopPropagation()}
                    onError={() => markImageFailed(i)}
                    className="max-w-full max-h-[82dvh] sm:max-h-[88vh] object-contain rounded-xl shadow-lg border border-black/5 dark:border-white/5 select-none"
                    loading={i === currentIndex ? "eager" : "lazy"}
                    draggable={false}
                  />
                )}
              </div>
            ))}
          </div>
        </div>,
        document.body
      )}
    </section>
  );
}
