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

  // Shared rich HTML typography class string backed by .rich-html-boundary in index.css
  const richHtmlContentStyle = 'rich-html-boundary open-page-body w-full text-[15px] sm:text-[15.5px] text-zinc-700 dark:text-zinc-300 leading-[1.7]';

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
    <section aria-labelledby="app-overview-heading" className="w-full my-3 px-0 sm:px-4 md:px-6 text-left cv-auto">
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
                  What&apos;s New{app.version ? ` in Version ${app.version}` : ''}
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

