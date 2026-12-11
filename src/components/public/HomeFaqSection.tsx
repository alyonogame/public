import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';
import { safeHtml } from '../../lib/safeHtmlPublic';
import { cleanFaqQuestion } from '../../lib/seoUtils';

interface WebsiteFaq {
  question: string;
  answer: any;
}

interface HomeFaqSectionProps {
  faqs?: WebsiteFaq[];
  searchTerm: string;
}

const HomeFaqSection = React.memo(function HomeFaqSection({ faqs, searchTerm }: HomeFaqSectionProps) {
  const navigate = useNavigate();

  const validFaqs = React.useMemo(
    () => (Array.isArray(faqs) ? faqs.filter((f) => f && f.question && f.answer) : []),
    [faqs]
  );

  if (searchTerm || validFaqs.length === 0) return null;

  const handleFaqClick = (e: React.MouseEvent<HTMLDivElement>) => {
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
    <section
      aria-labelledby="home-faq-heading"
      className="mt-7 sm:mt-10 mb-6 pt-6 sm:pt-8 border-t border-zinc-200/80 dark:border-zinc-800/80 w-full text-left"
    >
      {/* Section Header */}
      <div className="flex items-baseline justify-between gap-3 mb-3.5 sm:mb-4">
        <h2
          id="home-faq-heading"
          className="text-base xs:text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-100 tracking-tight truncate"
        >
          Frequently Asked Questions
        </h2>
        <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
          {validFaqs.length} {validFaqs.length === 1 ? 'Question' : 'Questions'}
        </span>
      </div>

      {/* Organized HTML5 Accordion List (All answers live in DOM for search crawlers) */}
      <div
        onClick={handleFaqClick}
        className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 divide-y divide-zinc-200/80 dark:divide-zinc-800 overflow-hidden"
      >
        {validFaqs.map((faq, index) => {
          const numLabel = String(index + 1).padStart(2, '0');
          return (
            <details
              key={`faq-home-${index}`}
              open={index === 0}
              className="group open:bg-zinc-50/50 dark:open:bg-zinc-900/80 transition-colors duration-150"
            >
              <summary className="list-none [&::-webkit-details-marker]:hidden w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 sm:py-4 min-h-[50px] text-left cursor-pointer select-none focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-zinc-400 hover:bg-zinc-50/80 dark:hover:bg-white/[0.02] transition-colors">
                <h3 className="flex items-baseline gap-2.5 sm:gap-3 min-w-0 flex-1 m-0">
                  <span className="text-xs font-semibold text-zinc-400 dark:text-zinc-500 tabular-nums shrink-0">
                    {numLabel}.
                  </span>
                  <span className="text-[13.5px] xs:text-[14px] sm:text-[15px] font-semibold text-zinc-900 dark:text-zinc-100 leading-snug break-words">
                    {cleanFaqQuestion(faq.question)}
                  </span>
                </h3>

                <ChevronDown
                  aria-hidden="true"
                  className="w-4 h-4 text-zinc-400 dark:text-zinc-500 shrink-0 group-open:rotate-180 group-open:text-zinc-700 dark:group-open:text-zinc-200 transition-transform duration-200"
                />
              </summary>

              <div className="px-4 sm:px-5 pb-4 pt-0.5 sm:pl-[46px] text-[13.5px] sm:text-[14.5px] text-zinc-600 dark:text-zinc-300 leading-relaxed select-text">
                <div
                  className="rich-html-boundary open-page-body prose prose-zinc dark:prose-invert prose-sm sm:prose-base max-w-none w-full break-words whitespace-normal text-[13.5px] sm:text-[14.5px]"
                  dangerouslySetInnerHTML={{ __html: safeHtml(faq.answer) }}
                />
              </div>
            </details>
          );
        })}
      </div>
    </section>
  );
});

export default HomeFaqSection;
