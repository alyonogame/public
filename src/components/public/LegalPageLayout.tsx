import React, { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Meta from '../Meta';
import { useData } from '../../contexts/DataContextPublic';
import { safeHtml } from '../../lib/safeHtmlPublic';
import { normalizeNonWwwDomain } from '../../lib/seoUtils';

export interface LegalPageLayoutProps {
  routePath: string;
  heading: string;
  metaTitle: string;
  metaDescription: string;
  statusLabel: string;
  statusValue: string;
  emailLabel: string;
  rawContent: string | undefined;
  defaultHtml: string;
}

/**
 * Shared layout for all compliance & company footer pages.
 * Mirrors `renderStandardLegalLayout` in `src/seo/renderers/staticPageRenderer.ts`
 * 1:1 so SSR HTML and hydrated React output match with zero CLS or flicker.
 */
export default function LegalPageLayout({
  routePath,
  heading,
  metaTitle,
  metaDescription,
  statusLabel,
  statusValue,
  emailLabel,
  rawContent,
  defaultHtml
}: LegalPageLayoutProps) {
  const { settings, fetchSettings } = useData();
  const navigate = useNavigate();
  const fetchedRouteRef = React.useRef<string>('');

  useEffect(() => {
    if (!fetchSettings) return;
    const normalizedRoute = routePath.toLowerCase();
    if (fetchedRouteRef.current === normalizedRoute) return;
    const ssrPath =
      typeof window !== 'undefined'
        ? String((window as any).__INITIAL_DATA__?._ssrPath || '').toLowerCase()
        : '';
    if (!rawContent && ssrPath !== normalizedRoute) {
      fetchedRouteRef.current = normalizedRoute;
      fetchSettings();
    }
  }, [rawContent, routePath, fetchSettings]);

  const resolvedHtml = (rawContent && rawContent.trim()) ? rawContent : defaultHtml;
  const origin =
    typeof window !== 'undefined' ? normalizeNonWwwDomain(window.location.origin) : '';

  const handleHtmlClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = (e.target as HTMLElement).closest('a');
    if (!target) return;
    const href = target.getAttribute('href');
    if (!href) return;
    if (href.startsWith('/') && !href.startsWith('//')) {
      e.preventDefault();
      navigate(href);
    } else if (typeof window !== 'undefined' && href.startsWith(window.location.origin)) {
      try {
        const url = new URL(href);
        e.preventDefault();
        navigate(url.pathname + url.search + url.hash);
      } catch (_err) {}
    }
  };

  return (
    <div className="w-full max-w-5xl mx-auto px-0 sm:px-4 py-3 sm:py-6 pb-16 min-h-[70vh] text-left">
      <Meta
        title={metaTitle}
        description={metaDescription}
        canonical={origin ? `${origin}${routePath}` : routePath}
      />

      <div className="mb-3 sm:mb-5">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 min-h-[44px] py-1 text-xs sm:text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Home
        </Link>
      </div>

      <article>
        <h1 className="text-xl xs:text-2xl sm:text-4xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100 mb-2 sm:mb-3">
          {heading}
        </h1>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 pb-3 sm:pb-4 mb-4 sm:mb-6 border-b border-zinc-200/80 dark:border-zinc-800/80">
          <div>
            <span className="font-semibold text-zinc-700 dark:text-zinc-300">{statusLabel}:</span>{' '}
            {statusValue}
          </div>
          {settings?.support_email && (
            <div>
              <span className="font-semibold text-zinc-700 dark:text-zinc-300">{emailLabel}:</span>{' '}
              {settings.support_email}
            </div>
          )}
        </div>

        <div
          onClick={handleHtmlClick}
          className="rich-html-boundary open-page-body max-w-none text-[15px] sm:text-base text-zinc-700 dark:text-zinc-300 font-medium leading-[1.7]"
          dangerouslySetInnerHTML={{ __html: safeHtml(resolvedHtml) }}
        />
      </article>
    </div>
  );
}
