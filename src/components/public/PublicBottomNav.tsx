import React from 'react';
import { useLocation, Link } from 'react-router-dom';
import { Video, LayoutGrid, Newspaper, HelpCircle } from 'lucide-react';
import { useScrollDirection } from '../../hooks/useScrollDirection';

export function PublicBottomNav() {
  const { pathname } = useLocation();
  const { scrollDirection } = useScrollDirection();

  // Hide the floating bar when scrolling down to reveal content; reveal when scrolling up or at the top
  const isBottomNavHidden = scrollDirection === 'down';

  const triggerHaptic = () => {
    if (window.navigator && window.navigator.vibrate) {
      setTimeout(() => {
        try {
          window.navigator.vibrate(15);
        } catch (e) {}
      }, 0);
    }
  };

  const isActive = (path: string) => {
    if (path === '/') return pathname === '/';
    return pathname.startsWith(path);
  };

  const navItems = [
    { icon: LayoutGrid, label: 'Home', path: '/' },
    { icon: Newspaper, label: 'News', path: '/news' },
    { icon: Video, label: 'Videos', path: '/videos' },
    { icon: HelpCircle, label: 'Support', path: '/contact' }
  ];

  return (
    <nav 
      aria-label="Mobile Navigation"
      className={`fixed bottom-0 inset-x-0 z-50 md:hidden bg-white/95 dark:bg-[#090d16]/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 pb-[env(safe-area-inset-bottom)] transition-transform duration-200 ease-out ${
        isBottomNavHidden 
          ? 'translate-y-full pointer-events-none' 
          : 'translate-y-0'
      }`}
    >
      <div className="grid grid-cols-4 h-14 max-w-md mx-auto">
        {navItems.map((item) => {
          const active = isActive(item.path);
          return (
            <Link 
              key={item.path}
              to={item.path} 
              onClick={triggerHaptic} 
              aria-current={active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 select-none transition-colors ${
                active 
                  ? 'text-zinc-950 dark:text-white font-semibold' 
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 font-medium'
              }`}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 inset-x-4 h-[2px] bg-zinc-900 dark:bg-white rounded-full"
                />
              )}
              <item.icon
                aria-hidden="true"
                className="w-[18px] h-[18px] shrink-0"
                strokeWidth={active ? 2.25 : 1.75}
              />
              <span className="text-[11px] leading-none tracking-tight">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export default PublicBottomNav;

