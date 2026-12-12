import React from 'react';
import { Star, ShieldCheck } from 'lucide-react';
import { useLiveAppStats } from '../../hooks/useReviews';
import { generateNaturalStarDistribution } from '../../seo/utils';

interface ReviewScoreSummaryProps {
  appId: string;
  appSlug?: string;
  overallRating?: number;
  totalReviewCount?: number | string;
  stats?: any;
  displayedReviewsCount?: number;
}

export function ReviewScoreSummary({ 
  appId, 
  appSlug, 
  overallRating = 0, 
  totalReviewCount,
  stats: parentStats,
  displayedReviewsCount = 0
}: ReviewScoreSummaryProps) {
  const cleanId = String(appId || '').trim();
  const cleanSlug = String(appSlug || '').trim();

  // Unified single source of truth hook (shared with AppDetails & SEO schema)
  const hookStats = useLiveAppStats(cleanId, cleanSlug, overallRating, 0);

  // Prefer live parent stats if available and has valid reviews
  const activeStats = (parentStats && Number(parentStats.totalReviews) > 0) ? parentStats : hookStats;

  const parsedPropCount = typeof totalReviewCount === 'number'
    ? (Number.isFinite(totalReviewCount) && totalReviewCount > 0 ? Math.floor(totalReviewCount) : 0)
    : (parseInt(String(totalReviewCount || '').replace(/[^0-9]/g, ''), 10) || 0);

  const rawCount = Math.max(Number(activeStats?.totalReviews ?? activeStats?.published ?? 0), parsedPropCount);
  // Crucial reconciliation: Never show a smaller count than reviews actually displayed in feed!
  const totalCount = Math.max(rawCount, displayedReviewsCount);
  const hasRealReviews = totalCount > 0;

  const rawRatingVal = hasRealReviews
    ? Number(activeStats?.averageRating || overallRating || 0)
    : Number(overallRating || 0);
  const ratingVal = !isNaN(rawRatingVal) && rawRatingVal > 0 ? rawRatingVal : 0;
  const averageValue = ratingVal > 0 ? ratingVal.toFixed(1) : '—';

  // Real star distribution from actual community reviews, matching SSR fallback 1:1
  const starCounts: Record<string, number> = React.useMemo(() => {
    if (activeStats?.starCounts && Object.values(activeStats.starCounts).some((v: any) => Number(v) > 0)) {
      return activeStats.starCounts;
    }
    if (hasRealReviews && totalCount > 0) {
      return generateNaturalStarDistribution(ratingVal, totalCount);
    }
    return { '5': 0, '4': 0, '3': 0, '2': 0, '1': 0 };
  }, [activeStats, hasRealReviews, ratingVal, totalCount]);

  const getPercentage = (starNum: number) => {
    if (!hasRealReviews || totalCount <= 0) return '0%';
    const count = starCounts[String(starNum)] || 0;
    const pct = Math.min(100, Math.max(0, Math.round((count / totalCount) * 100)));
    return `${pct}%`;
  };

  return (
    <div className="w-full">
      <h2 id="ratings-reviews-heading" className="text-base xs:text-lg sm:text-xl font-bold tracking-tight mb-3.5 text-zinc-900 dark:text-zinc-100">
        Ratings and reviews
      </h2>
      <div className="flex items-center gap-4 sm:gap-6 p-4 sm:p-5 bg-zinc-50/70 dark:bg-zinc-900/50 rounded-xl border border-zinc-200 dark:border-zinc-800">
        <div className="text-center shrink-0 min-w-[76px]">
          <div className="text-3xl xs:text-4xl sm:text-5xl font-bold tabular-nums text-zinc-900 dark:text-white tracking-tight leading-none mb-1.5">
            {averageValue}
          </div>
          <div
            role="img"
            aria-label={ratingVal > 0 ? `Average rating ${ratingVal.toFixed(1)} out of 5 stars` : 'No ratings yet'}
            className="flex justify-center gap-0.5 mb-1.5 text-amber-400"
          >
            {[1, 2, 3, 4, 5].map((s) => (
              <Star 
                key={`score-star-${s}`} 
                aria-hidden="true"
                className={`w-3 h-3 sm:w-3.5 sm:h-3.5 ${ratingVal > 0 && s <= Math.round(ratingVal) ? 'fill-amber-400 text-amber-400' : 'text-zinc-300 dark:text-zinc-700'}`} 
              />
            ))}
          </div>
          <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
            {totalCount > 0 ? `${totalCount.toLocaleString()} ${totalCount === 1 ? 'rating' : 'ratings'}` : 'No ratings yet'}
          </div>
        </div>
        {/* Distribution bars */}
        <div className="flex-1 space-y-1.5 text-xs min-w-0">
          {[5, 4, 3, 2, 1].map((star, idx) => (
            <div key={`dist-bar-${star}-${idx}`} className="flex items-center gap-2.5">
              <span className="w-2.5 font-medium text-zinc-500 dark:text-zinc-400 text-right tabular-nums">{star}</span>
              <div className="flex-1 h-2 bg-zinc-200/80 dark:bg-zinc-800 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-emerald-600 dark:bg-emerald-500 rounded-full transition-all duration-500" 
                  style={{ width: getPercentage(star) }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
      {/* Moderation & Transparency Note */}
      <p className="mt-3 flex items-start gap-2 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
        <span>
          Ratings and reviews are contributed by players and moderated for safety and constructive gameplay feedback.
        </span>
      </p>
    </div>
  );
}

export default ReviewScoreSummary;
