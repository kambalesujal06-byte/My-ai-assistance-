import React, { useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  Download,
  FilePlus2,
  History,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { ScriptDashboardFilter, ScriptProject } from '../../types/scriptwriter';
import {
  countWords,
  estimateNarrationSeconds,
  filterScriptProjects,
  formatNarrationDuration,
  formatScriptExportMarkdown,
  SCRIPT_CATEGORIES,
} from '../../utils/scriptLogic';

interface ScriptDashboardViewProps {
  projects: ScriptProject[];
  activeProjectId: string | null;
  filter: ScriptDashboardFilter;
  searchQuery: string;
  onFilterChange: (filter: ScriptDashboardFilter) => void;
  onSearchChange: (query: string) => void;
  onNewScript: () => void;
  onOpenProject: (projectId: string) => void;
  onToggleSaved: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
  onRestoreVersion: (projectId: string, versionId: string) => void;
}

export const ScriptDashboardView: React.FC<ScriptDashboardViewProps> = ({
  projects,
  activeProjectId,
  filter,
  searchQuery,
  onFilterChange,
  onSearchChange,
  onNewScript,
  onOpenProject,
  onToggleSaved,
  onDeleteProject,
  onRestoreVersion,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);

  const filtered = filterScriptProjects(projects, filter, searchQuery);
  const savedCount = projects.filter((p) => p.saved).length;
  const historyCount = projects.filter((p) => p.versions.length > 0).length;

  const handleCopy = async (proj: ScriptProject) => {
    try {
      await navigator.clipboard.writeText(proj.content || '');
      setCopiedId(proj.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleExport = (proj: ScriptProject) => {
    const md = formatScriptExportMarkdown(proj);
    const safeName =
      proj.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'youtube-script';
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const getCategoryLabel = (catId: string) =>
    SCRIPT_CATEGORIES.find((c) => c.id === catId)?.shortLabel || catId;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Scriptwriter Dashboard
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">
            Manage saved scripts, recent drafts, and revision history.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewScript}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-700 dark:bg-teal-600 text-white hover:bg-teal-800 dark:hover:bg-teal-500 text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <FilePlus2 className="w-4 h-4 shrink-0" />
          <span>New Script</span>
        </button>
      </div>

      {/* Filters + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Script project filters"
          className="flex items-center gap-1 p-1 rounded-xl bg-zinc-200/70 dark:bg-zinc-800/80 overflow-x-auto"
        >
          {(
            [
              { id: 'all', label: `My Scripts (${projects.length})` },
              { id: 'saved', label: `Saved (${savedCount})` },
              { id: 'recent', label: 'Recent Projects' },
              { id: 'history', label: `Script History (${historyCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => onFilterChange(tab.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search scripts or topics..."
            aria-label="Search script projects"
            className="w-full min-h-[40px] pl-9 pr-8 py-1.5 rounded-xl bg-white dark:bg-[#191A1E] border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-teal-600 dark:focus:border-teal-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear script search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Project List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-10 text-center space-y-3">
          <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
            {searchQuery
              ? 'No scripts match your search.'
              : filter === 'saved'
                ? 'No saved scripts yet. Bookmark any script to keep it here.'
                : 'No scripts created yet.'}
          </p>
          <button
            type="button"
            onClick={onNewScript}
            className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium hover:bg-zinc-800 dark:hover:bg-zinc-200 cursor-pointer"
          >
            Create First Script
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((proj) => {
            const words = countWords(proj.content);
            const estDur = formatNarrationDuration(estimateNarrationSeconds(proj.content));
            const isSelected = proj.id === activeProjectId;
            const isConfirming = confirmDeleteId === proj.id;
            const isHistoryOpen = expandedHistoryId === proj.id || filter === 'history';

            return (
              <article
                key={proj.id}
                className={`rounded-2xl border p-4 sm:p-5 transition-colors bg-white dark:bg-[#17181C] ${
                  isSelected
                    ? 'border-teal-600/60 dark:border-teal-500/60'
                    : 'border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1.5 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {proj.title}
                      </h3>
                      {proj.saved && (
                        <span className="text-xs font-medium text-teal-700 dark:text-teal-400">
                          · Saved
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                      <span>{getCategoryLabel(proj.inputs.category)}</span>
                      <span aria-hidden="true">·</span>
                      <span>Target {proj.inputs.durationMinutes} min</span>
                      <span aria-hidden="true">·</span>
                      <span>{words} words ({estDur})</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {proj.inputs.targetCountry} ({proj.inputs.audienceAge})
                      </span>
                      {proj.qualityReport && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-zinc-700 dark:text-zinc-300">
                            Quality {proj.qualityReport.overallScore}/100
                          </span>
                        </>
                      )}
                    </div>
                    {proj.content && (
                      <p className="text-sm text-zinc-600 dark:text-zinc-400 line-clamp-2 pt-1">
                        {proj.content}
                      </p>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenProject(proj.id)}
                      aria-label={`Edit script ${proj.title}`}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      <span>Edit Script</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleSaved(proj.id)}
                      aria-label={`${proj.saved ? 'Remove from saved' : 'Save script'} ${proj.title}`}
                      aria-pressed={proj.saved}
                      className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                        proj.saved
                          ? 'border-teal-600/40 dark:border-teal-500/40 bg-teal-50/70 dark:bg-teal-950/30 text-teal-800 dark:text-teal-300'
                          : 'border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {proj.saved ? (
                        <BookmarkCheck className="w-3.5 h-3.5" />
                      ) : (
                        <Bookmark className="w-3.5 h-3.5" />
                      )}
                      <span>{proj.saved ? 'Saved' : 'Save'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopy(proj)}
                      disabled={!proj.content}
                      aria-label={`Copy script ${proj.title}`}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      {copiedId === proj.id ? (
                        <Check className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>{copiedId === proj.id ? 'Copied' : 'Copy'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleExport(proj)}
                      disabled={!proj.content}
                      aria-label={`Export script ${proj.title}`}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export</span>
                    </button>

                    {proj.versions.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedHistoryId(isHistoryOpen ? null : proj.id)
                        }
                        aria-label={`Toggle history for ${proj.title}`}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <History className="w-3.5 h-3.5" />
                        <span>{proj.versions.length}</span>
                      </button>
                    )}

                    {isConfirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            onDeleteProject(proj.id);
                          }}
                          aria-label={`Confirm delete script ${proj.title}`}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-medium hover:bg-red-700 cursor-pointer"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-xs font-medium cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(proj.id)}
                        aria-label={`Delete script ${proj.title}`}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span className="sr-only sm:not-sr-only">Delete</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Version History Drawer inside card */}
                {isHistoryOpen && proj.versions.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-zinc-200/80 dark:border-zinc-800 space-y-2">
                    <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                      Revision History
                    </p>
                    <div className="space-y-1.5">
                      {[...proj.versions].reverse().map((ver) => (
                        <div
                          key={ver.id}
                          className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-800/80 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-medium text-zinc-900 dark:text-zinc-100">
                              {ver.label}
                            </span>
                            <span className="text-zinc-500 dark:text-zinc-400 ml-2 tabular-nums">
                              {countWords(ver.content)} words ·{' '}
                              {new Date(ver.createdAt).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              onRestoreVersion(proj.id, ver.id);
                              onOpenProject(proj.id);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-700 font-medium cursor-pointer shrink-0"
                          >
                            Restore
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
