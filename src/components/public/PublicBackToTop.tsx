import React, { useState, useEffect } from 'react';
import { ArrowUp } from 'lucide-react';

export function PublicBackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let timer: any = null;
    const checkScroll = () => {
      const isVisible = window.scrollY > window.innerHeight / 2;
      setVisible(prev => (prev !== isVisible ? isVisible : prev));
      timer = null;
    };
    const handleScroll = () => {
      if (!timer) {
        timer = setTimeout(checkScroll, 150);
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const scrollToTop = () => {
    if (window.navigator && window.navigator.vibrate) {
      try {
        window.navigator.vibrate(50);
      } catch (e) {}
    }
    const prefersReducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  };

  return (
    <button
      type="button"
      onClick={scrollToTop}
      disabled={!visible}
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
      className={`fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] sm:bottom-6 right-4 sm:right-6 z-[90] w-10 h-10 flex items-center justify-center bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-zinc-800 rounded-lg shadow-sm border border-zinc-200 dark:border-zinc-800 transition-all duration-200 cursor-pointer ${
        visible ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 translate-y-4 pointer-events-none'
      }`}
      aria-label="Back to top"
    >
      <ArrowUp className="w-4 h-4" aria-hidden="true" />
    </button>
  );
}

export default PublicBackToTop;
