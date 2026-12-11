import React, { useState, useEffect, useRef } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { useTranslation } from '../../i18n';
import { Menu, ShieldCheck, Info, Send, ChevronDown, Search, Video, Users, Trash2, HelpCircle, Clock } from 'lucide-react';
import { useData } from '../../contexts/DataContextPublic';
import { resolveSiteLogoUrl, getSizedLogoUrl } from '../../seo/utils';
import LanguageSelector from '../LanguageSelector';
import SupportWidget from '../SupportWidget';
import { useScrollDirection } from '../../hooks/useScrollDirection';
import LightSearch from '../LightSearch';
import { MobileMenuModal } from './MobileMenuModal';

export function PublicHeader() {
  const { settings, apps = [], fetchApps } = useData();
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const { scrolled } = useScrollDirection();
  const [logoErrorStage, setLogoErrorStage] = useState<0 | 1 | 2>(0);

  const resolvedLogoUrl = resolveSiteLogoUrl(settings);
  useEffect(() => {
    setLogoErrorStage(0);
  }, [resolvedLogoUrl]);

  const optimizedLogoUrl = resolvedLogoUrl ? getSizedLogoUrl(resolvedLogoUrl, 240, 'auto', 'c_fit') : '';
  const activeLogoSrc = logoErrorStage === 0 ? optimizedLogoUrl : resolvedLogoUrl;
  const triggerHaptic = () => {
    if (window.navigator && window.navigator.vibrate) {
      setTimeout(() => {
        try {
          window.navigator.vibrate(10);
        } catch (e) {}
      }, 0);
    }
  };

  const handleOpenSearch = () => {
    triggerHaptic();
    if (apps.length < 25 && fetchApps) fetchApps();
    setSearchOpen(true);
  };

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [moreOpen]);

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditable = Boolean(target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable));
      if (isEditable) return;

      if (((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') || (!e.metaKey && !e.ctrlKey && !e.altKey && e.key === '/')) {
        e.preventDefault();
        if (apps.length < 25 && fetchApps) fetchApps();
        setSearchOpen(true);
      }
    };
    const handleOpenSearchEvent = () => {
      if (apps.length < 25 && fetchApps) fetchApps();
      setSearchOpen(true);
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    window.addEventListener('open-search-modal', handleOpenSearchEvent);
    return () => {
      window.removeEventListener('keydown', handleGlobalKeyDown);
      window.removeEventListener('open-search-modal', handleOpenSearchEvent);
    };
  }, [apps.length, fetchApps]);

  return (
    <>
      <header 
        suppressHydrationWarning={true}
        className={`sticky top-0 z-50 h-14 sm:h-16 flex items-center transition-shadow duration-200 ${
          scrolled 
            ? 'bg-white dark:bg-[#090d16] sm:bg-white/95 sm:dark:bg-[#090d16]/95 border-b border-zinc-200/90 dark:border-zinc-800/90 shadow-xs' 
            : 'bg-white dark:bg-[#090d16] sm:bg-white/95 sm:dark:bg-[#090d16]/95 border-b border-zinc-200/70 dark:border-zinc-800/70'
        }`}
      >
        <div className="w-full max-w-7xl px-3 xs:px-3.5 sm:px-6 lg:px-8 mx-auto relative flex justify-between items-center gap-3 sm:gap-6">
          <Link
            to="/"
            onClick={triggerHaptic}
            aria-label={`${settings.site_title || 'Home'} — Homepage`}
            className="flex items-center gap-2.5 group min-w-0 min-h-[44px] shrink-0"
          >
            <div className="shrink-0">
              {activeLogoSrc && logoErrorStage < 2 ? (
                <img 
                  src={activeLogoSrc} 
                  width={36} 
                  height={36} 
                  loading="eager" 
                  fetchPriority="high" 
                  decoding="async" 
                  className="w-8 h-8 sm:w-9 sm:h-9 object-contain" 
                  alt=""
                  aria-hidden="true"
                  onError={() => {
                    setLogoErrorStage(prev => (prev === 0 && optimizedLogoUrl !== resolvedLogoUrl ? 1 : 2));
                  }}
                />
              ) : (
                <div aria-hidden="true" className="w-8 h-8 sm:w-9 sm:h-9 bg-zinc-900 dark:bg-zinc-100 rounded-lg flex items-center justify-center text-white dark:text-zinc-900 font-bold text-sm tracking-tight">
                  {(settings.site_title || 'A').substring(0, 1).toUpperCase()}
                </div>
              )}
            </div>
            {settings.site_title && (
              <span className="text-[15px] sm:text-lg font-bold tracking-tight text-zinc-950 dark:text-white truncate max-w-[140px] xs:max-w-[180px] sm:max-w-none whitespace-nowrap">
                {settings.site_title}
              </span>
            )}
          </Link>
          
          <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-5 lg:gap-7 text-sm font-medium">
            <Link to="/" onClick={triggerHaptic} aria-current={pathname === '/' ? 'page' : undefined} className={`py-2 whitespace-nowrap shrink-0 transition-colors relative ${pathname === '/' ? 'text-zinc-950 dark:text-white font-semibold' : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'}`}>
              {t('Home')}
              {pathname === '/' && <span className="absolute bottom-0 inset-x-0 h-[2px] bg-zinc-900 dark:bg-white rounded-full" aria-hidden="true" />}
            </Link>
            <Link to="/news" onClick={triggerHaptic} aria-current={pathname.startsWith('/news') ? 'page' : undefined} className={`py-2 whitespace-nowrap shrink-0 transition-colors relative ${pathname.startsWith('/news') ? 'text-zinc-950 dark:text-white font-semibold' : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'}`}>
              {t('News')}
              {pathname.startsWith('/news') && <span className="absolute bottom-0 inset-x-0 h-[2px] bg-zinc-900 dark:bg-white rounded-full" aria-hidden="true" />}
            </Link>
            <div
              ref={moreMenuRef}
              className="relative"
              onMouseEnter={() => setMoreOpen(true)}
              onMouseLeave={() => setMoreOpen(false)}
            >
              <button 
                type="button"
                aria-expanded={moreOpen}
                aria-haspopup="true"
                aria-label="More navigation links"
                className={`py-2 whitespace-nowrap shrink-0 transition-colors flex items-center gap-1 relative cursor-pointer ${['/new-apps', '/videos', '/faq', '/developers', '/contact', '/privacy', '/report-removal', '/terms', '/about', '/responsibility', '/notice', '/ethics', '/disclaimer'].includes(pathname) ? 'text-zinc-950 dark:text-white font-semibold' : 'text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'}`}
                onClick={() => {
                  triggerHaptic();
                  setMoreOpen(prev => !prev);
                }}
              >
                <span>More</span>
                <ChevronDown className={`w-3.5 h-3.5 text-zinc-400 transition-transform duration-150 ${moreOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
              </button>
              
              {moreOpen && (
                <div 
                  className="absolute top-full right-0 mt-1.5 w-52 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-lg overflow-hidden py-1 z-50"
                >
                  {[
                    { to: '/new-apps', label: 'New Releases', icon: Clock },
                    { to: '/videos', label: 'Videos', icon: Video },
                    { to: '/about', label: 'About Us', icon: Info },
                    { to: '/developers', label: 'Our Team', icon: Users },
                    { to: '/faq', label: 'FAQs', icon: HelpCircle },
                    { to: '/contact', label: 'Contact', icon: Send },
                    { to: '/responsibility', label: 'Safety', icon: ShieldCheck },
                    { to: '/privacy', label: 'Privacy', icon: ShieldCheck },
                    { to: '/report-removal', label: 'Report & Removal', icon: Trash2 },
                    { to: '/terms', label: 'Terms', icon: ShieldCheck },
                    { to: '/notice', label: 'Notice', icon: ShieldCheck },
                    { to: '/ethics', label: 'Ethics', icon: ShieldCheck },
                    { to: '/disclaimer', label: 'Disclaimer', icon: ShieldCheck },
                  ].map((item: any, idx: number) => (
                    <Link 
                      key={`more-link-${item.to}-${idx}`}
                      to={item.to} 
                      onClick={() => { setMoreOpen(false); triggerHaptic(); }}
                      className={`flex items-center gap-2.5 px-3.5 py-2 text-[13px] font-medium transition-colors ${pathname === item.to ? 'text-zinc-950 dark:text-white bg-zinc-100 dark:bg-zinc-800 font-semibold' : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800/60'}`}
                    >
                      <item.icon className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 ml-2 border-l border-zinc-200 dark:border-zinc-800 pl-4">
              <button 
                type="button"
                onClick={handleOpenSearch}
                className="flex items-center justify-between gap-2 h-9 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors text-left px-3 w-44 lg:w-52 rounded-lg group outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 cursor-pointer border border-zinc-200 dark:border-zinc-800"
                aria-label="Search Store"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Search className="w-3.5 h-3.5 text-zinc-400 group-hover:text-zinc-600 dark:group-hover:text-zinc-200 transition-colors shrink-0" aria-hidden="true" />
                  <span className="text-[13px] text-zinc-500 dark:text-zinc-400 group-hover:text-zinc-800 dark:group-hover:text-zinc-200 transition-colors truncate">{t('Search')}</span>
                </span>
                <kbd className="hidden lg:inline-block text-[10px] font-medium text-zinc-400 dark:text-zinc-500 bg-white dark:bg-zinc-950 px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-800 shrink-0">
                  ⌘K
                </kbd>
              </button>

              <div className="w-36">
                <LanguageSelector />
              </div>

              {settings.helpline_telegram && (
                <a 
                  href={settings.helpline_telegram.startsWith('http') ? settings.helpline_telegram : `https://t.me/${settings.helpline_telegram.replace('@', '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center w-9 h-9 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 hover:text-zinc-900 dark:hover:text-white transition-colors"
                  aria-label="Telegram"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
              <SupportWidget />
            </div>
          </nav>

          <div className="md:hidden flex items-center gap-1.5 shrink-0">
            <button 
              type="button"
              onClick={handleOpenSearch}
              className="flex items-center justify-center w-11 h-11 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg active:bg-zinc-100 dark:active:bg-zinc-800 transition-colors text-zinc-700 dark:text-zinc-200 cursor-pointer"
              aria-label="Search"
            >
              <Search className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>

            {settings.helpline_telegram && (
              <a 
                href={settings.helpline_telegram.startsWith('http') ? settings.helpline_telegram : `https://t.me/${settings.helpline_telegram.replace('@', '')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="hidden xs:flex items-center justify-center w-11 h-11 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-200 rounded-lg active:bg-zinc-100 dark:active:bg-zinc-800 transition-colors"
                aria-label="Telegram"
              >
                <Send className="w-[18px] h-[18px]" aria-hidden="true" />
              </a>
            )}
            <SupportWidget />
            <button 
              type="button"
              aria-expanded={menuOpen}
              aria-controls="mobile-navigation-modal"
              className="flex items-center justify-center w-11 h-11 bg-zinc-900 dark:bg-zinc-100 rounded-lg active:opacity-90 transition-opacity cursor-pointer"
              onClick={() => { triggerHaptic(); setMenuOpen(true); }}
              aria-label="Open menu"
            >
              <Menu className="w-[18px] h-[18px] text-white dark:text-zinc-900" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <MobileMenuModal
          isOpen={menuOpen}
          onClose={() => setMenuOpen(false)}
          onOpenSearch={() => {
            setMenuOpen(false);
            handleOpenSearch();
          }}
          siteTitle={settings.site_title || ''}
          logoUrl={resolvedLogoUrl}
          triggerHaptic={triggerHaptic}
          helplineTelegram={settings.helpline_telegram}
        />
      )}

      {searchOpen && (
        <LightSearch isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      )}
    </>
  );
}

export default PublicHeader;
