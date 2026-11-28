import React, { useEffect, useState } from 'react';
import { Check, Code2, Copy, Download, Eye, FileText, X } from 'lucide-react';
import type { ArtifactItem } from '../types/chat';
import { MarkdownRenderer } from './MarkdownRenderer';

interface ArtifactPanelProps {
  artifact: ArtifactItem | null;
  onClose: () => void;
}

function getFileExtension(artifact: ArtifactItem): string {
  if (artifact.type === 'html') return 'html';
  if (artifact.type === 'svg') return 'svg';
  if (artifact.type === 'markdown' || artifact.type === 'document') return 'md';
  const lang = (artifact.language || '').toLowerCase();
  const map: Record<string, string> = {
    typescript: 'ts',
    ts: 'ts',
    tsx: 'tsx',
    javascript: 'js',
    js: 'js',
    jsx: 'jsx',
    python: 'py',
    py: 'py',
    css: 'css',
    json: 'json',
    sql: 'sql',
    bash: 'sh',
    sh: 'sh',
  };
  return map[lang] || 'txt';
}

function buildSvgSrcDoc(svgContent: string): string {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8" />
<style>
  html, body {
    margin: 0;
    padding: 24px;
    min-height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #ffffff;
    box-sizing: border-box;
  }
  svg {
    max-width: 100%;
    max-height: 80vh;
    height: auto;
  }
</style>
</head>
<body>${svgContent}</body>
</html>`;
}

export const ArtifactPanel: React.FC<ArtifactPanelProps> = ({ artifact, onClose }) => {
  const canPreview =
    artifact !== null &&
    (artifact.type === 'html' ||
      artifact.type === 'svg' ||
      artifact.type === 'markdown' ||
      artifact.type === 'document');

  const [tab, setTab] = useState<'preview' | 'code'>(canPreview ? 'preview' : 'code');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (artifact) {
      const previewable =
        artifact.type === 'html' ||
        artifact.type === 'svg' ||
        artifact.type === 'markdown' ||
        artifact.type === 'document';
      setTab(previewable ? 'preview' : 'code');
    }
  }, [artifact?.id, artifact?.type]);

  if (!artifact) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(artifact.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleDownload = () => {
    const ext = getFileExtension(artifact);
    const safeName = artifact.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'artifact';
    const blob = new Blob([artifact.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeName}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const lines = artifact.content.split('\n');

  return (
    <section
      aria-label={`Artifact preview: ${artifact.title}`}
      className="fixed inset-0 z-50 lg:static lg:z-auto lg:w-[46%] lg:min-w-[380px] lg:max-w-[660px] h-full flex flex-col bg-white dark:bg-[#151619] border-l border-zinc-200 dark:border-zinc-800"
    >
      {/* Artifact Header */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-[#191A1E] pt-safe">
        <div className="min-w-0 flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-zinc-200/80 dark:bg-zinc-800 flex items-center justify-center shrink-0 text-zinc-700 dark:text-zinc-300">
            {canPreview ? <FileText className="w-4 h-4" /> : <Code2 className="w-4 h-4" />}
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
              {artifact.title}
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
              {artifact.type.toUpperCase()}
              {artifact.language && artifact.language !== artifact.type
                ? ` · ${artifact.language}`
                : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {canPreview && (
            <div
              role="tablist"
              aria-label="Artifact view mode"
              className="flex items-center p-0.5 rounded-lg bg-zinc-200/80 dark:bg-zinc-800 mr-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'preview'}
                onClick={() => setTab('preview')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'preview'
                    ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'code'}
                onClick={() => setTab('code')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  tab === 'code'
                    ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>Code</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handleCopy}
            title={copied ? 'Copied' : 'Copy'}
            aria-label="Copy artifact content"
            className="min-w-[36px] min-h-[36px] px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span className="sr-only">{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={handleDownload}
            title="Download file"
            aria-label="Download artifact file"
            className="min-w-[36px] min-h-[36px] px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="sr-only">Download</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close artifact preview"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Artifact Viewport */}
      <div className="flex-1 overflow-auto bg-zinc-50 dark:bg-[#111214]">
        {tab === 'preview' && canPreview ? (
          artifact.type === 'html' ? (
            <iframe
              title={artifact.title}
              sandbox="allow-scripts"
              srcDoc={artifact.content}
              className="w-full h-full border-0 bg-white"
            />
          ) : artifact.type === 'svg' ? (
            <iframe
              title={artifact.title}
              sandbox=""
              srcDoc={buildSvgSrcDoc(artifact.content)}
              className="w-full h-full border-0 bg-white"
            />
          ) : (
            <div className="p-6 sm:p-8 max-w-3xl mx-auto">
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18191C] p-6 sm:p-8">
                <MarkdownRenderer content={artifact.content} />
              </div>
            </div>
          )
        ) : (
          <div className="p-4 font-mono text-[13px] leading-6 text-zinc-800 dark:text-zinc-200 overflow-x-auto">
            <table className="w-full border-collapse">
              <tbody>
                {lines.map((line, idx) => (
                  <tr key={idx} className="hover:bg-zinc-200/40 dark:hover:bg-zinc-800/40">
                    <td className="select-none pr-4 text-right text-zinc-400 dark:text-zinc-600 tabular-nums w-10 align-top">
                      {idx + 1}
                    </td>
                    <td className="whitespace-pre">{line || ' '}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
};
