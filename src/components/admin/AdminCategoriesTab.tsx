import React, { useState, useMemo } from 'react';
import {
  LayoutDashboard,
  Trash2,
  Save,
  ChevronDown,
  ChevronUp,
  ArrowUp,
  ArrowDown,
  Globe,
  CheckCircle2,
  AlertCircle,
  Plus,
  FolderOpen,
  FileText
} from 'lucide-react';
import { CategoryMetadata } from '../../types';
import {
  categoryToSlug,
  isSpecialCategoryTab,
  appMatchesCategory,
  HOMEPAGE_APP_LIMIT
} from '../../lib/seoUtils';

interface AdminCategoriesTabProps {
  categoriesList: string[];
  setCategoriesList?: (cats: string[]) => void;
  categoryMetadata?: Record<string, CategoryMetadata>;
  onCategoryMetaChange?: (cat: string, field: keyof CategoryMetadata, value: string) => void;
  onMoveCategory?: (index: number, direction: 'up' | 'down') => void;
  appsList?: any[];
  settings?: any;
  onSaveHubSeo?: (data: { categories_meta_title: string; categories_meta_description: string }) => void;
  newCatInput: string;
  setNewCatInput: (val: string) => void;
  handleAddCategory?: () => void;
  addCategory?: () => void;
  handleRemoveCategory?: (cat: string) => void;
  removeCategory?: (cat: string) => void;
  handleSaveCategories: (e: React.FormEvent, extra?: { categories_meta_title?: string; categories_meta_description?: string }) => void;
  saving: boolean;
}

