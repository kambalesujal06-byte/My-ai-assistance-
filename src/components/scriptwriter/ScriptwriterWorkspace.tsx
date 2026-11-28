import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  Check,
  Copy,
  Download,
  Film,
  GitCompare,
  LayoutDashboard,
  PenTool,
  ShieldCheck,
  Sparkles,
  Square,
  Tag,
  Wand2,
} from 'lucide-react';
import type { ModelId } from '../../types/chat';
import type { ResponseProviderMeta, RoutingMode } from '../../types/models';
import type {
  QualityReport,
  ScenePromptItem,
  ScriptCategory,
  ScriptDashboardFilter,
  ScriptEditAction,
  ScriptInputs,
  ScriptProject,
  YouTubeSeoData,
} from '../../types/scriptwriter';
import {
  AUDIENCE_AGE_OPTIONS,
  countWords,
  createDefaultScriptInputs,
  createScriptProject,
  DURATION_OPTIONS,
  estimateNarrationSeconds,
  formatNarrationDuration,
  formatScriptExportMarkdown,
  getTargetWordRange,
  recordScriptRevision,
  SCRIPT_CATEGORIES,
  SCRIPT_EDIT_TOOLS,
  SCRIPT_LANGUAGES,
  STORY_FORMATS,
  TARGET_COUNTRIES,
  USA_CREATOR_PRESETS,
  validateScriptInputs,
  WRITING_STYLES,
} from '../../utils/scriptLogic';
import { generateId } from '../../utils/chatLogic';
import { ScriptDashboardView } from './ScriptDashboardView';
import {
  CompareVersionsPanel,
  QualityPanel,
  ScenesPanel,
  SeoPanel,
} from './ScriptResultsPanels';

type WorkspaceTab = 'editor' | 'dashboard' | 'quality' | 'scenes' | 'seo' | 'compare';

interface ScriptwriterWorkspaceProps {
  projects: ScriptProject[];
  activeProjectId: string | null;
  dashboardFilter: ScriptDashboardFilter;
  model: ModelId;
  routingMode?: RoutingMode;
  manualSlotId?: string;
  onRouterUsed?: () => void;
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  onDashboardFilterChange: (filter: ScriptDashboardFilter) => void;
  onSelectProject: (id: string | null) => void;
  onUpsertProject: (project: ScriptProject) => void;
  onDeleteProject: (id: string) => void;
  newScriptNonce?: number;
}

export type ScriptwriterTab = WorkspaceTab;

