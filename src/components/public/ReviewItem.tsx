import React from 'react';
import { Star, ThumbsUp, Flag, ChevronDown, ChevronUp } from 'lucide-react';
import { formatReviewDate } from '../../lib/communityFirebase';

export interface Review {
  id: string;
  app_id: string;
  username: string;
  rating: number;
  comment: string;
  created_at: string;
  helpful_count: number;
  source?: 'google' | 'community' | string;
  isPinned?: boolean;
  reported?: boolean;
  report_count?: number;
  adminReply?: {
    text: string;
    author: string;
    timestamp: string;
  } | null;
}

const AVATAR_COLORS = [
  'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-200 border border-zinc-200/80 dark:border-zinc-700',
  'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700',
  'bg-stone-100 dark:bg-stone-800/80 text-stone-700 dark:text-stone-200 border border-stone-200/80 dark:border-stone-700',
  'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/70',
];

export const getAvatarStyle = (name: string): string => {
  const index = name ? name.toLowerCase().charCodeAt(0) % AVATAR_COLORS.length : 0;
  return AVATAR_COLORS[index];
};

interface ReviewItemProps {
  rev: Review;
  isReported: boolean;
  isExpanded: boolean;
  isVoted: boolean;
  onToggleExpand: (id: string) => void;
  onHelpfulVote: (id: string) => void;
  onReport: (id: string) => void;
}

export function ReviewItem({
  rev,
  isReported,
  isExpanded,
  isVoted,
  onToggleExpand,
  onHelpfulVote,
  onReport,
}: ReviewItemProps) {
  const commentText = (rev.comment && rev.comment.trim()) 
    ? rev.comment.trim() 
    : ((rev as any).reviewText && (rev as any).reviewText.trim() ? (rev as any).reviewText.trim() : '');
  const username = (rev.username && rev.username.trim() && rev.username.toLowerCase() !== 'player') 
    ? rev.username.trim() 
    : ((rev as any).userName && (rev as any).userName.trim() ? (rev as any).userName.trim() : (rev.username || 'Player'));
  const isLong = commentText.length > 150;
  const displayedComment = isLong && !isExpanded 
    ? `${commentText.substring(0, 150)}...` 
    : commentText;

  return (
    <div
      className={`cv-auto p-4 sm:p-5 border rounded-xl flex gap-3 sm:gap-3.5 transition-colors text-left ${
        isReported || rev.reported
          ? 'bg-rose-50/40 dark:bg-rose-950/20 border-rose-200/80 dark:border-rose-900/50 opacity-90'
          : 'bg-white dark:bg-zinc-900/40 border-zinc-200 dark:border-zinc-800'
      }`}
    >
      {/* Avatar */}
      <div aria-hidden="true" className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full font-semibold text-xs sm:text-sm flex items-center justify-center shrink-0 uppercase ${getAvatarStyle(username)}`}>
        {username ? username.charAt(0).toUpperCase() : 'P'}
      </div>

      {/* Content column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <div className="flex items-baseline justify-between gap-3 mb-1">
          <div className="flex items-baseline gap-1.5 min-w-0 flex-wrap">
            <span className="font-semibold text-sm text-zinc-900 dark:text-zinc-100 truncate">
              {username}
            </span>
            {rev.isPinned && (
              <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400 shrink-0 select-none">
                · Pinned
              </span>
            )}
            {(isReported || rev.reported) && (
              <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400 shrink-0 select-none">
                · Flagged
              </span>
            )}
          </div>
          <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 shrink-0 tabular-nums">
            {formatReviewDate(rev.created_at || (rev as any).timestamp)}
          </span>
        </div>

        {/* Stars */}
        <div
          role="img"
          aria-label={`Rated ${rev.rating} out of 5 stars`}
          className="flex items-center gap-0.5 mb-2.5 text-amber-400"
        >
          {[1, 2, 3, 4, 5].map((s) => (
            <Star 
              key={`star-${rev.id}-${s}`} 
              aria-hidden="true"
              className={`w-3.5 h-3.5 ${s <= rev.rating ? 'fill-amber-400 text-amber-400' : 'text-zinc-300 dark:text-zinc-700'}`} 
            />
          ))}
        </div>

        {/* Expandable Review Text */}
        <div 
          className="text-[13.5px] sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed break-words whitespace-pre-wrap flex flex-col relative select-text"
        >
          <p>{displayedComment}</p>
          
          {isLong && (
            <button
              type="button"
              onClick={() => onToggleExpand(rev.id)}
              aria-expanded={isExpanded}
              aria-label={isExpanded ? 'Show less review text' : `Read full review by ${rev.username || 'user'}`}
              className="self-start inline-flex items-center gap-1 min-h-[40px] sm:min-h-[34px] px-2 -ml-2 text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-950 dark:hover:text-white mt-0.5 cursor-pointer transition-colors select-none rounded-lg"
            >
              <span>{isExpanded ? 'Show less' : 'Read more'}</span>
              {isExpanded ? <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" /> : <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />}
            </button>
          )}

          {rev.adminReply && rev.adminReply.text && (
            <div className="mt-3 p-3.5 bg-zinc-50 dark:bg-zinc-900/70 rounded-xl border border-zinc-200 dark:border-zinc-800 text-xs sm:text-[13px] text-zinc-700 dark:text-zinc-300">
              <div className="flex items-baseline justify-between gap-2 mb-1">
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                  {rev.adminReply.author || 'Developer Response'}
                </span>
                {rev.adminReply.timestamp && (
                  <span className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {formatReviewDate(rev.adminReply.timestamp)}
                  </span>
                )}
              </div>
              <p className="leading-relaxed whitespace-pre-wrap">{rev.adminReply.text}</p>
            </div>
          )}
        </div>

        {/* Footer Help voting Panel */}
        <div className="flex flex-wrap items-center gap-2 xs:gap-3 mt-3 pt-3 border-t border-zinc-100 dark:border-zinc-800/80">
          <span className="text-xs text-zinc-500 dark:text-zinc-400 hidden xs:inline">
            Was this helpful?
          </span>
          <button
            type="button"
            onClick={() => onHelpfulVote(rev.id)}
            disabled={isVoted}
            aria-pressed={isVoted}
            aria-label={`Vote helpful for review by ${rev.username || 'user'}`}
            className={`flex items-center gap-1.5 min-h-[40px] sm:min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-lg border tabular-nums transition-colors ${
              isVoted
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 cursor-default'
                : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 cursor-pointer'
            }`}
          >
            <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Helpful {rev.helpful_count > 0 && `(${rev.helpful_count})`}</span>
          </button>

          <button
            type="button"
            onClick={() => onReport(rev.id)}
            disabled={isReported || rev.reported}
            aria-label={`Report review by ${rev.username || 'user'}`}
            className={`flex items-center gap-1.5 min-h-[40px] sm:min-h-[34px] px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ml-auto ${
              isReported || rev.reported
                ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 cursor-default'
                : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 hover:border-rose-200 dark:hover:border-rose-900/60 hover:text-rose-600 dark:hover:text-rose-400 text-zinc-600 dark:text-zinc-400 cursor-pointer'
            }`}
          >
            <Flag className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isReported || rev.reported ? 'Reported' : 'Report'}</span>
          </button>
        </div>

      </div>
    </div>
  );
}

export default ReviewItem;