export const AdminCategoriesTab = React.memo(({
  categoriesList,
  categoryMetadata = {},
  onCategoryMetaChange,
  onMoveCategory,
  appsList = [],
  settings,
  newCatInput,
  setNewCatInput,
  handleAddCategory,
  addCategory,
  handleRemoveCategory,
  removeCategory,
  handleSaveCategories,
  saving
}: AdminCategoriesTabProps) => {
  const onAdd = handleAddCategory || addCategory || (() => {});
  const onRemove = handleRemoveCategory || removeCategory || (() => {});

  const [expandedCat, setExpandedCat] = useState<string | null>(null);
  const [showHubSeo, setShowHubSeo] = useState(false);
  const [hubMetaTitle, setHubMetaTitle] = useState<string>(() => settings?.categories_meta_title || '');
  const [hubMetaDesc, setHubMetaDesc] = useState<string>(() => settings?.categories_meta_description || '');

  React.useEffect(() => {
    if (settings?.categories_meta_title !== undefined) {
      setHubMetaTitle(settings.categories_meta_title || '');
    }
    if (settings?.categories_meta_description !== undefined) {
      setHubMetaDesc(settings.categories_meta_description || '');
    }
  }, [settings?.categories_meta_title, settings?.categories_meta_description]);

  const publicApps = useMemo(
    () => (Array.isArray(appsList) ? appsList.filter((a: any) => a && a.sync_to_public !== false) : []),
    [appsList]
  );

  const appCountsBySlug = useMemo(() => {
    const counts = new Map<string, number>();
    for (const cat of categoriesList) {
      const slug = categoryToSlug(cat);
      if (!slug || isSpecialCategoryTab(cat)) continue;
      let count = 0;
      for (const app of publicApps) {
        if (appMatchesCategory(app, cat)) count++;
      }
      counts.set(slug, count);
    }
    return counts;
  }, [categoriesList, publicApps]);

  const getMetaForCategory = (cat: string): CategoryMetadata => {
    const slug = categoryToSlug(cat);
    return (
      categoryMetadata[slug] ||
      categoryMetadata[cat] ||
      categoryMetadata[cat.toLowerCase()] ||
      {}
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    handleSaveCategories(e, {
      categories_meta_title: hubMetaTitle.trim(),
      categories_meta_description: hubMetaDesc.trim()
    });
  };

  return (
    <div className="animate-fade-in space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-black/10 dark:border-white/10 shadow-sm">
        <div>
          <h2 className="text-lg sm:text-xl font-bold dark:text-white flex items-center gap-2">
            <LayoutDashboard className="w-5 h-5 text-blue-500 shrink-0" />
            Manage Categories &amp; Category SEO
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Configure each category&apos;s meta title, meta description, heading, and page explanation. Homepage &ldquo;All Apps&rdquo; displays up to the top {HOMEPAGE_APP_LIMIT} apps; remaining apps are discovered via these category pages.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <FolderOpen className="w-3.5 h-3.5 text-blue-500" />
            {categoriesList.length} tabs • {publicApps.length} live apps
          </span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Add New Category Bar */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
          <label className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-2">
            Add New Category
          </label>
          <div className="flex gap-2.5">
            <input
              type="text"
              value={newCatInput}
              onChange={(e) => setNewCatInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && newCatInput.trim()) {
                  e.preventDefault();
                  onAdd();
                }
              }}
              className="flex-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
              placeholder="Enter category name (e.g., Yono Apps, Card Games)"
            />
            <button
              type="button"
              onClick={onAdd}
              className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-sm rounded-xl transition-colors border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
          </div>
        </div>

        {/* All Categories Hub (/categories) SEO Box */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
          <button
            type="button"
            onClick={() => setShowHubSeo((v) => !v)}
            className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                <Globe className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>All Categories Directory Page SEO</span>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">/categories</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  Meta title &amp; description for the main categories hub page
                </p>
              </div>
            </div>
            {showHubSeo ? (
              <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
            )}
          </button>

          {showHubSeo && (
            <div className="px-5 pb-5 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Categories Hub Meta Title
                  </label>
                  <span className={`text-[11px] tabular-nums ${hubMetaTitle.length > 65 ? 'text-amber-600 dark:text-amber-400 font-semibold' : 'text-slate-400'}`}>
                    {hubMetaTitle.length}/60
                  </span>
                </div>
                <input
                  type="text"
                  value={hubMetaTitle}
                  onChange={(e) => setHubMetaTitle(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                  placeholder="Enter meta title for /categories"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Categories Hub Meta Description
                  </label>
                  <span className={`text-[11px] tabular-nums ${hubMetaDesc.length > 165 ? 'text-amber-600 dark:text-amber-400 font-semibold' : 'text-slate-400'}`}>
                    {hubMetaDesc.length}/160
                  </span>
                </div>
                <textarea
                  rows={2}
                  value={hubMetaDesc}
                  onChange={(e) => setHubMetaDesc(e.target.value)}
                  className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none resize-y"
                  placeholder="Enter meta description for /categories"
                />
              </div>
            </div>
          )}
        </div>

        {/* Category List & Per-Category SEO Editor */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
              Categories ({categoriesList.length})
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Click any category to edit its SEO &amp; explanation
            </span>
          </div>

          {categoriesList.length === 0 && (
            <p className="text-sm text-slate-500 italic py-4 text-center">
              No categories added yet.
            </p>
          )}

          <div className="space-y-2.5">
            {categoriesList.map((cat: string, index: number) => {
              const isSpecial = isSpecialCategoryTab(cat);
              const slug = categoryToSlug(cat);
              const meta = getMetaForCategory(cat);
              const isExpanded = expandedCat === cat;
              const appCount = isSpecial
                ? (cat.toLowerCase().trim() === 'categories' ? Math.max(0, categoriesList.length - 1) : Math.min(publicApps.length, HOMEPAGE_APP_LIMIT))
                : (appCountsBySlug.get(slug) || 0);

              const hasTitle = Boolean(meta.meta_title && meta.meta_title.trim());
              const hasDesc = Boolean(meta.meta_description && meta.meta_description.trim());
              const hasExplanation = Boolean(meta.description && meta.description.trim());
              const seoComplete = hasTitle && hasDesc;

              return (
                <div
                  key={`${cat}-${index}`}
                  className={`rounded-xl border transition-all ${
                    isExpanded
                      ? 'border-blue-500/60 dark:border-blue-500/50 bg-blue-50/20 dark:bg-blue-950/10'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 p-3 sm:p-3.5">
                    <button
                      type="button"
                      disabled={isSpecial}
                      onClick={() => !isSpecial && setExpandedCat(isExpanded ? null : cat)}
                      className={`flex items-center gap-3 min-w-0 flex-1 text-left ${isSpecial ? 'cursor-default' : 'cursor-pointer'}`}
                    >
                      <span className="w-6 h-6 rounded-lg bg-slate-200/80 dark:bg-slate-700/80 text-slate-600 dark:text-slate-300 text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                            {cat}
                          </span>
                          {isSpecial ? (
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                              Homepage Tab (Top {HOMEPAGE_APP_LIMIT} Apps)
                            </span>
                          ) : (
                            <>
                              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                /category/{slug}
                              </span>
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 tabular-nums">
                                {appCount} {appCount === 1 ? 'app' : 'apps'}
                              </span>
                              {seoComplete ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300">
                                  <CheckCircle2 className="w-3 h-3" />
                                  SEO Ready
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300">
                                  <AlertCircle className="w-3 h-3" />
                                  Add SEO
                                </span>
                              )}
                              {hasExplanation && (
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-md bg-violet-50 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300">
                                  <FileText className="w-3 h-3" />
                                  Guide Added
                                </span>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      {onMoveCategory && (
                        <>
                          <button
                            type="button"
                            onClick={() => onMoveCategory(index, 'up')}
                            disabled={index === 0}
                            title="Move Up"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onMoveCategory(index, 'down')}
                            disabled={index === categoriesList.length - 1}
                            title="Move Down"
                            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-700/60 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      {!isSpecial && (
                        <button
                          type="button"
                          onClick={() => setExpandedCat(isExpanded ? null : cat)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>{isExpanded ? 'Close' : 'SEO'}</span>
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemove(cat)}
                        title={`Remove ${cat}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Expanded Per-Category SEO & Explanation Form */}
                  {!isSpecial && isExpanded && (
                    <div className="px-4 pb-4 pt-3 border-t border-slate-200/80 dark:border-slate-700/80 space-y-4 bg-white dark:bg-slate-900/80 rounded-b-xl">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                              Meta Title
                            </label>
                            <span className={`text-[11px] tabular-nums ${(meta.meta_title || '').length > 65 ? 'text-amber-600 dark:text-amber-400 font-semibold' : 'text-slate-400'}`}>
                              {(meta.meta_title || '').length}/60
                            </span>
                          </div>
                          <input
                            type="text"
                            value={meta.meta_title || ''}
                            onChange={(e) => onCategoryMetaChange?.(cat, 'meta_title', e.target.value)}
                            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                            placeholder={`Custom SEO title for ${cat}`}
                          />
                        </div>

                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                              Category Heading (H1) <span className="font-normal text-slate-400">(optional)</span>
                            </label>
                          </div>
                          <input
                            type="text"
                            value={meta.heading || ''}
                            onChange={(e) => onCategoryMetaChange?.(cat, 'heading', e.target.value)}
                            className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
                            placeholder={cat}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            Meta Description
                          </label>
                          <span className={`text-[11px] tabular-nums ${(meta.meta_description || '').length > 165 ? 'text-amber-600 dark:text-amber-400 font-semibold' : 'text-slate-400'}`}>
                            {(meta.meta_description || '').length}/160
                          </span>
                        </div>
                        <textarea
                          rows={2}
                          value={meta.meta_description || ''}
                          onChange={(e) => onCategoryMetaChange?.(cat, 'meta_description', e.target.value)}
                          className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none resize-y"
                          placeholder={`Search snippet description for /category/${slug}`}
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                            Category Explanation / Description
                          </label>
                          <span className="text-[11px] text-slate-400">
                            Plain text or clean HTML — shown on /category/{slug}
                          </span>
                        </div>
                        <textarea
                          rows={4}
                          value={meta.description || ''}
                          onChange={(e) => onCategoryMetaChange?.(cat, 'description', e.target.value)}
                          className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none resize-y leading-relaxed"
                          placeholder={`Write an explanation or overview about ${cat} apps shown to visitors and search engines...`}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex justify-end pt-4 border-t border-slate-100 dark:border-slate-800">
            <button
              type="submit"
              disabled={saving}
              className="px-7 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl transition-all flex items-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving...' : <><Save className="w-4 h-4" /> Save Categories &amp; SEO</>}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
});

AdminCategoriesTab.displayName = 'AdminCategoriesTab';

export default AdminCategoriesTab;