export const ScriptwriterWorkspace: React.FC<ScriptwriterWorkspaceProps> = ({
  projects,
  activeProjectId,
  dashboardFilter,
  model,
  routingMode = 'auto',
  manualSlotId = 'slot-1',
  onRouterUsed,
  activeTab,
  onTabChange,
  onDashboardFilterChange,
  onSelectProject,
  onUpsertProject,
  onDeleteProject,
  newScriptNonce = 0,
}) => {
  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? null,
    [projects, activeProjectId]
  );

  const [inputs, setInputs] = useState<ScriptInputs>(() =>
    activeProject ? { ...activeProject.inputs } : createDefaultScriptInputs()
  );
  const [titleDraft, setTitleDraft] = useState<string>(
    activeProject?.title || 'Untitled YouTube Script'
  );
  const [contentDraft, setContentDraft] = useState<string>(activeProject?.content || '');

  const [autoQualityRefine, setAutoQualityRefine] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isQualityLoading, setIsQualityLoading] = useState(false);
  const [isScenesLoading, setIsScenesLoading] = useState(false);
  const [isSeoLoading, setIsSeoLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [lastProviderMeta, setLastProviderMeta] = useState<ResponseProviderMeta | null>(null);

  const [copiedScript, setCopiedScript] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [selectionRange, setSelectionRange] = useState<{ start: number; end: number }>({
    start: 0,
    end: 0,
  });

  // Contextual edit sub-inputs
  const [pendingLanguageEdit, setPendingLanguageEdit] = useState(false);
  const [targetEditLanguage, setTargetEditLanguage] = useState('Spanish');
  const [pendingToneEdit, setPendingToneEdit] = useState(false);
  const [targetEditTone, setTargetEditTone] = useState('Cinematic & Suspenseful');

  const abortRef = useRef<AbortController | null>(null);
  const editorRef = useRef<HTMLTextAreaElement>(null);

  // Sync local editor draft when activeProjectId changes
  useEffect(() => {
    if (activeProject) {
      setInputs({ ...activeProject.inputs });
      setTitleDraft(activeProject.title);
      setContentDraft(activeProject.content);
    } else {
      setInputs(createDefaultScriptInputs());
      setTitleDraft('Untitled YouTube Script');
      setContentDraft('');
    }
    setErrorMsg(null);
    setStatusNotice(null);
  }, [activeProjectId, newScriptNonce]);

  const wordCount = useMemo(() => countWords(contentDraft), [contentDraft]);
  const narrationDuration = useMemo(
    () => formatNarrationDuration(estimateNarrationSeconds(contentDraft)),
    [contentDraft]
  );
  const targetRange = useMemo(
    () => getTargetWordRange(inputs.durationMinutes),
    [inputs.durationMinutes]
  );

  const ensureProject = (initialContent = contentDraft): ScriptProject => {
    if (activeProject) {
      return {
        ...activeProject,
        title: titleDraft.trim() || activeProject.title,
        inputs: { ...inputs },
        content: initialContent,
      };
    }
    const created = createScriptProject(inputs, initialContent, titleDraft);
    onSelectProject(created.id);
    return created;
  };

  const handleSaveManualEdits = (toggleBookmark = false) => {
    const base = ensureProject(contentDraft);
    const nextSaved = toggleBookmark ? !base.saved : true;
    const updated: ScriptProject = {
      ...base,
      title:
        titleDraft.trim() && titleDraft !== 'Untitled YouTube Script'
          ? titleDraft.trim()
          : inputs.topic.trim() || base.title,
      inputs: { ...inputs },
      content: contentDraft,
      originalContent: base.originalContent || contentDraft,
      saved: nextSaved,
      updatedAt: Date.now(),
    };
    setTitleDraft(updated.title);
    onUpsertProject(updated);
    setStatusNotice(nextSaved ? 'Script saved to Saved Scripts.' : 'Removed from Saved Scripts.');
    setTimeout(() => setStatusNotice(null), 2500);
  };

  const handleNewScript = () => {
    if (isStreaming) {
      abortRef.current?.abort();
    }
    onSelectProject(null);
    setInputs(createDefaultScriptInputs());
    setTitleDraft('Untitled YouTube Script');
    setContentDraft('');
    setErrorMsg(null);
    setStatusNotice(null);
    onTabChange('editor');
  };

  const handleApplyPreset = (presetInputs: Partial<ScriptInputs>) => {
    setInputs((prev) => ({
      ...prev,
      ...presetInputs,
    }));
  };

  const streamSseText = async (
    url: string,
    payload: Record<string, unknown>,
    onDelta: (accumulated: string) => void
  ): Promise<string> => {
    const controller = new AbortController();
    abortRef.current = controller;
    setIsStreaming(true);

    let accumulated = '';
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!res.ok) {
        let msg = `Request failed (${res.status})`;
        try {
          const j = await res.json();
          if (j?.error) msg = j.error;
        } catch {
          // ignore
        }
        throw new Error(msg);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error('Streaming response unavailable.');

      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data:')) continue;
          const jsonStr = line.slice(5).trim();
          if (!jsonStr) continue;
          let evt: {
            type?: string;
            text?: string;
            meta?: ResponseProviderMeta;
            error?: string;
          };
          try {
            evt = JSON.parse(jsonStr);
          } catch {
            continue;
          }
          if (evt.type === 'provider' && evt.meta) {
            setLastProviderMeta(evt.meta);
          } else if (evt.type === 'chunk' && typeof evt.text === 'string') {
            accumulated += evt.text;
            onDelta(accumulated);
          } else if (evt.type === 'error') {
            throw new Error(evt.error || 'Generation failed.');
          }
        }
      }
      onRouterUsed?.();
      return accumulated;
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  const runQualityCheckForProject = async (
    proj: ScriptProject,
    autoRevise: boolean
  ) => {
    if (!proj.content.trim()) {
      setErrorMsg('Generate or enter a script before running a quality check.');
      return;
    }
    setIsQualityLoading(true);
    setErrorMsg(null);

    try {
      const res = await fetch('/api/scriptwriter/quality', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          script: proj.content,
          inputs: proj.inputs,
          autoRevise,
          routingMode,
          manualSlotId,
          model,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Quality evaluation failed.');
      }
      if (data?.providerMeta) {
        setLastProviderMeta(data.providerMeta as ResponseProviderMeta);
        onRouterUsed?.();
      }

      const report = data.report as QualityReport;
      let nextProj: ScriptProject = {
        ...proj,
        qualityReport: report,
        updatedAt: Date.now(),
      };

      if (typeof data.revisedScript === 'string' && data.revisedScript.trim()) {
        nextProj = recordScriptRevision(
          nextProj,
          data.revisedScript.trim(),
          `Quality Auto-Refine (${report.overallScore}/100)`
        );
        setContentDraft(nextProj.content);
        setStatusNotice(
          `Quality score: ${report.overallScore}/100 — weak areas auto-refined (original preserved in Compare).`
        );
      } else {
        setStatusNotice(`Quality evaluation complete: ${report.overallScore}/100.`);
      }

      onUpsertProject(nextProj);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Quality check failed.');
    } finally {
      setIsQualityLoading(false);
    }
  };

  const handleGenerateScript = async () => {
    setErrorMsg(null);
    setStatusNotice(null);

    const check = validateScriptInputs(inputs);
    if (!check.valid) {
      setErrorMsg(check.error || 'Please check your script inputs.');
      return;
    }

    const derivedTitle =
      titleDraft.trim() && titleDraft !== 'Untitled YouTube Script'
        ? titleDraft.trim()
        : inputs.topic.trim().slice(0, 64);

    const baseProject = activeProject
      ? {
          ...activeProject,
          title: derivedTitle,
          inputs: { ...inputs },
        }
      : createScriptProject(inputs, '', derivedTitle);

    if (!activeProject) {
      onSelectProject(baseProject.id);
    }
    setTitleDraft(baseProject.title);
    onUpsertProject(baseProject);

    try {
      const generated = await streamSseText(
        '/api/scriptwriter/generate',
        { inputs, model, routingMode, manualSlotId },
        (acc) => {
          setContentDraft(acc);
        }
      );

      if (!generated.trim()) return;

      const trimmed = generated.trim();
      setContentDraft(trimmed);
      const updatedProj: ScriptProject = {
        ...baseProject,
        content: trimmed,
        originalContent: trimmed,
        updatedAt: Date.now(),
        versions: [
          ...baseProject.versions,
          {
            id: generateId('ver'),
            label: 'Initial Generated Draft',
            content: trimmed,
            createdAt: Date.now(),
          },
        ].slice(-25),
      };
      onUpsertProject(updatedProj);

      if (autoQualityRefine) {
        await runQualityCheckForProject(updatedProj, true);
      }
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      if (!isAbort) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to generate script.');
      }
    }
  };

  const handleEditTool = async (
    action: ScriptEditAction,
    extra?: { targetLanguage?: string; targetTone?: string }
  ) => {
    if (!contentDraft.trim()) {
      setErrorMsg('Write or generate a script before applying editing tools.');
      return;
    }
    setErrorMsg(null);
    setStatusNotice(null);

    const selectedText =
      action === 'rewrite_selection'
        ? contentDraft.slice(selectionRange.start, selectionRange.end)
        : '';

    if (action === 'rewrite_selection' && !selectedText.trim()) {
      setErrorMsg('Highlight a paragraph inside the script editor first, then click Rewrite Selected Paragraph.');
      return;
    }

    const base = ensureProject(contentDraft);
    const prevContent = contentDraft;
    const toolLabel =
      SCRIPT_EDIT_TOOLS.find((t) => t.id === action)?.label || 'Edited Script';

    try {
      const streamed = await streamSseText(
        '/api/scriptwriter/edit',
        {
          script: prevContent,
          action,
          inputs,
          selectedText,
          targetLanguage: extra?.targetLanguage,
          targetTone: extra?.targetTone,
          model,
          routingMode,
          manualSlotId,
        },
        (acc) => {
          if (action === 'continue_ending') {
            setContentDraft(`${prevContent.trimEnd()}\n\n${acc.trimStart()}`);
          } else if (action !== 'rewrite_selection') {
            setContentDraft(acc);
          }
        }
      );

      let finalContent = streamed.trim();
      if (action === 'continue_ending') {
        finalContent = `${prevContent.trimEnd()}\n\n${streamed.trim()}`;
      } else if (action === 'rewrite_selection') {
        const before = prevContent.slice(0, selectionRange.start);
        const after = prevContent.slice(selectionRange.end);
        finalContent = `${before}${streamed.trim()}${after}`;
      }

      setContentDraft(finalContent);
      const updated = recordScriptRevision(
        {
          ...base,
          originalContent: base.originalContent || prevContent,
        },
        finalContent,
        toolLabel
      );
      onUpsertProject(updated);
      setStatusNotice(`Applied "${toolLabel}". Original preserved in Compare.`);
      setTimeout(() => setStatusNotice(null), 3000);
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      if (!isAbort) {
        setErrorMsg(err instanceof Error ? err.message : 'Editing failed.');
      }
    }
  };

  const handleGenerateScenes = async () => {
    if (!contentDraft.trim()) {
      setErrorMsg('Generate or write a script first before generating scene prompts.');
      return;
    }
    setIsScenesLoading(true);
    setErrorMsg(null);
    const base = ensureProject(contentDraft);

    try {
      const res = await fetch('/api/scriptwriter/scenes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script: contentDraft, inputs, routingMode, manualSlotId, model }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed to generate scenes.');
      if (data?.providerMeta) {
        setLastProviderMeta(data.providerMeta as ResponseProviderMeta);
        onRouterUsed?.();
      }

      const scenes = (data.scenes || []) as ScenePromptItem[];
      const updated: ScriptProject = {
        ...base,
        scenes,
        updatedAt: Date.now(),
      };
      onUpsertProject(updated);
      onTabChange('scenes');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Scene generation failed.');
    } finally {
      setIsScenesLoading(false);
    }
  };

  const handleGenerateSeo = async () => {
    if (!contentDraft.trim() && !inputs.topic.trim()) {
      setErrorMsg('Enter a topic or generate a script before generating YouTube SEO.');
      return;
    }
    setIsSeoLoading(true);
    setErrorMsg(null);
    const base = ensureProject(contentDraft);

    try {
      const res = await fetch('/api/scriptwriter/seo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ script: contentDraft, inputs, routingMode, manualSlotId, model }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Failed to generate YouTube SEO.');
      if (data?.providerMeta) {
        setLastProviderMeta(data.providerMeta as ResponseProviderMeta);
        onRouterUsed?.();
      }

      const seoData = data.seo as YouTubeSeoData;
      const updated: ScriptProject = {
        ...base,
        seoData,
        updatedAt: Date.now(),
      };
      onUpsertProject(updated);
      onTabChange('seo');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'SEO generation failed.');
    } finally {
      setIsSeoLoading(false);
    }
  };

  const handleCopyScript = async () => {
    if (!contentDraft) return;
    try {
      await navigator.clipboard.writeText(contentDraft);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleExportFormat = (fmt: 'md' | 'txt' | 'json') => {
    setExportMenuOpen(false);
    const proj = ensureProject(contentDraft);
    const safeName =
      proj.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') || 'youtube-script';

    let fileBody = contentDraft;
    let mime = 'text/plain;charset=utf-8';
    if (fmt === 'md') {
      fileBody = formatScriptExportMarkdown(proj);
      mime = 'text/markdown;charset=utf-8';
    } else if (fmt === 'json') {
      fileBody = JSON.stringify(proj, null, 2);
      mime = 'application/json;charset=utf-8';
    }

    const blob = new Blob([fileBody], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName}.${fmt}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleRestoreVersion = (projectId: string, versionId: string) => {
    const target = projects.find((p) => p.id === projectId);
    const ver = target?.versions.find((v) => v.id === versionId);
    if (!target || !ver) return;
    const restored = recordScriptRevision(target, ver.content, `Restored: ${ver.label}`);
    onUpsertProject(restored);
    if (projectId === activeProjectId) {
      setContentDraft(ver.content);
    }
    setStatusNotice(`Restored "${ver.label}".`);
  };

  const handleRestoreOriginal = () => {
    if (!activeProject?.originalContent) return;
    const restored = recordScriptRevision(
      activeProject,
      activeProject.originalContent,
      'Restored Original'
    );
    onUpsertProject(restored);
    setContentDraft(activeProject.originalContent);
    setStatusNotice('Restored original draft.');
  };

  const tabs: Array<{ id: WorkspaceTab; label: string; icon: React.ReactNode }> = [
    { id: 'editor', label: 'Studio Editor', icon: <PenTool className="w-3.5 h-3.5" /> },
    {
      id: 'dashboard',
      label: `Dashboard (${projects.length})`,
      icon: <LayoutDashboard className="w-3.5 h-3.5" />,
    },
    {
      id: 'quality',
      label: activeProject?.qualityReport
        ? `Quality (${activeProject.qualityReport.overallScore})`
        : 'Quality',
      icon: <ShieldCheck className="w-3.5 h-3.5" />,
    },
    {
      id: 'scenes',
      label: activeProject?.scenes?.length
        ? `Scenes (${activeProject.scenes.length})`
        : 'Scenes',
      icon: <Film className="w-3.5 h-3.5" />,
    },
    {
      id: 'seo',
      label: 'YouTube SEO',
      icon: <Tag className="w-3.5 h-3.5" />,
    },
    {
      id: 'compare',
      label: 'Compare',
      icon: <GitCompare className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden bg-[#F8F9FA] dark:bg-[#111214]">
      {/* Sub-navigation bar */}
      <div className="shrink-0 px-3 sm:px-6 py-2.5 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-white/70 dark:bg-[#151619]/90 flex items-center justify-between gap-3 overflow-x-auto">
        <div
          role="tablist"
          aria-label="Scriptwriter studio views"
          className="flex items-center gap-1"
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              onClick={() => onTabChange(t.id)}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === t.id
                  ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleNewScript}
          className="inline-flex lg:hidden min-h-[38px] px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
          <span>New Script</span>
        </button>
      </div>

      {/* Main Scrollable Content */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-5 sm:py-6">
        <div className="max-w-7xl mx-auto space-y-5">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 px-4 py-3 text-sm text-red-800 dark:text-red-300 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorMsg(null)}
                className="text-xs font-medium underline cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {statusNotice && (
            <div
              role="status"
              className="rounded-xl border border-teal-200 dark:border-teal-900/60 bg-teal-50/70 dark:bg-teal-950/30 px-4 py-2.5 text-xs font-medium text-teal-800 dark:text-teal-300"
            >
              {statusNotice}
            </div>
          )}

          {activeTab === 'dashboard' && (
            <ScriptDashboardView
              projects={projects}
              activeProjectId={activeProjectId}
              filter={dashboardFilter}
              searchQuery={searchQuery}
              onFilterChange={onDashboardFilterChange}
              onSearchChange={setSearchQuery}
              onNewScript={handleNewScript}
              onOpenProject={(id) => {
                onSelectProject(id);
                onTabChange('editor');
              }}
              onToggleSaved={(id) => {
                const target = projects.find((p) => p.id === id);
                if (target) {
                  onUpsertProject({ ...target, saved: !target.saved, updatedAt: Date.now() });
                }
              }}
              onDeleteProject={onDeleteProject}
              onRestoreVersion={handleRestoreVersion}
            />
          )}

          {activeTab === 'quality' && (
            <QualityPanel
              report={activeProject?.qualityReport}
              isLoading={isQualityLoading}
              onRunQualityCheck={(autoRevise) =>
                runQualityCheckForProject(ensureProject(contentDraft), autoRevise)
              }
            />
          )}

          {activeTab === 'scenes' && (
            <ScenesPanel
              scenes={activeProject?.scenes}
              isLoading={isScenesLoading}
              onGenerateScenes={handleGenerateScenes}
            />
          )}

          {activeTab === 'seo' && (
            <SeoPanel
              seoData={activeProject?.seoData}
              isLoading={isSeoLoading}
              onGenerateSeo={handleGenerateSeo}
            />
          )}

          {activeTab === 'compare' && (
            <CompareVersionsPanel
              originalContent={activeProject?.originalContent || ''}
              currentContent={contentDraft}
              versions={activeProject?.versions || []}
              onRestoreVersion={(verId) => {
                if (activeProject) handleRestoreVersion(activeProject.id, verId);
              }}
              onRestoreOriginal={handleRestoreOriginal}
            />
          )}

          {activeTab === 'editor' && (
            <div className="grid grid-cols-1 xl:grid-cols-[370px_1fr] gap-6 items-start">
              {/* Left Column: Script Inputs & USA Creator Presets */}
              <section
                aria-label="Script generation settings"
                className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-4 sm:p-5 space-y-4"
              >
                <div className="space-y-2">
                  <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    USA Creator Presets
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-1.5">
                    {USA_CREATOR_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleApplyPreset(preset.inputs)}
                        className="text-left px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:border-teal-600/50 dark:hover:border-teal-500/50 bg-zinc-50/70 dark:bg-zinc-900/50 transition-colors cursor-pointer"
                      >
                        <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {preset.label}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          {preset.description}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="border-t border-zinc-200/80 dark:border-zinc-800 pt-4 space-y-3.5">
                  <div>
                    <label
                      htmlFor="sw-category"
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      Writing Mode / Category
                    </label>
                    <select
                      id="sw-category"
                      value={inputs.category}
                      onChange={(e) =>
                        setInputs((prev) => ({
                          ...prev,
                          category: e.target.value as ScriptCategory,
                        }))
                      }
                      className="w-full min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#111214] text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:border-teal-600"
                    >
                      {SCRIPT_CATEGORIES.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="sw-topic"
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      Video Topic
                    </label>
                    <textarea
                      id="sw-topic"
                      rows={2}
                      value={inputs.topic}
                      onChange={(e) =>
                        setInputs((prev) => ({ ...prev, topic: e.target.value }))
                      }
                      placeholder="e.g., What if Earth stopped spinning for 60 seconds?"
                      className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#111214] text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-teal-600 resize-none"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="sw-duration"
                        className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                      >
                        Video Duration
                      </label>
                      <select
                        id="sw-duration"
                        value={inputs.durationMinutes}
                        onChange={(e) =>
                          setInputs((prev) => ({
                            ...prev,
                            durationMinutes: Number(e.target.value),
                          }))
                        }
                        className="w-full min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#111214] text-sm text-zinc-900 dark:text-zinc-100 tabular-nums"
                      >
                        {DURATION_OPTIONS.map((m) => (
                          <option key={m} value={m}>
                            {m} minutes
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="sw-language"
                        className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                      >
                        Script Language
                      </label>
                      <select
                        id="sw-language"
                        value={inputs.language}
                        onChange={(e) =>
                          setInputs((prev) => ({ ...prev, language: e.target.value }))
                        }
                        className="w-full min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#111214] text-sm text-zinc-900 dark:text-zinc-100"
                      >
                        {SCRIPT_LANGUAGES.map((lang) => (
                          <option key={lang} value={lang}>
                            {lang}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                    Target narration length: ~{targetRange.min.toLocaleString()}–
                    {targetRange.max.toLocaleString()} words at natural pacing.
                  </p>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="sw-country"
                        className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                      >
                        Target Country
                      </label>
                      <select
                        id="sw-country"
                        value={inputs.targetCountry}
                        onChange={(e) =>
                          setInputs((prev) => ({ ...prev, targetCountry: e.target.value }))
                        }
                        className="w-full min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#111214] text-sm text-zinc-900 dark:text-zinc-100"
                      >
                        {TARGET_COUNTRIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="sw-age"
                        className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                      >
                        Audience Age
                      </label>
                      <select
                        id="sw-age"
                        value={inputs.audienceAge}
                        onChange={(e) =>
                          setInputs((prev) => ({ ...prev, audienceAge: e.target.value }))
                        }
                        className="w-full min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#111214] text-sm text-zinc-900 dark:text-zinc-100"
                      >
                        {AUDIENCE_AGE_OPTIONS.map((age) => (
                          <option key={age} value={age}>
                            {age}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="sw-format"
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      Story Format
                    </label>
                    <select
                      id="sw-format"
                      value={inputs.storyFormat}
                      onChange={(e) =>
                        setInputs((prev) => ({ ...prev, storyFormat: e.target.value }))
                      }
                      className="w-full min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#111214] text-sm text-zinc-900 dark:text-zinc-100"
                    >
                      {STORY_FORMATS.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="sw-style"
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      Writing Style
                    </label>
                    <select
                      id="sw-style"
                      value={inputs.writingStyle}
                      onChange={(e) =>
                        setInputs((prev) => ({ ...prev, writingStyle: e.target.value }))
                      }
                      className="w-full min-h-[42px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#111214] text-sm text-zinc-900 dark:text-zinc-100"
                    >
                      {WRITING_STYLES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="sw-notes"
                      className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1"
                    >
                      Additional Instructions
                    </label>
                    <textarea
                      id="sw-notes"
                      rows={2}
                      value={inputs.additionalInstructions}
                      onChange={(e) =>
                        setInputs((prev) => ({
                          ...prev,
                          additionalInstructions: e.target.value,
                        }))
                      }
                      placeholder="Optional twists, key dates, facts to emphasize..."
                      className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#111214] text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-teal-600 resize-none"
                    />
                  </div>

                  <label className="flex items-center gap-2.5 text-xs text-zinc-700 dark:text-zinc-300 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={autoQualityRefine}
                      onChange={(e) => setAutoQualityRefine(e.target.checked)}
                      className="rounded accent-teal-600 w-4 h-4"
                    />
                    <span>Run Quality Engine & auto-refine weak spots</span>
                  </label>

                  {isStreaming ? (
                    <button
                      type="button"
                      onClick={() => abortRef.current?.abort()}
                      className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-medium text-sm flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Square className="w-4 h-4 fill-current" />
                      <span>Stop Generating</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleGenerateScript}
                      className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-teal-700 dark:bg-teal-600 text-white hover:bg-teal-800 dark:hover:bg-teal-500 font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>Generate Script</span>
                    </button>
                  )}
                </div>
              </section>

              {/* Right Column: Script Editor, Stats, Editing Tools & Scene/SEO Triggers */}
              <section
                aria-label="Script editor workspace"
                className="space-y-4 min-w-0"
              >
                {/* Script Title + Metrics + Save/Copy/Export */}
                <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-4 sm:p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <input
                      type="text"
                      value={titleDraft}
                      onChange={(e) => setTitleDraft(e.target.value)}
                      aria-label="Script project title"
                      placeholder="Script Title"
                      className="text-lg font-semibold bg-transparent text-zinc-900 dark:text-zinc-50 focus:outline-none border-b border-transparent focus:border-teal-600 pb-0.5 min-w-0 flex-1"
                    />

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleSaveManualEdits(true)}
                        aria-pressed={Boolean(activeProject?.saved)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                          activeProject?.saved
                            ? 'border-teal-600/40 dark:border-teal-500/40 bg-teal-50 dark:bg-teal-950/30 text-teal-800 dark:text-teal-300'
                            : 'border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                        }`}
                      >
                        {activeProject?.saved ? (
                          <BookmarkCheck className="w-3.5 h-3.5" />
                        ) : (
                          <Bookmark className="w-3.5 h-3.5" />
                        )}
                        <span>{activeProject?.saved ? 'Saved' : 'Save'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleCopyScript}
                        disabled={!contentDraft}
                        aria-label="Copy full script"
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        {copiedScript ? (
                          <Check className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedScript ? 'Copied' : 'Copy'}</span>
                      </button>

                      <div className="relative">
                        <button
                          type="button"
                          disabled={!contentDraft}
                          onClick={() => setExportMenuOpen((v) => !v)}
                          aria-expanded={exportMenuOpen}
                          aria-label="Export script options"
                          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Export</span>
                        </button>
                        {exportMenuOpen && (
                          <div className="absolute right-0 mt-1.5 z-20 w-44 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1E2024] shadow-lg py-1 text-xs">
                            <button
                              type="button"
                              onClick={() => handleExportFormat('md')}
                              className="w-full px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                            >
                              Markdown (.md)
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExportFormat('txt')}
                              className="w-full px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                            >
                              Plain Text (.txt)
                            </button>
                            <button
                              type="button"
                              onClick={() => handleExportFormat('json')}
                              className="w-full px-3 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                            >
                              Project Bundle (.json)
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Live Metrics Row */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums pb-2 border-b border-zinc-200/80 dark:border-zinc-800">
                    <span>
                      <strong className="text-zinc-900 dark:text-zinc-100">{wordCount.toLocaleString()}</strong> words
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Est. narration:{' '}
                      <strong className="text-zinc-900 dark:text-zinc-100">{narrationDuration}</strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      Target: {inputs.durationMinutes} min (~{targetRange.target.toLocaleString()} words)
                    </span>
                    {activeProject?.qualityReport && (
                      <>
                        <span aria-hidden="true">·</span>
                        <button
                          type="button"
                          onClick={() => onTabChange('quality')}
                          className="font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                        >
                          Quality: {activeProject.qualityReport.overallScore}/100
                        </button>
                      </>
                    )}
                    {lastProviderMeta && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>
                          {lastProviderMeta.providerName} · {lastProviderMeta.modelId}
                          {lastProviderMeta.fallbackUsed && lastProviderMeta.fallbackFromModelId
                            ? ` (fallback from ${lastProviderMeta.fallbackFromModelId})`
                            : ''}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Main Script Textarea */}
                  <textarea
                    ref={editorRef}
                    value={contentDraft}
                    onChange={(e) => setContentDraft(e.target.value)}
                    onSelect={(e) => {
                      const el = e.currentTarget;
                      setSelectionRange({
                        start: el.selectionStart,
                        end: el.selectionEnd,
                      });
                    }}
                    placeholder="Your generated YouTube narration script will stream here. You can also write or paste any script directly, highlight paragraphs to rewrite them, or run the Quality Engine, Scene Prompts, and YouTube SEO tools below."
                    aria-label="YouTube script editor"
                    rows={16}
                    className="w-full min-h-[360px] sm:min-h-[440px] resize-y bg-transparent text-[15px] leading-7 text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none"
                  />

                  {/* Bottom Production Triggers */}
                  <div className="pt-3 border-t border-zinc-200/80 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isStreaming || isQualityLoading || !contentDraft.trim()}
                        onClick={() => {
                          onTabChange('quality');
                          runQualityCheckForProject(ensureProject(contentDraft), false);
                        }}
                        className="min-h-[42px] px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 disabled:opacity-45 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <ShieldCheck className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                        <span>{isQualityLoading ? 'Scoring...' : 'Run Quality Check'}</span>
                      </button>

                      <button
                        type="button"
                        disabled={isStreaming || isScenesLoading || !contentDraft.trim()}
                        onClick={handleGenerateScenes}
                        className="min-h-[42px] px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 disabled:opacity-45 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Film className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                        <span>
                          {isScenesLoading
                            ? 'Generating Scenes...'
                            : 'Generate Scene-by-Scene Prompts'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={
                          isStreaming ||
                          isSeoLoading ||
                          (!contentDraft.trim() && !inputs.topic.trim())
                        }
                        onClick={handleGenerateSeo}
                        className="min-h-[42px] px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 disabled:opacity-45 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Tag className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                        <span>
                          {isSeoLoading ? 'Generating SEO...' : 'Generate YouTube SEO'}
                        </span>
                      </button>
                    </div>

                    {activeProject && activeProject.content !== contentDraft && (
                      <button
                        type="button"
                        onClick={() => handleSaveManualEdits(false)}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium cursor-pointer"
                      >
                        Save Draft Changes
                      </button>
                    )}
                  </div>
                </div>

                {/* Script Editing Tools Panel */}
                <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-4 sm:p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Wand2 className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                      <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        AI Script Editing Tools
                      </h3>
                    </div>
                    {selectionRange.end > selectionRange.start && (
                      <span className="text-xs text-teal-700 dark:text-teal-400 tabular-nums">
                        {selectionRange.end - selectionRange.start} chars selected
                      </span>
                    )}
                  </div>

                  {/* Contextual Language / Tone Inputs */}
                  {pendingLanguageEdit && (
                    <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800">
                      <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        Target language:
                      </span>
                      <select
                        value={targetEditLanguage}
                        onChange={(e) => setTargetEditLanguage(e.target.value)}
                        aria-label="Target language for translation"
                        className="min-h-[36px] px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs"
                      >
                        {SCRIPT_LANGUAGES.map((l) => (
                          <option key={l} value={l}>
                            {l}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingLanguageEdit(false);
                          handleEditTool('change_language', {
                            targetLanguage: targetEditLanguage,
                          });
                        }}
                        className="px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-medium cursor-pointer"
                      >
                        Apply Language
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingLanguageEdit(false)}
                        className="px-2.5 py-1.5 rounded-lg text-xs text-zinc-500 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}

                  {pendingToneEdit && (
                    <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 border border-zinc-200 dark:border-zinc-800">
                      <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                        New tone:
                      </span>
                      <select
                        value={targetEditTone}
                        onChange={(e) => setTargetEditTone(e.target.value)}
                        aria-label="Target tone"
                        className="min-h-[36px] px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs"
                      >
                        {WRITING_STYLES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          setPendingToneEdit(false);
                          handleEditTool('change_tone', { targetTone: targetEditTone });
                        }}
                        className="px-3 py-1.5 rounded-lg bg-teal-700 text-white text-xs font-medium cursor-pointer"
                      >
                        Apply Tone
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingToneEdit(false)}
                        className="px-2.5 py-1.5 rounded-lg text-xs text-zinc-500 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {SCRIPT_EDIT_TOOLS.map((tool) => (
                      <button
                        key={tool.id}
                        type="button"
                        disabled={isStreaming || !contentDraft.trim()}
                        title={tool.description}
                        onClick={() => {
                          if (tool.id === 'change_language') {
                            setPendingToneEdit(false);
                            setPendingLanguageEdit((v) => !v);
                          } else if (tool.id === 'change_tone') {
                            setPendingLanguageEdit(false);
                            setPendingToneEdit((v) => !v);
                          } else {
                            handleEditTool(tool.id);
                          }
                        }}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 hover:border-teal-600/50 dark:hover:border-teal-500/50 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 text-xs font-medium text-zinc-800 dark:text-zinc-200 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {tool.label}
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
