import React, { useRef, useState } from 'react';
import {
  ArrowUp,
  Cpu,
  FileCode2,
  FileText,
  Globe,
  Paperclip,
  Square,
  X,
} from 'lucide-react';
import type { Attachment, ModelId, ThinkingDepth } from '../types/chat';
import type { RouterPublicState, RoutingMode } from '../types/models';
import { formatBytes } from '../utils/chatLogic';
import { getProviderMeta } from '../utils/routerLogic';
import { readFilesToAttachments } from '../utils/fileReader';

interface ChatComposerProps {
  model: ModelId;
  thinkingDepth: ThinkingDepth;
  webSearch: boolean;
  isStreaming: boolean;
  routerState: RouterPublicState | null;
  routingMode: RoutingMode;
  manualSlotId: string;
  onRoutingModeChange: (mode: RoutingMode) => void;
  onManualSlotChange: (slotId: string) => void;
  onOpenModelsDashboard: () => void;
  onModelChange: (model: ModelId) => void;
  onThinkingChange: (depth: ThinkingDepth) => void;
  onToggleWebSearch: () => void;
  onSend: (text: string, attachments: Attachment[]) => void;
  onStopStreaming: () => void;
}

function statusShortTag(status?: string): string {
  switch (status) {
    case 'connected':
      return 'Connected';
    case 'missing_key':
      return 'Missing Key';
    case 'invalid_key':
      return 'Invalid Key';
    case 'rate_limited':
      return 'Cooldown';
    case 'disabled':
      return 'Disabled';
    case 'error':
      return 'Error';
    default:
      return 'Untested';
  }
}

