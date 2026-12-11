import React, { useState, useRef, useEffect } from 'react';
import { useTranslation } from '../i18n';
import { Globe, ChevronDown } from 'lucide-react';

const languages = [
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Español' },
  { code: 'fr', name: 'Français' },
  { code: 'hi', name: 'हिन्दी' }
];

export default function LanguageSelector() {
  const { i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(event: MouseEvent | TouchEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("touchstart", handleClickOutside, { passive: true });
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("touchstart", handleClickOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const changeLanguage = (code: string) => {
    i18n.changeLanguage(code);
    setIsOpen(false);
    triggerRef.current?.focus();
  };

  const activeLangCode = i18n.resolvedLanguage || i18n.language || 'en';
  const currentLang = languages.find(l => activeLangCode.startsWith(l.code)) || languages[0];

  return (
    <div className="relative" ref={dropdownRef}>
      <button 
        ref={triggerRef}
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label={`Select language, current language ${currentLang.name}`}
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 min-h-[44px] sm:min-h-[38px] rounded-xl bg-zinc-100 dark:bg-zinc-800/80 hover:bg-zinc-200/70 dark:hover:bg-zinc-700/80 border border-black/5 dark:border-white/10 text-zinc-800 dark:text-zinc-200 transition-colors w-full cursor-pointer"
      >
        <Globe className="w-4 h-4 text-blue-500 shrink-0" aria-hidden="true" />
        <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200 flex-1 text-left truncate">{currentLang.name}</span>
        <ChevronDown className={`w-4 h-4 text-zinc-500 dark:text-zinc-400 transition-transform shrink-0 ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label="Available languages"
          className="absolute top-full left-0 mt-2 w-full min-w-[120px] bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/10 rounded-xl shadow-xl overflow-hidden z-[9999] animate-in fade-in slide-in-from-top-2"
        >
          {languages.map(lang => {
            const selected = activeLangCode.startsWith(lang.code);
            return (
              <button
                key={lang.code}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => changeLanguage(lang.code)}
                className={`block w-full text-left px-4 min-h-[44px] py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  selected
                    ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400' 
                    : 'text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5'
                }`}
              >
                {lang.name}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
