import React from 'react';
import { ShieldAlert, Info, Lightbulb } from 'lucide-react';

interface AppSafetyBoxesProps {
  app: {
    red_box_msg?: string;
    yellow_box_msg?: string;
    idea_box_msg?: string;
  };
}

export function AppSafetyBoxes({ app }: AppSafetyBoxesProps) {
  const hasRed = app.red_box_msg && app.red_box_msg.trim() !== '.' && app.red_box_msg.trim() !== '';
  const hasYellow = app.yellow_box_msg && app.yellow_box_msg.trim() !== '.' && app.yellow_box_msg.trim() !== '';
  const hasIdea = app.idea_box_msg && app.idea_box_msg.trim() !== '.' && app.idea_box_msg.trim() !== '';

  if (!hasRed && !hasYellow && !hasIdea) return null;

  return (
    <div className="px-0 sm:px-4 md:px-6 space-y-2.5 mb-6 w-full">
      {hasRed && (
        <div className="bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200/80 dark:border-rose-900/60 px-4 py-3.5 rounded-xl flex items-start gap-3">
          <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-[13.5px] sm:text-sm font-medium text-rose-900 dark:text-rose-200 leading-relaxed">
            {app.red_box_msg}
          </div>
        </div>
      )}
      
      {hasYellow && (
        <div className="bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-900/60 px-4 py-3.5 rounded-xl flex items-start gap-3">
          <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-[13.5px] sm:text-sm font-medium text-amber-900 dark:text-amber-200 leading-relaxed">
            {app.yellow_box_msg}
          </div>
        </div>
      )}

      {hasIdea && (
        <div className="bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 px-4 py-3.5 rounded-xl flex items-start gap-3">
          <Lightbulb className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-[13.5px] sm:text-sm font-medium text-zinc-700 dark:text-zinc-300 leading-relaxed">
            {app.idea_box_msg}
          </div>
        </div>
      )}
    </div>
  );
}

export default AppSafetyBoxes;
