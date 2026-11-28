import React, { useMemo, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Film,
  Image as ImageIcon,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Tag,
} from 'lucide-react';
import type {
  QualityReport,
  ScenePromptItem,
  ScriptVersion,
  YouTubeSeoData,
} from '../../types/scriptwriter';
import { computeParagraphDiff } from '../../utils/scriptLogic';

function CopyMiniButton({
  text,
  label,
}: {
  text: string;
  label: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={label}
      className="min-h-[32px] px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
    >
      {copied ? (
        <Check className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
      ) : (
        <Copy className="w-3.5 h-3.5" />
      )}
      <span>{copied ? 'Copied' : 'Copy'}</span>
    </button>
  );
}

/* ---------------- QUALITY ENGINE PANEL ---------------- */

export const QualityPanel: React.FC<{
  report?: QualityReport;
  isLoading: boolean;
  onRunQualityCheck: (autoRevise: boolean) => void;
}> = ({ report, isLoading, onRunQualityCheck }) => {
  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Script Quality Engine
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Evaluates 10 storytelling & retention criteria and optionally refines weak passages.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => onRunQualityCheck(false)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#191A1E] hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            {isLoading ? 'Evaluating...' : 'Score Script'}
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => onRunQualityCheck(true)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-teal-700 dark:bg-teal-600 text-white hover:bg-teal-800 dark:hover:bg-teal-500 text-xs font-medium disabled:opacity-50 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Evaluate & Auto-Refine</span>
          </button>
        </div>
      </div>

      {!report ? (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
          Run a quality evaluation to audit your opening hook, pacing, transitions, and audience fit out of 100.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                Overall Editorial Score
              </p>
              <p className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 tabular-nums">
                {report.overallScore}
                <span className="text-base font-normal text-zinc-500 dark:text-zinc-400">
                  {' '}
                  / 100
                </span>
              </p>
            </div>
            <p className="text-sm text-zinc-700 dark:text-zinc-300 max-w-xl leading-relaxed">
              {report.summary}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {report.criteria.map((item, idx) => (
              <div
                key={`${item.name}-${idx}`}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    {idx + 1}. {item.name}
                  </span>
                  <span className="text-sm font-semibold tabular-nums text-teal-700 dark:text-teal-400">
                    {item.score}/10
                  </span>
                </div>
                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {item.feedback}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* ---------------- SCENE-BY-SCENE PANEL ---------------- */

export const ScenesPanel: React.FC<{
  scenes?: ScenePromptItem[];
  isLoading: boolean;
  onGenerateScenes: () => void;
}> = ({ scenes, isLoading, onGenerateScenes }) => {
  const allPromptsText = useMemo(() => {
    if (!scenes || scenes.length === 0) return '';
    return scenes
      .map(
        (s) =>
          `Scene ${s.sceneNumber} (${s.sceneDuration} · ${s.cameraMovement} · ${s.visualStyle})\nNarration: ${s.originalScriptLine}\nVisual: ${s.visualDescription}\nImage Prompt: ${s.imagePrompt}\nVideo Prompt: ${s.videoPrompt}`
      )
      .join('\n\n---\n\n');
  }, [scenes]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Scene-by-Scene Prompts
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Preserves your exact narration while generating visual descriptions, camera directions, AI image prompts, and AI video prompts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {scenes && scenes.length > 0 && (
            <CopyMiniButton text={allPromptsText} label="Copy all scene prompts" />
          )}
          <button
            type="button"
            disabled={isLoading}
            onClick={onGenerateScenes}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-teal-700 dark:bg-teal-600 text-white hover:bg-teal-800 dark:hover:bg-teal-500 text-xs font-medium disabled:opacity-50 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Film className="w-3.5 h-3.5" />
            <span>{isLoading ? 'Generating Scenes...' : 'Generate Scene-by-Scene Prompts'}</span>
          </button>
        </div>
      </div>

      {!scenes || scenes.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
          Click <strong>Generate Scene-by-Scene Prompts</strong> to map every line of your script into production-ready visual scenes.
        </div>
      ) : (
        <div className="space-y-4">
          {scenes.map((scene) => (
            <article
              key={scene.sceneNumber}
              className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-4 sm:p-5 space-y-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-zinc-200/80 dark:border-zinc-800">
                <div className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums">
                  <span>Scene {scene.sceneNumber}</span>
                  <span className="text-zinc-400" aria-hidden="true">·</span>
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    {scene.sceneDuration}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1">
                    <Camera className="w-3.5 h-3.5" />
                    <span>{scene.cameraMovement}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{scene.visualStyle}</span>
                </div>
              </div>

              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                  Original Script Line
                </p>
                <p className="text-sm text-zinc-900 dark:text-zinc-100 leading-relaxed bg-zinc-50 dark:bg-zinc-900/60 rounded-xl p-3 border border-zinc-200/70 dark:border-zinc-800">
                  “{scene.originalScriptLine}”
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                  Visual Description
                </p>
                <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
                  {scene.visualDescription}
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1.5">
                      <ImageIcon className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                      AI Image Prompt
                    </span>
                    <CopyMiniButton
                      text={scene.imagePrompt}
                      label={`Copy image prompt for scene ${scene.sceneNumber}`}
                    />
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {scene.imagePrompt}
                  </p>
                </div>

                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1.5">
                      <Film className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                      AI Video Prompt
                    </span>
                    <CopyMiniButton
                      text={scene.videoPrompt}
                      label={`Copy video prompt for scene ${scene.sceneNumber}`}
                    />
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                    {scene.videoPrompt}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

/* ---------------- YOUTUBE SEO PANEL ---------------- */

export const SeoPanel: React.FC<{
  seoData?: YouTubeSeoData;
  isLoading: boolean;
  onGenerateSeo: () => void;
}> = ({ seoData, isLoading, onGenerateSeo }) => {
  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            YouTube SEO & Packaging
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Generates title candidates, description, hashtags, tags, 2-second hook, and thumbnail concept.
          </p>
        </div>
        <button
          type="button"
          disabled={isLoading}
          onClick={onGenerateSeo}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-teal-700 dark:bg-teal-600 text-white hover:bg-teal-800 dark:hover:bg-teal-500 text-xs font-medium disabled:opacity-50 flex items-center gap-1.5 cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <Tag className="w-3.5 h-3.5" />
          <span>{isLoading ? 'Generating SEO...' : 'Generate YouTube SEO'}</span>
        </button>
      </div>

      {!seoData ? (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
          Click <strong>Generate YouTube SEO</strong> to build titles, description, tags, hashtags, and thumbnail direction.
        </div>
      ) : (
        <div className="space-y-4">
          {/* Recommended Title + Hook + Thumbnail */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                  Best Recommended Title
                </p>
                <p className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
                  {seoData.recommendedTitle}
                </p>
              </div>
              <CopyMiniButton
                text={seoData.recommendedTitle}
                label="Copy recommended title"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-zinc-200/80 dark:border-zinc-800">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                  First 2-Second Hook
                </p>
                <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed">
                  {seoData.firstTwoSecondHook}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                  Thumbnail Concept
                </p>
                <p className="text-sm text-zinc-800 dark:text-zinc-200 leading-relaxed">
                  {seoData.thumbnailConcept}
                </p>
              </div>
            </div>
          </div>

          {/* 5 Strongest Titles & 10 Title Ideas */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  5 Strongest Title Options
                </h4>
                <CopyMiniButton
                  text={seoData.strongestTitles.join('\n')}
                  label="Copy 5 strongest titles"
                />
              </div>
              <ol className="space-y-2 text-sm text-zinc-800 dark:text-zinc-200 list-decimal pl-5">
                {seoData.strongestTitles.map((t, i) => (
                  <li key={i} className="leading-snug">
                    {t}
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  10 Clickable Title Ideas
                </h4>
                <CopyMiniButton
                  text={seoData.titleIdeas.join('\n')}
                  label="Copy 10 title ideas"
                />
              </div>
              <ol className="space-y-1.5 text-sm text-zinc-700 dark:text-zinc-300 list-decimal pl-5">
                {seoData.titleIdeas.map((t, i) => (
                  <li key={i} className="leading-snug">
                    {t}
                  </li>
                ))}
              </ol>
            </div>
          </div>

          {/* Description */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                SEO Description
              </h4>
              <CopyMiniButton text={seoData.description} label="Copy YouTube description" />
            </div>
            <p className="text-sm text-zinc-700 dark:text-zinc-300 whitespace-pre-wrap leading-relaxed">
              {seoData.description}
            </p>
          </div>

          {/* Hashtags & Tags */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  15 Hashtags
                </h4>
                <CopyMiniButton
                  text={seoData.hashtags.join(' ')}
                  label="Copy all hashtags"
                />
              </div>
              <p className="text-sm text-teal-700 dark:text-teal-400 leading-relaxed">
                {seoData.hashtags.join(' ')}
              </p>
            </div>

            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  20 Video Tags
                </h4>
                <CopyMiniButton text={seoData.tags.join(', ')} label="Copy all tags" />
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                {seoData.tags.join(', ')}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ---------------- COMPARE ORIGINAL VS REVISED PANEL ---------------- */

export const CompareVersionsPanel: React.FC<{
  originalContent: string;
  currentContent: string;
  versions: ScriptVersion[];
  onRestoreVersion: (versionId: string) => void;
  onRestoreOriginal: () => void;
}> = ({
  originalContent,
  currentContent,
  versions,
  onRestoreVersion,
  onRestoreOriginal,
}) => {
  const [baselineId, setBaselineId] = useState<string>('original');

  const baselineText = useMemo(() => {
    if (baselineId === 'original') return originalContent;
    return versions.find((v) => v.id === baselineId)?.content ?? originalContent;
  }, [baselineId, originalContent, versions]);

  const diffLines = useMemo(
    () => computeParagraphDiff(baselineText, currentContent),
    [baselineText, currentContent]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
            Compare Original & Revised Versions
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            Inspect paragraph changes between your baseline draft and current script.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={baselineId}
            onChange={(e) => setBaselineId(e.target.value)}
            aria-label="Select baseline version to compare"
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#191A1E] text-xs font-medium text-zinc-800 dark:text-zinc-200"
          >
            <option value="original">Original Baseline</option>
            {versions.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label} ({new Date(v.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => {
              if (baselineId === 'original') {
                onRestoreOriginal();
              } else {
                onRestoreVersion(baselineId);
              }
            }}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restore Baseline</span>
          </button>
        </div>
      </div>

      {!originalContent.trim() && !currentContent.trim() ? (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] p-8 text-center text-sm text-zinc-500 dark:text-zinc-400">
          Generate or edit a script first to compare versions.
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#17181C] divide-y divide-zinc-200/70 dark:divide-zinc-800 overflow-hidden">
          {diffLines.map((line, idx) => (
            <div
              key={idx}
              className={`px-4 py-3 text-sm leading-relaxed flex items-start gap-3 ${
                line.type === 'added'
                  ? 'bg-emerald-50/70 dark:bg-emerald-950/25 text-emerald-950 dark:text-emerald-200'
                  : line.type === 'removed'
                    ? 'bg-red-50/70 dark:bg-red-950/25 text-red-950 dark:text-red-200 line-through decoration-red-500/50'
                    : 'text-zinc-700 dark:text-zinc-300'
              }`}
            >
              <span className="text-[11px] font-mono font-semibold shrink-0 mt-0.5 w-14">
                {line.type === 'added' ? '+ Added' : line.type === 'removed' ? '- Removed' : '  Same'}
              </span>
              <span className="flex-1 whitespace-pre-wrap">{line.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
