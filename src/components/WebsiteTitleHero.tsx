/**
 * WebsiteTitleHero animated display header
 * Renders large typographic titles and responsive decorative gradient particles.
 */

import React from 'react';

interface WebsiteTitleHeroProps {
  settings: {
    hero_title_text?: string;
    hero_title_color?: string;
    hero_title_style?: string;
    hero_title_animation?: string;
    hero_title_subtitle?: string;
    hero_title_visible?: boolean;
    animations_enabled?: boolean;
  };
}

export const WebsiteTitleHero = React.memo(({ settings }: WebsiteTitleHeroProps) => {
  const visible = settings.hero_title_visible !== false;
  const text = settings.hero_title_text ?? '';
  const subtitle = settings.hero_title_subtitle ?? '';

  if (!visible || (!text && !subtitle)) {
    return null;
  }

  const style = settings.hero_title_style || 'modern';
  const color = settings.hero_title_color || 'classic-dark';
  const animation = settings.hero_title_animation || 'fade-in';
  const isAnimated = settings.animations_enabled !== false;

  // Map Font / Style Option
  let styleClasses = 'font-sans font-bold tracking-tight text-center leading-tight text-lg xs:text-xl ml:text-[22px] sm:text-2xl md:text-3xl';
  if (style === 'modern') {
    styleClasses = 'font-sans font-extrabold tracking-tight text-center leading-tight text-lg xs:text-xl ml:text-[22px] sm:text-2xl md:text-3xl';
  } else if (style === 'serif') {
    styleClasses = 'font-serif font-bold text-center leading-tight text-lg xs:text-xl ml:text-[22px] sm:text-2xl md:text-3xl';
  } else if (style === 'mono') {
    styleClasses = 'font-mono font-bold uppercase text-center tracking-tight leading-tight text-base xs:text-lg ml:text-xl sm:text-2xl';
  }

  // Map Color Style (clean solid contrast instead of rainbow text gradients)
  let colorClasses = 'text-zinc-900 dark:text-zinc-50';
  if (color === 'emerald-indigo') {
    colorClasses = 'text-emerald-700 dark:text-emerald-400';
  } else if (color === 'neon-sky') {
    colorClasses = 'text-sky-700 dark:text-sky-400';
  } else if (color === 'sunset-fire') {
    colorClasses = 'text-orange-700 dark:text-orange-400';
  } else if (color === 'cosmic-purple') {
    colorClasses = 'text-violet-700 dark:text-violet-400';
  }

  // Map subtle entrance animation (suppressed over SSR HTML for zero CLS)
  const isSsrTakeover = typeof window !== 'undefined' && (window as any).__SSR_PATH__ === (window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/');
  let animClass = '';
  if (isAnimated && animation !== 'none' && !isSsrTakeover) {
    if (animation === 'slide-up') animClass = 'animate-in slide-in-from-bottom-1 duration-200';
    else if (animation === 'bounce-in' || animation === 'zoom-out') animClass = 'animate-in fade-in duration-200';
  }

  return (
    <div className="w-full relative py-2 sm:py-3 px-2 sm:px-4 flex flex-col items-center justify-center text-center my-0">
      <div className="max-w-3xl mx-auto flex flex-col items-center justify-center gap-1">
        <h1 className={`${styleClasses} ${colorClasses} ${animClass} select-text block max-w-3xl [text-wrap:balance]`}>
          {text}
        </h1>

        {subtitle && (
          <p className="text-[11px] sm:text-xs font-medium tracking-wide text-zinc-500 dark:text-zinc-400 max-w-2xl select-text leading-snug">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
});

WebsiteTitleHero.displayName = 'WebsiteTitleHero';

