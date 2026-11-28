import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Code2,
  Copy,
  ExternalLink,
  FileCode2,
  FileText,
  Globe,
  Pencil,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { ArtifactItem, Attachment, ChatMessage } from '../types/chat';
import {
  formatBytes,
  MODEL_PRESETS,
  parseMessageContentAndArtifacts,
} from '../utils/chatLogic';
import { MarkdownRenderer } from './MarkdownRenderer';

interface MessageItemProps {
  message: ChatMessage;
  messageIndex: number;
  activeArtifactId: string | null;
  isBusy: boolean;
  onEditMessage: (messageId: string, newContent: string) => void;
  onDeleteMessage: (messageId: string) => void;
  onRegenerateMessage: (messageId: string) => void;
  onOpenArtifact: (artifact: ArtifactItem) => void;
}

export const MessageItem: React.FC<MessageItemProps> = ({
  message,
  messageIndex,
  activeArtifactId,
  isBusy,
  onEditMessage,
  onDeleteMessage,
  onRegenerateMessage,
  onOpenArtifact,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editDraft, setEditDraft] = useState(message.content);
  const [copied, setCopied] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<Attachment | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 260)}px`;
    }
  }, [isEditing]);

  const parsed = useMemo(() => {
    if (message.role === 'user') return null;
    return parseMessageContentAndArtifacts(message.content, message.id);
  }, [message.role, message.content, message.id]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = editDraft.trim();
    if (!trimmed) return;
    setIsEditing(false);
    onEditMessage(message.id, trimmed);
  };

  const meta = message.providerMeta;
  const modelLabel = meta
    ? `${meta.providerName} · ${meta.modelId}`
    : MODEL_PRESETS.find((m) => m.id === message.model)?.label ||
      message.model ||
      'Auto Router';

  const msgNumber = messageIndex + 1;

  if (message.role === 'user') {
    return (
      <article
        data-testid={`message-user-${message.id}`}
        className="group flex flex-col items-end gap-2"
      >
        <div className="w-full max-w-[88%] sm:max-w-[78%] flex flex-col items-end gap-2">
          {/* Attachments */}
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap justify-end gap-2">
              {message.attachments.map((att) =>
                att.kind === 'image' && att.previewUrl ? (
                  <button
                    key={att.id}
                    type="button"
                    onClick={() => setLightboxImage(att)}
                    aria-label={`Preview attached image ${att.name}`}
                    className="rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-zinc-800 hover:opacity-95 transition-opacity cursor-pointer"
                  >
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      referrerPolicy="no-referrer"
                      className="w-36 h-28 object-cover block"
                    />
                  </button>
                ) : (
                  <div
                    key={att.id}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#191A1E] text-left max-w-[230px]"
                  >
                    <div className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shrink-0 text-teal-700 dark:text-teal-400">
                      {att.kind === 'pdf' ? (
                        <FileText className="w-4 h-4" />
                      ) : (
                        <FileCode2 className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                        {att.name}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                        {att.kind.toUpperCase()} · {formatBytes(att.size)}
                      </p>
                    </div>
                  </div>
                )
              )}
            </div>
          )}

          {/* Message Bubble or Edit Form */}
          {isEditing ? (
            <form
              onSubmit={handleSaveEdit}
              className="w-full rounded-2xl border border-teal-600/60 dark:border-teal-500/60 bg-white dark:bg-[#191A1E] p-3.5 space-y-3 shadow-xs"
            >
              <textarea
                ref={textareaRef}
                value={editDraft}
                onChange={(e) => {
                  setEditDraft(e.target.value);
                  e.target.style.height = 'auto';
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 260)}px`;
                }}
                aria-label={`Edit message ${msgNumber}`}
                rows={2}
                className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-zinc-900 dark:text-zinc-100 focus:outline-none"
              />
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-zinc-200/70 dark:border-zinc-800">
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Saving will regenerate the response from here
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditing(false);
                      setEditDraft(message.content);
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!editDraft.trim()}
                    className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Save & Resubmit
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <div className="rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/90 px-4 py-3 text-[15px] leading-relaxed text-zinc-900 dark:text-zinc-100 whitespace-pre-wrap break-words max-w-full">
              {message.content}
              {message.editedAt && (
                <span className="block text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
                  Edited
                </span>
              )}
            </div>
          )}

          {/* User Action Bar */}
          {!isEditing && (
            <div className="flex items-center gap-1 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-within:opacity-100 transition-opacity">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  setEditDraft(message.content);
                  setIsEditing(true);
                }}
                aria-label={`Edit message ${msgNumber}`}
                className="min-h-[34px] px-2 py-1 rounded-lg text-xs text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 disabled:opacity-40 flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                aria-label={`Copy message ${msgNumber}`}
                className="min-h-[34px] px-2 py-1 rounded-lg text-xs text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 flex items-center gap-1 transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onDeleteMessage(message.id)}
                aria-label={`Delete message ${msgNumber}`}
                className="min-h-[34px] px-2 py-1 rounded-lg text-xs text-zinc-500 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-40 flex items-center gap-1 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete</span>
              </button>
            </div>
          )}
        </div>

        {/* Lightbox for image attachment */}
        {lightboxImage && lightboxImage.previewUrl && (
          <div
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setLightboxImage(null)}
            role="dialog"
            aria-modal="true"
            aria-label={`Image preview: ${lightboxImage.name}`}
          >
            <div
              className="relative max-w-4xl max-h-[90vh] flex flex-col items-center gap-3"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                aria-label="Close image preview"
                className="self-end min-w-[44px] min-h-[44px] rounded-full bg-zinc-900/90 text-white flex items-center justify-center hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <img
                src={lightboxImage.previewUrl}
                alt={lightboxImage.name}
                referrerPolicy="no-referrer"
                className="max-w-full max-h-[78vh] rounded-xl object-contain bg-zinc-950"
              />
              <p className="text-xs text-zinc-300">{lightboxImage.name}</p>
            </div>
          </div>
        )}
      </article>
    );
  }

  // Assistant message
  return (
    <article
      data-testid={`message-assistant-${message.id}`}
      className="group flex gap-3 sm:gap-4 items-start"
    >
      <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-teal-700/10 dark:bg-teal-500/15 border border-teal-700/20 dark:border-teal-500/25 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0 mt-0.5">
        <Sparkles className="w-4 h-4" />
      </div>

      <div className="flex-1 min-w-0 space-y-3">
        <div
          data-testid={`message-provider-meta-${message.id}`}
          className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500 dark:text-zinc-400"
        >
          <span className="font-semibold text-zinc-900 dark:text-zinc-100">My AI</span>
          <span aria-hidden="true">·</span>
          <span className="text-zinc-700 dark:text-zinc-300 font-medium">{modelLabel}</span>
          {meta && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                Slot {String(meta.slotNumber).padStart(2, '0')} ({meta.routingMode === 'auto' ? 'Auto' : 'Manual'})
              </span>
            </>
          )}
          {meta?.fallbackUsed && meta.fallbackFromModelId && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-700 dark:text-amber-400 font-medium">
                Fallback from {meta.fallbackFromModelId}
              </span>
            </>
          )}
          {message.webSearchUsed && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-teal-700 dark:text-teal-400">
                <Globe className="w-3 h-3" />
                <span>Web Search</span>
              </span>
            </>
          )}
        </div>

        {/* Streaming empty placeholder */}
        {message.isStreaming && !message.content && !message.error && (
          <div className="flex items-center gap-2 py-2 text-sm text-zinc-500 dark:text-zinc-400">
            <span className="inline-flex gap-1" aria-hidden="true">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-600 dark:bg-teal-400 animate-bounce [animation-delay:-0.2s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-teal-600 dark:bg-teal-400 animate-bounce [animation-delay:-0.1s]" />
              <span className="w-1.5 h-1.5 rounded-full bg-teal-600 dark:bg-teal-400 animate-bounce" />
            </span>
            <span>Thinking...</span>
          </div>
        )}

        {/* Parsed Markdown & Artifact Cards */}
        {parsed && parsed.segments.length > 0 && (
          <div className="space-y-3">
            {parsed.segments.map((seg, idx) => {
              if (seg.kind === 'markdown' && seg.text) {
                return <MarkdownRenderer key={`${message.id}-seg-${idx}`} content={seg.text} />;
              }
              if (seg.kind === 'artifact' && seg.artifact) {
                const art = seg.artifact;
                const isSelected = activeArtifactId === art.id;
                return (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => onOpenArtifact(art)}
                    className={`w-full sm:max-w-md text-left rounded-xl border p-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-teal-600 dark:border-teal-500 bg-teal-50/50 dark:bg-teal-950/20'
                        : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18191D] hover:border-zinc-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
                        {art.type === 'code' ? (
                          <Code2 className="w-4 h-4" />
                        ) : (
                          <FileText className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                          {art.title}
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                          Artifact · {art.type.toUpperCase()}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-medium text-teal-700 dark:text-teal-400 shrink-0 whitespace-nowrap">
                      {isSelected ? 'Viewing' : 'Open preview'}
                    </span>
                  </button>
                );
              }
              return null;
            })}
          </div>
        )}

        {/* Grounding Web Search Citations */}
        {message.groundingSources && message.groundingSources.length > 0 && (
          <div className="pt-2 border-t border-zinc-200/80 dark:border-zinc-800 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-600 dark:text-zinc-400">
              <Globe className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
              <span>Sources ({message.groundingSources.length})</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {message.groundingSources.map((src, idx) => (
                <a
                  key={`${src.uri}-${idx}`}
                  href={src.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#18191D] hover:border-teal-600/50 dark:hover:border-teal-500/50 text-xs text-zinc-700 dark:text-zinc-300 max-w-[260px] transition-colors"
                >
                  <span className="truncate">{src.title}</span>
                  <ExternalLink className="w-3 h-3 shrink-0 text-zinc-400" />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Error Banner with Retry */}
        {message.error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 text-sm text-red-800 dark:text-red-300">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{message.error}</span>
            </div>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onRegenerateMessage(message.id)}
              aria-label={`Retry response ${msgNumber}`}
              className="px-3 py-1.5 rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 text-xs font-medium flex items-center gap-1.5 self-start sm:self-center shrink-0 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {/* Assistant Action Bar */}
        {!message.isStreaming && (
          <div className="flex items-center gap-1 pt-0.5">
            {message.content && (
              <button
                type="button"
                onClick={handleCopy}
                aria-label={`Copy response ${msgNumber}`}
                className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            )}
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onRegenerateMessage(message.id)}
              aria-label={`Regenerate response ${msgNumber}`}
              className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 disabled:opacity-40 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{message.error ? 'Retry' : 'Regenerate'}</span>
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onDeleteMessage(message.id)}
              aria-label={`Delete response ${msgNumber}`}
              className="min-h-[34px] px-2.5 py-1 rounded-lg text-xs text-zinc-500 hover:text-red-600 dark:text-zinc-400 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 disabled:opacity-40 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Delete</span>
            </button>
          </div>
        )}
      </div>
    </article>
  );
};
