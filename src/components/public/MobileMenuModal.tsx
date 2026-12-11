import React, { useEffect, useMemo } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { 
  LayoutGrid, 
  Newspaper, 
  Video, 
  ShieldCheck, 
  Info, 
  Users, 
  Send, 
  Trash2, 
  FileText, 
  Lock, 
  AlertCircle, 
  Scale, 
  Bell, 
  X, 
  ChevronRight,
  Shield,
  ExternalLink,
  Search,
  Clock,
  HelpCircle
} from 'lucide-react';
import LanguageSelector from '../LanguageSelector';
import { getSizedLogoUrl } from '../../seo/utils';
import { safeVibrate } from '../../lib/utilsPublic';

interface MobileMenuModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSearch?: () => void;
  siteTitle: string;
  logoUrl?: string;
  triggerHaptic?: () => void;
  helplineTelegram?: string;
}

interface PublicMenuCategory {
  title: string;
  items: {
    to: string;
    label: string;
    subtitle: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
  }[];
}

export function MobileMenuModal({
  isOpen,
  onClose,
  onOpenSearch,
  siteTitle,
  logoUrl,
  triggerHaptic,
  helplineTelegram
}: MobileMenuModalProps) {
  const { pathname } = useLocation();
  const [logoErrorStage, setLogoErrorStage] = React.useState<0 | 1 | 2 | 3>(0);
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);
  const previousFocusRef = React.useRef<HTMLElement | null>(null);

  useEffect(() => {
    setLogoErrorStage(0);
  }, [logoUrl]);

  const handleTap = () => {
    safeVibrate(15);
    if (triggerHaptic) triggerHaptic();
  };

  // Prevent background scrolling, manage dialog focus, and handle Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    if (isOpen) {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
      const focusTimer = setTimeout(() => {
        closeButtonRef.current?.focus();
      }, 20);
      return () => {
        clearTimeout(focusTimer);
        document.body.style.overflow = '';
        window.removeEventListener('keydown', handleKeyDown);
        previousFocusRef.current?.focus?.();
      };
    }
    document.body.style.overflow = '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  const categories: PublicMenuCategory[] = useMemo(() => [
    {
      title: 'Discover & Media',
      items: [
        { to: '/', label: 'Home', subtitle: 'App Directory', icon: LayoutGrid },
        { to: '/new-apps', label: 'New Releases', subtitle: 'Latest Additions', icon: Clock },
        { to: '/news', label: 'News Hub', subtitle: 'Updates & Guides', icon: Newspaper },
        { to: '/videos', label: 'Video Center', subtitle: 'Gameplay & Reviews', icon: Video }
      ]
    },
    {
      title: 'Trust & Transparency',
      items: [
        { to: '/responsibility', label: 'Safety Index', subtitle: 'Risk & Integrity', icon: ShieldCheck },
        { to: '/about', label: 'About Us', subtitle: 'Transparency Mission', icon: Info },
        { to: '/developers', label: 'Developers', subtitle: 'Verified Creators', icon: Users },
        { to: '/faq', label: 'Platform FAQs', subtitle: 'Common Questions', icon: HelpCircle },
        { to: '/contact', label: 'Support Desk', subtitle: 'Direct Assistance', icon: Send },
        { to: '/report-removal', label: 'Report & Removal', subtitle: 'Zero-Tolerance Policy', icon: Trash2 }
      ]
    },
    {
      title: 'Legal & Compliance',
      items: [
        { to: '/terms', label: 'Terms of Use', subtitle: 'Platform Policies', icon: FileText },
        { to: '/privacy', label: 'Privacy Policy', subtitle: 'Data Safety', icon: Lock },
        { to: '/disclaimer', label: 'Disclaimer', subtitle: 'Editorial Standards', icon: AlertCircle },
        { to: '/ethics', label: 'Code of Ethics', subtitle: 'Evaluation Rules', icon: Scale },
        { to: '/notice', label: 'Official Notice', subtitle: 'Important Alerts', icon: Bell }
      ]
    }
  ], []);

  const getTransformedUrl = (url?: string) => {
    if (url && url.includes('res.cloudinary.com')) {
      return getSizedLogoUrl(url, 160, 'auto', 'c_fit');
    }
    return url || '/logo.png';
  };

  if (!isOpen) return null;

  return (
    <div 
      id="mobile-navigation-modal"
      className="fixed inset-0 z-[100] w-full h-[100dvh] bg-zinc-50 dark:bg-[#090d16] text-zinc-900 dark:text-white flex flex-col justify-between overflow-hidden select-none animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-label="Public Navigation Menu"
    >
      {/* 1. TOP HEADER BAR */}
      <div className="w-full px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#090d16] flex items-center justify-between shrink-0">
        <Link 
          to="/" 
          onClick={() => { handleTap(); onClose(); }}
          aria-label={`${siteTitle || 'Home'} — Homepage`}
          className="flex items-center gap-2.5 min-w-0 min-h-[44px] rounded-lg"
        >
          <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 p-0.5 flex items-center justify-center shrink-0" aria-hidden="true">
            {logoUrl && logoErrorStage < 3 ? (
              <img 
                src={
                  logoErrorStage === 0
                    ? getTransformedUrl(logoUrl)
                    : logoErrorStage === 1
                      ? logoUrl
                      : '/logo.png'
                } 
                alt="" 
                className="w-full h-full object-contain rounded"
                loading="lazy" 
                width={32} 
                height={32}
                onError={() => {
                  setLogoErrorStage(prev => {
                    if (prev === 0 && getTransformedUrl(logoUrl) !== logoUrl) return 1;
                    if (prev <= 1 && logoUrl !== '/logo.png') return 2;
                    return 3;
                  });
                }}
              />
            ) : (
              <Shield className="w-4 h-4 text-zinc-600 dark:text-zinc-300" />
            )}
          </div>
          <div className="min-w-0">
            {siteTitle && (
              <div className="text-sm font-bold tracking-tight truncate leading-none text-zinc-900 dark:text-white mb-1">
                {siteTitle}
              </div>
            )}
            <div className="text-xs text-zinc-600 dark:text-zinc-400 font-medium leading-none">
              Transparency Directory
            </div>
          </div>
        </Link>

        <button
          ref={closeButtonRef}
          type="button"
          onClick={() => { handleTap(); onClose(); }}
          className="w-11 h-11 rounded-lg bg-white hover:bg-zinc-100 dark:bg-zinc-900 dark:hover:bg-zinc-800 text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white border border-zinc-200 dark:border-zinc-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
          aria-label="Close navigation menu"
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      {/* 2. QUICK SEARCH & LANGUAGE BAR */}
      <div className="w-full px-4 py-3 bg-white dark:bg-[#090d16] border-b border-zinc-200 dark:border-zinc-800 shrink-0 space-y-2.5">
        <button
          type="button"
          onClick={() => {
            handleTap();
            if (onOpenSearch) {
              onOpenSearch();
            } else {
              onClose();
              window.dispatchEvent(new CustomEvent('open-search-modal'));
            }
          }}
          className="w-full min-h-[44px] flex items-center justify-between px-3.5 py-2 rounded-lg bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 text-xs font-medium transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            <Search size={15} className="text-zinc-400 dark:text-zinc-500 shrink-0" aria-hidden="true" />
            <span>Search apps, games & categories...</span>
          </span>
          <ChevronRight size={14} className="text-zinc-400 shrink-0" aria-hidden="true" />
        </button>

        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Language & Region
          </span>
          <div className="w-36">
            <LanguageSelector />
          </div>
        </div>
      </div>

      {/* 3. SCROLLABLE GROUPED NAVIGATION LISTS */}
      <nav aria-label="All sections" className="flex-1 overflow-y-auto px-4 py-4 space-y-5 custom-scrollbar">
        {categories.map((category) => (
          <div key={category.title}>
            <div className="px-1 mb-1.5">
              <span className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
                {category.title}
              </span>
            </div>

            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 divide-y divide-zinc-100 dark:divide-zinc-800/80 overflow-hidden">
              {category.items.map((item) => {
                const isSelected = pathname === item.to;
                const ItemIcon = item.icon;

                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => { handleTap(); onClose(); }}
                    className={`group flex items-center gap-3 px-3.5 py-2.5 min-h-[50px] transition-colors text-left cursor-pointer ${
                      isSelected
                        ? 'bg-zinc-100/80 dark:bg-zinc-800/80 text-zinc-950 dark:text-white'
                        : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40 text-zinc-800 dark:text-zinc-200'
                    }`}
                    aria-current={isSelected ? 'page' : undefined}
                  >
                    <ItemIcon
                      size={17}
                      className={`shrink-0 ${
                        isSelected
                          ? 'text-zinc-900 dark:text-white'
                          : 'text-zinc-400 dark:text-zinc-500 group-hover:text-zinc-700 dark:group-hover:text-zinc-300'
                      }`}
                    />

                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] font-semibold truncate leading-tight">
                        {item.label}
                      </div>
                      <div className="text-[11.5px] text-zinc-500 dark:text-zinc-400 truncate leading-tight mt-0.5">
                        {item.subtitle}
                      </div>
                    </div>

                    {isSelected ? (
                      <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
                        Current
                      </span>
                    ) : (
                      <ChevronRight size={15} className="text-zinc-400 dark:text-zinc-600 shrink-0" />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* 4. BOTTOM FOOTER BAR */}
      <div className="w-full px-4 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#090d16] shrink-0 flex flex-col gap-2">
        {helplineTelegram && (
          <a 
            href={helplineTelegram.startsWith('http') ? helplineTelegram : `https://t.me/${helplineTelegram.replace('@', '')}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleTap}
            className="flex items-center justify-center gap-2 w-full min-h-[44px] px-3 py-2 text-zinc-800 dark:text-zinc-100 font-semibold text-xs bg-zinc-100 dark:bg-zinc-900 hover:bg-zinc-200/80 dark:hover:bg-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-lg transition-colors cursor-pointer"
          >
            <Send size={14} aria-hidden="true" />
            <span>Official Support Telegram</span>
            <ExternalLink size={12} className="opacity-60" aria-hidden="true" />
          </a>
        )}

        <div className="text-center text-[11px] text-zinc-500 dark:text-zinc-400 font-medium">
          &copy; {new Date().getFullYear()} {siteTitle ? `${siteTitle}. ` : ''}All rights reserved.
        </div>
      </div>
    </div>
  );
}

export default MobileMenuModal;
