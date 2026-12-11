/**
 * SupportWidget floating contact form
 * Provides expandable chat and ticketing routes formatted elegantly.
 */

import { useState, useMemo, useRef, useEffect } from 'react';
import { MessageCircle, Mail, X, Send } from 'lucide-react';
import { useData } from '../contexts/DataContextPublic';
import { safeVibrate } from '../lib/utilsPublic';

export default function SupportWidget() {
  const { settings } = useData();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const toggleWidget = () => {
    safeVibrate(50);
    setIsOpen(prev => !prev);
  };

  const closeWidget = (restoreFocus = false) => {
    setIsOpen(false);
    if (restoreFocus) {
      setTimeout(() => triggerRef.current?.focus(), 0);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const focusTimer = setTimeout(() => {
      closeRef.current?.focus();
    }, 20);
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeWidget(true);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const protectedEmail = useMemo(() => 
    (settings?.support_email || '').split('').map((char, i) => <span key={i}>{char}</span>),
    [settings?.support_email]
  );

  const whatsappNumber = (settings?.helpline_whatsapp || '').replace('+', '').trim();

  return (
    <div ref={containerRef} className="relative inline-block z-50">
      <button
        ref={triggerRef}
        type="button"
        onClick={toggleWidget}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        className="flex items-center gap-1.5 w-11 h-11 md:w-9 md:h-9 lg:w-auto lg:h-9 lg:px-3 justify-center bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 hover:text-zinc-950 dark:hover:text-white transition-colors shrink-0 cursor-pointer"
        aria-label="Support Widget"
      >
        <MessageCircle className="w-[16px] h-[16px] text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
        <span className="text-[13px] font-medium hidden lg:inline whitespace-nowrap">Help</span>
      </button>

      {isOpen && (
        <div 
          role="dialog"
          aria-label="Contact Support"
          className="fixed inset-x-3 top-[60px] sm:inset-auto sm:absolute sm:right-0 sm:top-full sm:mt-2 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 w-auto sm:w-80 max-w-sm mx-auto sm:mx-0 z-[100] shadow-lg"
        >
          <div className="flex justify-between items-center mb-3 border-b border-zinc-100 dark:border-zinc-800 pb-2.5">
            <h3 className="font-semibold text-sm text-zinc-950 dark:text-zinc-100">Contact Support</h3>
            <button 
              ref={closeRef}
              type="button"
              onClick={() => closeWidget(true)} 
              className="w-9 h-9 flex items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-white transition-colors cursor-pointer"
              aria-label="Close support dialog"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          
          <div className="flex flex-col gap-1.5">
            {whatsappNumber && (
              <a 
                href={`https://wa.me/${whatsappNumber}`} 
                target="_blank" 
                rel="noopener noreferrer"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-3 p-2.5 min-h-[48px] hover:bg-zinc-50 dark:hover:bg-zinc-800/60 rounded-lg transition-colors"
              >
                <div className="w-9 h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-200 shrink-0" aria-hidden="true"><MessageCircle className="w-4 h-4"/></div>
                <div className="flex flex-col min-w-0">
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">WhatsApp</div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">Message us</div>
                </div>
              </a>
            )}

            {settings?.helpline_telegram && (
              <a 
                href={settings.helpline_telegram.startsWith('http') ? settings.helpline_telegram : `https://t.me/${settings.helpline_telegram.replace('@', '')}`} 
                target="_blank" 
                rel="noopener noreferrer"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-3 p-2.5 min-h-[48px] hover:bg-zinc-50 dark:hover:bg-zinc-800/60 rounded-lg transition-colors"
              >
                <div className="w-9 h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-200 shrink-0" aria-hidden="true"><Send className="w-4 h-4"/></div>
                <div className="flex flex-col min-w-0">
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Telegram</div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400">Chat now</div>
                </div>
              </a>
            )}
            
            {settings?.support_email && (
              <a 
                href={`mailto:${settings.support_email}`} 
                aria-label={`Email support at ${settings.support_email}`}
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-3 p-2.5 min-h-[48px] hover:bg-zinc-50 dark:hover:bg-zinc-800/60 rounded-lg transition-colors"
              >
                <div className="w-9 h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-700 dark:text-zinc-200 shrink-0" aria-hidden="true"><Mail className="w-4 h-4"/></div>
                <div className="flex flex-col min-w-0 truncate">
                  <div className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Email</div>
                  <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate" aria-hidden="true">{protectedEmail}</div>
                </div>
              </a>
            )}
          </div>
          
          <div className="mt-3 pt-2.5 text-center border-t border-zinc-100 dark:border-zinc-800">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Response time: Usually within 24 hours</p>
          </div>
        </div>
      )}
    </div>
  );
}
