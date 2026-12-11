import React from 'react';
import { useNavigate } from 'react-router-dom';
import { safeHtml } from '../../lib/safeHtmlPublic';
import { AppConfig } from '../../types';

interface AppAboutSectionProps {
  app: AppConfig;
  isFetching?: boolean;
}

export default function AppAboutSection({ app, isFetching }: AppAboutSectionProps) {
  const navigate = useNavigate();

  const handleHtmlClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = (e.target as HTMLElement).closest('a');
    if (!target) return;

    const href = target.getAttribute('href');
    if (!href) return;

    // Check if link is internal
    if (href.startsWith('/') && !href.startsWith('//')) {
      e.preventDefault();
      navigate(href);
    } else if (typeof window !== 'undefined' && href.startsWith(window.location.origin)) {
      try {
        const url = new URL(href);
        e.preventDefault();
        navigate(url.pathname + url.search + url.hash);
      } catch (err) {
        // Fallback to normal navigation
      }
    }
  };

  // Shared rich HTML typography class string for clean editorial rendering
  const richHtmlContentStyle = `
    rich-html-boundary open-page-body w-full text-[15px] sm:text-[15.5px] text-zinc-700 dark:text-zinc-300 leading-[1.7]
    [&_strong]:text-zinc-900 dark:[&_strong]:text-zinc-100 [&_strong]:font-semibold
    [&_b]:text-zinc-900 dark:[&_b]:text-zinc-100 [&_b]:font-semibold
    [&_p]:mb-3 [&_p]:leading-[1.7] [&_p]:text-zinc-700 dark:[&_p]:text-zinc-300
    [&_a]:text-emerald-700 dark:[&_a]:text-emerald-400 [&_a]:font-medium [&_a]:underline [&_a]:underline-offset-2 [&_a]:hover:text-emerald-800
    [&_h1]:text-lg sm:[&_h1]:text-2xl [&_h1]:font-bold [&_h1]:tracking-tight [&_h1]:text-zinc-900 dark:[&_h1]:text-zinc-100 [&_h1]:mt-5 [&_h1]:mb-2
    [&_h2]:text-base sm:[&_h2]:text-xl [&_h2]:font-bold [&_h2]:tracking-tight [&_h2]:text-zinc-900 dark:[&_h2]:text-zinc-100 [&_h2]:mt-5 [&_h2]:mb-2 [&_h2]:pt-3 [&_h2]:border-t [&_h2]:border-zinc-200 dark:[&_h2]:border-zinc-800 [&_h2:first-child]:border-t-0 [&_h2:first-child]:pt-0 [&_h2:first-child]:mt-0
    [&_h3]:text-[15px] sm:[&_h3]:text-lg [&_h3]:font-semibold [&_h3]:tracking-tight [&_h3]:text-zinc-900 dark:[&_h3]:text-zinc-100 [&_h3]:mt-4 [&_h3]:mb-1.5
    [&_h4]:text-sm sm:[&_h4]:text-base [&_h4]:font-semibold [&_h4]:tracking-tight [&_h4]:text-zinc-900 dark:[&_h4]:text-zinc-100 [&_h4]:mt-3 [&_h4]:mb-1
    [&_ul]:my-2.5 [&_ul]:space-y-1.5 [&_ul]:list-disc [&_ul]:pl-5
    [&_ol]:my-2.5 [&_ol]:space-y-1.5 [&_ol]:list-decimal [&_ol]:pl-5
    [&_li]:leading-[1.65] [&_li]:pl-1 [&_li::marker]:text-zinc-400 dark:[&_li::marker]:text-zinc-500
    [&_blockquote]:border [&_blockquote]:border-zinc-200 dark:[&_blockquote]:border-zinc-800 [&_blockquote]:px-4 [&_blockquote]:py-3 [&_blockquote]:my-3.5 [&_blockquote]:bg-zinc-50 dark:[&_blockquote]:bg-zinc-900/60 [&_blockquote]:rounded-xl [&_blockquote]:not-italic
    [&_img]:max-w-full [&_img]:h-auto [&_img]:rounded-xl [&_table]:block [&_table]:w-full [&_table]:overflow-x-auto [&_pre]:overflow-x-auto
  `.trim().replace(/\s+/g, ' ');

  const sanitizedAdminBoxHtml = React.useMemo(
    () => (app.custom_admin_box_html ? { __html: safeHtml(app.custom_admin_box_html) } : null),
    [app.custom_admin_box_html]
  );

  const sanitizedDescriptionHtml = React.useMemo(() => {
    const clean = app.description_html ? safeHtml(app.description_html).trim() : '';
    return clean ? { __html: clean } : null;
  }, [app.description_html]);

  const sanitizedFeaturesHtml = React.useMemo(() => {
    if (!app.features_html) return null;
    const cleanFeat = app.features_html.replace(/<[^>]*>?/gm, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    const cleanDesc = (app.description_html || '').replace(/<[^>]*>?/gm, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!cleanFeat || cleanFeat === cleanDesc) return null;
    return { __html: safeHtml(app.features_html) };
  }, [app.features_html, app.description_html]);

  const hasAnyContent = Boolean(
    isFetching ||
    sanitizedAdminBoxHtml ||
    sanitizedDescriptionHtml ||
    sanitizedFeaturesHtml ||
    app.release_notes
  );

  if (!hasAnyContent) return null;

  return (
    <section aria-labelledby="app-overview-heading" className="w-full my-3 px-0 sm:px-4 md:px-6 text-left">
      <div className="py-4 sm:py-6 border-t border-zinc-200/80 dark:border-zinc-800">
        
        {/* Header Bar */}
        <div className="w-full pb-3 mb-4 border-b border-zinc-200/70 dark:border-zinc-800/80 text-left select-none">
          <h2 id="app-overview-heading" className="text-base xs:text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight">
            About this app
          </h2>
        </div>

        {/* Content Body */}
        <div onClick={handleHtmlClick} className="space-y-4 xs:space-y-5 sm:space-y-6 select-text">
            
            {sanitizedAdminBoxHtml && (
              <div className="bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/40 rounded-xl p-3 sm:p-4 shadow-xs">
                {app.custom_admin_box_heading && (
                  <h3 className="text-sm sm:text-base font-bold mb-2 text-amber-900 dark:text-amber-200">
                    {app.custom_admin_box_heading}
                  </h3>
                )}
                <div 
                  className={richHtmlContentStyle}
                  dangerouslySetInnerHTML={sanitizedAdminBoxHtml}
                />
              </div>
            )}

            {/* Main Description */}
            {isFetching && !sanitizedDescriptionHtml ? (
              <div className="space-y-3 py-2 animate-pulse" aria-busy="true">
                <div className="h-4 bg-zinc-200 dark:bg-zinc-800 rounded w-5/6"></div>
                <div className="h-4 bg-zinc-200 dark:bg-zinc-800 rounded w-full"></div>
                <div className="h-4 bg-zinc-200 dark:bg-zinc-800 rounded w-4/6"></div>
                <div className="h-4 bg-zinc-200 dark:bg-zinc-800 rounded w-3/4"></div>
              </div>
            ) : sanitizedDescriptionHtml ? (
              <div>
                <div 
                  className={richHtmlContentStyle}
                  dangerouslySetInnerHTML={sanitizedDescriptionHtml}
                />
              </div>
            ) : null}

            {/* Key Features */}
            {sanitizedFeaturesHtml && (
              <div className="pt-4 sm:pt-5 border-t border-zinc-200/70 dark:border-zinc-800/80">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-2.5">
                  Key App Features
                </h3>
                <div 
                  className={richHtmlContentStyle}
                  dangerouslySetInnerHTML={sanitizedFeaturesHtml}
                />
              </div>
            )}
            
            {/* Release Notes */}
            {app.release_notes && (
              <div className="pt-4 sm:pt-5 border-t border-zinc-200/70 dark:border-zinc-800/80">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-2.5">
                  What's New in Version {app.version || 'Latest'}
                </h3>
                <div className="bg-zinc-50 dark:bg-zinc-900/60 rounded-xl p-4 text-[14px] sm:text-[15px] text-zinc-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap border border-zinc-200 dark:border-zinc-800">
                  {app.release_notes}
                </div>
              </div>
            )}

          </div>
      </div>
    </section>
  );
}

