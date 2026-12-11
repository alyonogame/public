import { Search } from 'lucide-react';
import { AppListItem } from '../../PlayStoreUI';

interface HomeSearchResultsProps {
  searchTerm: string;
  filteredApps: any[];
  visibleCount: number;
  onClearSearch: () => void;
}

export default function HomeSearchResults({
  searchTerm,
  filteredApps,
  visibleCount,
  onClearSearch
}: HomeSearchResultsProps) {
  if (!searchTerm) return null;

  return (
    <div className="px-0 sm:px-1 mb-4">
      <div className="flex items-center justify-between gap-2 bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3.5 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-3">
        <span className="flex items-center gap-2 min-w-0 truncate">
          <Search className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 shrink-0" />
          <span className="truncate">Results for <strong className="text-zinc-900 dark:text-zinc-100">"{searchTerm}"</strong> <span className="text-zinc-500 dark:text-zinc-400 tabular-nums">({filteredApps.length})</span></span>
        </span>
        <button
          type="button"
          onClick={onClearSearch}
          className="min-h-[34px] px-3 py-1 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 font-medium text-xs cursor-pointer shrink-0 transition-colors"
        >
          Clear
        </button>
      </div>
      <div className="space-y-1.5">
        {filteredApps.length === 0 ? (
          <div className="py-12 px-4 text-center text-zinc-500 dark:text-zinc-400 bg-zinc-50/70 dark:bg-zinc-900/40 rounded-xl border border-zinc-200 dark:border-zinc-800">
            <Search className="w-8 h-8 text-zinc-300 dark:text-zinc-600 mx-auto mb-2.5" />
            <p className="text-sm sm:text-base font-semibold text-zinc-800 dark:text-zinc-200">No applications matched "{searchTerm}"</p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">Try checking for typos or searching a broader keyword</p>
          </div>
        ) : (
          filteredApps.slice(0, visibleCount).map((app, index) => (
            <AppListItem key={`${app.id}-${index}`} app={app} index={index + 1} />
          ))
        )}
      </div>
    </div>
  );
}