export const ChatComposer: React.FC<ChatComposerProps> = ({
  model,
  thinkingDepth,
  webSearch,
  isStreaming,
  routerState,
  routingMode,
  manualSlotId,
  onRoutingModeChange,
  onManualSlotChange,
  onOpenModelsDashboard,
  onModelChange,
  onThinkingChange,
  onToggleWebSearch,
  onSend,
  onStopStreaming,
}) => {
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const adjustHeight = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploadError(null);
    const { attachments: added, errors } = await readFilesToAttachments(
      Array.from(fileList),
      attachments.length
    );
    if (added.length > 0) {
      setAttachments((prev) => [...prev, ...added]);
    }
    if (errors.length > 0) {
      setUploadError(errors[0]);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isStreaming) return;
    const trimmed = text.trim();
    if (!trimmed && attachments.length === 0) return;

    onSend(trimmed, attachments);
    setText('');
    setAttachments([]);
    setUploadError(null);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const slots = routerState?.slots ?? [];
  const statuses = routerState?.statuses ?? {};
  const manualSlot = slots.find((s) => s.id === manualSlotId) ?? slots[0];
  const configuredCount = Object.values(statuses).filter((s) => s.credentialConfigured).length;
  const showsThinkingDepth =
    routingMode === 'auto'
      ? model.startsWith('gemini-4-') || slots.some((s) => s.enabled && s.modelId.startsWith('gemini-4-'))
      : Boolean(manualSlot?.modelId.startsWith('gemini-4-'));

  const canSend = !isStreaming && (text.trim().length > 0 || attachments.length > 0);

  return (
    <div className="w-full max-w-3xl mx-auto px-3 sm:px-6 pb-safe pt-2">
      {uploadError && (
        <div
          role="alert"
          className="mb-2 px-3 py-2 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2"
        >
          <span>{uploadError}</span>
          <button
            type="button"
            onClick={() => setUploadError(null)}
            aria-label="Dismiss upload error"
            className="p-1 rounded-md hover:bg-red-100 dark:hover:bg-red-900/40 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFilesSelected(e.dataTransfer.files);
        }}
        className={`rounded-2xl border bg-white dark:bg-[#191A1E] transition-colors shadow-xs ${
          isDragging
            ? 'border-teal-600 dark:border-teal-400 ring-2 ring-teal-600/20'
            : 'border-zinc-200 dark:border-zinc-800 focus-within:border-zinc-300 dark:focus-within:border-zinc-700'
        }`}
      >
        {/* Pending Attachments Preview Strip */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 px-3.5 pt-3">
            {attachments.map((att) => (
              <div
                key={att.id}
                className="relative flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 pr-2 pl-2 py-1.5 max-w-[210px]"
              >
                {att.kind === 'image' && att.previewUrl ? (
                  <img
                    src={att.previewUrl}
                    alt={att.name}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-lg object-cover shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-lg bg-zinc-200/70 dark:bg-zinc-800 flex items-center justify-center shrink-0 text-teal-700 dark:text-teal-400">
                    {att.kind === 'pdf' ? (
                      <FileText className="w-4 h-4" />
                    ) : (
                      <FileCode2 className="w-4 h-4" />
                    )}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100 truncate">
                    {att.name}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                    {formatBytes(att.size)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setAttachments((prev) => prev.filter((item) => item.id !== att.id))
                  }
                  aria-label={`Remove ${att.name}`}
                  className="p-1 rounded-md text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Textarea */}
        <div className="px-3.5 pt-3 pb-1.5">
          <textarea
            ref={textareaRef}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              adjustHeight();
            }}
            onKeyDown={handleKeyDown}
            rows={1}
            placeholder="Message My AI... (drop images, PDFs, or code files)"
            aria-label="Message My AI"
            className="w-full resize-none bg-transparent text-[15px] leading-6 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:outline-none max-h-[180px]"
          />
        </div>

        {/* Bottom Action Toolbar */}
        <div className="flex items-center justify-between gap-2 px-2.5 pb-2.5 pt-1">
          <div className="flex items-center gap-1 sm:gap-1.5 flex-wrap min-w-0">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="image/png,image/jpeg,image/webp,image/gif,.pdf,.txt,.md,.markdown,.csv,.json,.js,.jsx,.ts,.tsx,.py,.html,.htm,.css,.sql,.xml,.yaml,.yml"
              onChange={(e) => handleFilesSelected(e.target.files)}
              className="hidden"
              aria-hidden="true"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Attach files, PDFs, or images"
              className="min-h-[40px] min-w-[40px] sm:px-2.5 rounded-xl text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center gap-1.5 text-xs font-medium transition-colors cursor-pointer"
            >
              <Paperclip className="w-4 h-4" />
              <span className="hidden sm:inline">Attach</span>
            </button>

            <button
              type="button"
              onClick={onToggleWebSearch}
              aria-pressed={webSearch}
              aria-label={webSearch ? 'Disable web search' : 'Enable web search'}
              className={`min-h-[40px] px-2.5 rounded-xl flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                webSearch
                  ? 'bg-teal-700/12 dark:bg-teal-500/15 text-teal-800 dark:text-teal-300 border border-teal-700/30 dark:border-teal-500/30'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-transparent'
              }`}
            >
              <Globe className="w-4 h-4 shrink-0" />
              <span>Search</span>
            </button>

            {/* Auto vs Manual Routing + 12-Slot Model Selector */}
            <div className="flex items-center rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/70 p-0.5">
              <button
                type="button"
                onClick={() => onRoutingModeChange('auto')}
                aria-pressed={routingMode === 'auto'}
                className={`min-h-[34px] px-2 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  routingMode === 'auto'
                    ? 'bg-white dark:bg-zinc-800 text-teal-800 dark:text-teal-300 shadow-xs'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                Auto
              </button>
              <button
                type="button"
                onClick={() => onRoutingModeChange('manual')}
                aria-pressed={routingMode === 'manual'}
                className={`min-h-[34px] px-2 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                  routingMode === 'manual'
                    ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                Manual
              </button>
            </div>

            {routingMode === 'manual' && slots.length > 0 ? (
              <>
                <label className="sr-only" htmlFor="model-slot-select">
                  Select manual model slot
                </label>
                <select
                  id="model-slot-select"
                  value={manualSlotId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    onManualSlotChange(nextId);
                    const slot = slots.find((s) => s.id === nextId);
                    if (slot) onModelChange(slot.modelId);
                  }}
                  aria-label="Select AI model slot"
                  className="min-h-[40px] max-w-[205px] sm:max-w-[250px] px-2 rounded-xl bg-transparent hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 focus:outline-none cursor-pointer truncate"
                >
                  {slots.map((slot) => {
                    const st = statuses[slot.id];
                    const prov = getProviderMeta(slot.provider);
                    return (
                      <option
                        key={slot.id}
                        value={slot.id}
                        className="bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100"
                      >
                        {`S${String(slot.slotNumber).padStart(2, '0')} · ${prov.name} · ${slot.modelId} (${statusShortTag(st?.status)})`}
                      </option>
                    );
                  })}
                </select>
              </>
            ) : (
              <button
                type="button"
                onClick={onOpenModelsDashboard}
                title="Open 12-Model Status Dashboard"
                className="min-h-[38px] px-2.5 rounded-xl hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5 transition-colors cursor-pointer truncate max-w-[210px]"
              >
                <Cpu className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                <span className="truncate">
                  {configuredCount > 0
                    ? `Fallback (${configuredCount}/12 ready)`
                    : 'Configure Models'}
                </span>
              </button>
            )}

            {showsThinkingDepth && (
              <>
                <label className="sr-only" htmlFor="thinking-select">
                  Reasoning depth
                </label>
                <select
                  id="thinking-select"
                  value={thinkingDepth}
                  onChange={(e) => onThinkingChange(e.target.value as ThinkingDepth)}
                  aria-label="Reasoning depth"
                  className="hidden sm:block min-h-[40px] px-2 rounded-xl bg-transparent hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-600 dark:text-zinc-400 focus:outline-none cursor-pointer"
                >
                  <option value="low" className="bg-white dark:bg-zinc-900">
                    Fast reasoning
                  </option>
                  <option value="medium" className="bg-white dark:bg-zinc-900">
                    Balanced reasoning
                  </option>
                  <option value="high" className="bg-white dark:bg-zinc-900">
                    Deep reasoning
                  </option>
                </select>
              </>
            )}
          </div>

          {isStreaming ? (
            <button
              type="button"
              onClick={onStopStreaming}
              aria-label="Stop generating"
              className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 flex items-center justify-center gap-1.5 text-xs font-medium transition-colors cursor-pointer shrink-0"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span className="hidden sm:inline">Stop</span>
            </button>
          ) : (
            <button
              type="submit"
              disabled={!canSend}
              aria-label="Send message"
              className="min-w-[44px] min-h-[44px] rounded-xl bg-teal-700 dark:bg-teal-600 text-white hover:bg-teal-800 dark:hover:bg-teal-500 disabled:bg-zinc-200 disabled:text-zinc-400 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-600 flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed shrink-0"
            >
              <ArrowUp className="w-5 h-5" />
            </button>
          )}
        </div>
      </form>
    </div>
  );
};
