import type {
  ArtifactItem,
  ArtifactType,
  AttachmentKind,
  ChatMessage,
  Conversation,
  ModelId,
  ModelPreset,
} from '../types/chat';

export const MODEL_PRESETS: ModelPreset[] = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Hydrogen 4',
    description: 'Balanced reasoning, coding, and multimodal analysis',
  },
  {
    id: 'gemini-3.1-flash-lite',
    label: 'Flash Lite',
    description: 'Low-latency everyday tasks and quick drafts',
  },
];

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB
export const MAX_ATTACHMENTS_PER_MESSAGE = 5;

const TEXT_EXTENSIONS = new Set([
  'txt',
  'md',
  'markdown',
  'csv',
  'json',
  'js',
  'jsx',
  'ts',
  'tsx',
  'py',
  'html',
  'htm',
  'css',
  'scss',
  'sql',
  'xml',
  'yaml',
  'yml',
  'toml',
  'sh',
  'bash',
  'env',
  'log',
  'java',
  'go',
  'rs',
  'c',
  'cpp',
  'h',
]);

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createConversation(
  title = 'New Chat',
  model: ModelId = 'gemini-4-hydrogen',
  now = Date.now()
): Conversation {
  return {
    id: generateId('conv'),
    title: title.trim() || 'New Chat',
    messages: [],
    createdAt: now,
    updatedAt: now,
    pinned: false,
    archived: false,
    model,
  };
}

export function deriveTitleFromPrompt(prompt: string, fallback = 'New Chat'): string {
  const cleaned = prompt
    .replace(/\s+/g, ' ')
    .replace(/[#*_`>~]/g, '')
    .trim();
  if (!cleaned) return fallback;
  if (cleaned.length <= 44) return cleaned;
  return `${cleaned.slice(0, 41).trimEnd()}...`;
}

export function renameConversation(
  conversations: Conversation[],
  conversationId: string,
  newTitle: string
): Conversation[] {
  const trimmed = newTitle.trim();
  if (!trimmed) return conversations;
  return conversations.map((conv) =>
    conv.id === conversationId ? { ...conv, title: trimmed } : conv
  );
}

export function togglePinConversation(
  conversations: Conversation[],
  conversationId: string
): Conversation[] {
  return conversations.map((conv) =>
    conv.id === conversationId ? { ...conv, pinned: !conv.pinned } : conv
  );
}

export function toggleArchiveConversation(
  conversations: Conversation[],
  conversationId: string
): Conversation[] {
  return conversations.map((conv) =>
    conv.id === conversationId
      ? { ...conv, archived: !conv.archived, pinned: conv.archived ? conv.pinned : false }
      : conv
  );
}

export function deleteConversationById(
  conversations: Conversation[],
  conversationId: string
): Conversation[] {
  return conversations.filter((conv) => conv.id !== conversationId);
}

export function filterAndSortConversations(
  conversations: Conversation[],
  query: string,
  showArchived: boolean
): Conversation[] {
  const normalized = query.trim().toLowerCase();

  return conversations
    .filter((conv) => conv.archived === showArchived)
    .filter((conv) => {
      if (!normalized) return true;
      if (conv.title.toLowerCase().includes(normalized)) return true;
      return conv.messages.some(
        (m) =>
          m.content.toLowerCase().includes(normalized) ||
          m.attachments?.some((a) => a.name.toLowerCase().includes(normalized))
      );
    })
    .sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.updatedAt - a.updatedAt;
    });
}

export function deleteMessageFromConversation(
  conversation: Conversation,
  messageId: string,
  now = Date.now()
): Conversation {
  return {
    ...conversation,
    messages: conversation.messages.filter((m) => m.id !== messageId),
    updatedAt: now,
  };
}

/**
 * Edits a user message and truncates any messages after it so a fresh response
 * can be generated from the updated prompt.
 */
export function editUserMessageAndTruncate(
  conversation: Conversation,
  messageId: string,
  newContent: string,
  now = Date.now()
): Conversation {
  const trimmed = newContent.trim();
  const idx = conversation.messages.findIndex((m) => m.id === messageId);
  if (idx === -1 || !trimmed) return conversation;

  const target = conversation.messages[idx];
  const updatedMessage: ChatMessage = {
    ...target,
    content: trimmed,
    editedAt: now,
  };

  return {
    ...conversation,
    messages: [...conversation.messages.slice(0, idx), updatedMessage],
    updatedAt: now,
  };
}

/**
 * Removes the target assistant message (and anything after it) so the preceding
 * conversation history can be re-submitted for regeneration.
 */
export function prepareRegenerateFromAssistantMessage(
  conversation: Conversation,
  assistantMessageId: string,
  now = Date.now()
): Conversation {
  const idx = conversation.messages.findIndex((m) => m.id === assistantMessageId);
  if (idx === -1) return conversation;

  return {
    ...conversation,
    messages: conversation.messages.slice(0, idx),
    updatedAt: now,
  };
}

export interface FileClassificationResult {
  valid: boolean;
  kind?: AttachmentKind;
  error?: string;
}

export function classifyUploadFile(
  fileName: string,
  mimeType: string,
  sizeBytes: number
): FileClassificationResult {
  if (sizeBytes <= 0) {
    return { valid: false, error: `${fileName} is empty.` };
  }
  if (sizeBytes > MAX_FILE_SIZE_BYTES) {
    return { valid: false, error: `${fileName} exceeds the 10 MB limit.` };
  }

  const lowerMime = mimeType.toLowerCase();
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';

  if (
    lowerMime.startsWith('image/') &&
    ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'].includes(lowerMime)
  ) {
    return { valid: true, kind: 'image' };
  }

  if (lowerMime === 'application/pdf' || ext === 'pdf') {
    return { valid: true, kind: 'pdf' };
  }

  if (
    lowerMime.startsWith('text/') ||
    lowerMime === 'application/json' ||
    lowerMime === 'application/xml' ||
    lowerMime === 'application/javascript' ||
    TEXT_EXTENSIONS.has(ext)
  ) {
    return { valid: true, kind: 'text' };
  }

  return {
    valid: false,
    error: `Unsupported file type for ${fileName}. Upload images, PDFs, or text/code files.`,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export interface ParsedMessageSegment {
  kind: 'markdown' | 'artifact';
  text?: string;
  artifact?: ArtifactItem;
}

const ARTIFACT_TAG_REGEX =
  /<artifact\b([^>]*)>([\s\S]*?)<\/artifact>/gi;

function parseArtifactAttributes(attrString: string): {
  id?: string;
  title?: string;
  type?: string;
  language?: string;
} {
  const result: Record<string, string> = {};
  const attrRegex = /(\w+)\s*=\s*["']([^"']*)["']/g;
  let match: RegExpExecArray | null;
  while ((match = attrRegex.exec(attrString)) !== null) {
    result[match[1].toLowerCase()] = match[2];
  }
  return result;
}

function normalizeArtifactType(rawType?: string, lang?: string): ArtifactType {
  const t = (rawType || '').toLowerCase();
  const l = (lang || '').toLowerCase();

  if (t === 'text/html' || t === 'html' || l === 'html') return 'html';
  if (t === 'image/svg+xml' || t === 'svg' || l === 'svg') return 'svg';
  if (t === 'text/markdown' || t === 'markdown' || t === 'document' || l === 'markdown' || l === 'md') {
    return t === 'document' ? 'document' : 'markdown';
  }
  if (t === 'application/vnd.ant.mermaid' || t === 'mermaid' || l === 'mermaid') return 'mermaid';
  return 'code';
}

/**
 * Parses assistant markdown text into interleaved markdown segments and Artifact items.
 * Supports explicit <artifact ...>...</artifact> blocks as well as streaming unclosed
 * artifact tags, and also promotes substantive standalone code/HTML/SVG blocks (>= 10 lines)
 * into clickable Artifact cards so users get a rich Claude-style preview even without tags.
 */
export function parseMessageContentAndArtifacts(
  content: string,
  messageId: string
): { segments: ParsedMessageSegment[]; artifacts: ArtifactItem[] } {
  if (!content) {
    return { segments: [], artifacts: [] };
  }

  const segments: ParsedMessageSegment[] = [];
  const artifacts: ArtifactItem[] = [];

  // 1. First extract explicit <artifact ...>...</artifact> blocks
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  const regex = new RegExp(ARTIFACT_TAG_REGEX.source, 'gi');
  let explicitCount = 0;

  while ((match = regex.exec(content)) !== null) {
    const before = content.slice(lastIndex, match.index);
    if (before.trim()) {
      extractCodeBlockArtifacts(before, messageId, segments, artifacts);
    }

    const attrs = parseArtifactAttributes(match[1]);
    const innerContent = match[2].trim();
    explicitCount += 1;
    const type = normalizeArtifactType(attrs.type, attrs.language);
    const artifact: ArtifactItem = {
      id: attrs.id || `${messageId}_art_${explicitCount}`,
      title: attrs.title || `Artifact ${explicitCount}`,
      type,
      language: attrs.language || (type === 'html' ? 'html' : type === 'svg' ? 'svg' : type === 'markdown' ? 'markdown' : 'text'),
      content: innerContent,
      messageId,
    };

    artifacts.push(artifact);
    segments.push({ kind: 'artifact', artifact });
    lastIndex = match.index + match[0].length;
  }

  const remaining = content.slice(lastIndex);

  // Handle in-progress streaming <artifact ...> without closing tag yet
  const unclosedIdx = remaining.search(/<artifact\b[^>]*>/i);
  if (unclosedIdx !== -1) {
    const beforeUnclosed = remaining.slice(0, unclosedIdx);
    if (beforeUnclosed.trim()) {
      extractCodeBlockArtifacts(beforeUnclosed, messageId, segments, artifacts);
    }
    const openMatch = remaining.slice(unclosedIdx).match(/^<artifact\b([^>]*)>([\s\S]*)$/i);
    if (openMatch) {
      const attrs = parseArtifactAttributes(openMatch[1]);
      explicitCount += 1;
      const type = normalizeArtifactType(attrs.type, attrs.language);
      const artifact: ArtifactItem = {
        id: attrs.id || `${messageId}_art_${explicitCount}`,
        title: attrs.title || `Drafting Artifact...`,
        type,
        language: attrs.language || type,
        content: openMatch[2].trimStart(),
        messageId,
      };
      artifacts.push(artifact);
      segments.push({ kind: 'artifact', artifact });
    }
  } else if (remaining.trim()) {
    extractCodeBlockArtifacts(remaining, messageId, segments, artifacts);
  }

  return { segments, artifacts };
}

function extractCodeBlockArtifacts(
  markdownChunk: string,
  messageId: string,
  segments: ParsedMessageSegment[],
  artifacts: ArtifactItem[]
) {
  const codeBlockRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = codeBlockRegex.exec(markdownChunk)) !== null) {
    const lang = (match[1] || '').toLowerCase();
    const codeBody = match[2];
    const lineCount = codeBody.split('\n').length;
    const shouldPromote =
      (lang === 'html' && lineCount >= 5) ||
      (lang === 'svg' && lineCount >= 4) ||
      (lang === 'markdown' && lineCount >= 10) ||
      lineCount >= 12;

    if (shouldPromote) {
      const before = markdownChunk.slice(lastIdx, match.index);
      if (before.trim()) {
        segments.push({ kind: 'markdown', text: before });
      }

      const idx = artifacts.length + 1;
      const type = normalizeArtifactType(undefined, lang);
      const title =
        type === 'html'
          ? 'Interactive HTML Preview'
          : type === 'svg'
            ? 'Vector Graphic Preview'
            : type === 'markdown'
              ? 'Formatted Document'
              : `${lang ? lang.toUpperCase() : 'Code'} Snippet`;

      const artifact: ArtifactItem = {
        id: `${messageId}_code_${idx}`,
        title,
        type,
        language: lang || 'text',
        content: codeBody.trimEnd(),
        messageId,
      };
      artifacts.push(artifact);
      segments.push({ kind: 'artifact', artifact });
      lastIdx = match.index + match[0].length;
    }
  }

  const tail = markdownChunk.slice(lastIdx);
  if (tail.trim()) {
    segments.push({ kind: 'markdown', text: tail });
  } else if (segments.length === 0 && markdownChunk.trim()) {
    segments.push({ kind: 'markdown', text: markdownChunk });
  }
}

export function createSeedConversations(now = Date.now()): Conversation[] {
  const day = 86_400_000;
  const sampleHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<style>
  body { font-family: system-ui, sans-serif; margin: 0; padding: 24px; background: #f8fafc; color: #0f172a; }
  .card { background: white; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px; max-width: 440px; }
  h2 { margin: 0 0 8px; font-size: 18px; }
  p { margin: 0 0 16px; color: #475569; font-size: 14px; }
  .row { display: flex; align-items: center; justify-content: space-between; padding: 10px 0; border-top: 1px solid #f1f5f9; }
  .btn { background: #0f766e; color: white; border: none; border-radius: 8px; padding: 8px 14px; font-size: 13px; cursor: pointer; }
</style>
</head>
<body>
  <div class="card">
    <h2>Interactive Focus Timer</h2>
    <p>A lightweight 25-minute sprint timer running inside the Artifact preview.</p>
    <div class="row">
      <strong id="timer" style="font-size:24px;font-variant-numeric:tabular-nums;">25:00</strong>
      <button class="btn" id="toggle">Start</button>
    </div>
  </div>
  <script>
    let seconds = 1500, running = false, iv = null;
    const el = document.getElementById('timer');
    const btn = document.getElementById('toggle');
    btn.onclick = () => {
      running = !running;
      btn.textContent = running ? 'Pause' : 'Start';
      if (running) {
        iv = setInterval(() => {
          if (seconds > 0) seconds--;
          const m = String(Math.floor(seconds / 60)).padStart(2, '0');
          const s = String(seconds % 60).padStart(2, '0');
          el.textContent = m + ':' + s;
        }, 1000);
      } else clearInterval(iv);
    };
  </script>
</body>
</html>`;

  return [
    {
      id: 'conv_seed_artifact',
      title: 'Interactive Focus Timer Artifact',
      createdAt: now - day,
      updatedAt: now - 3_600_000,
      pinned: true,
      archived: false,
      model: 'gemini-4-hydrogen',
      messages: [
        {
          id: 'msg_seed_1',
          role: 'user',
          content: 'Build a clean interactive 25-minute focus timer widget I can preview right here.',
          createdAt: now - 3_660_000,
        },
        {
          id: 'msg_seed_2',
          role: 'assistant',
          content: `Here is a self-contained **Interactive Focus Timer** built with clean HTML, CSS, and JavaScript. You can test the Start/Pause controls directly inside the Artifact preview panel.\n\n<artifact id="focus-timer" type="html" title="Interactive Focus Timer">\n${sampleHtml}\n</artifact>\n\nYou can also switch to the **Code** tab in the Artifact panel to inspect, copy, or download the standalone HTML file.`,
          createdAt: now - 3_600_000,
          model: 'gemini-4-hydrogen',
        },
      ],
    },
    {
      id: 'conv_seed_notes',
      title: 'Product Launch Checklist',
      createdAt: now - 2 * day,
      updatedAt: now - day,
      pinned: false,
      archived: false,
      model: 'gemini-4-hydrogen',
      messages: [
        {
          id: 'msg_seed_3',
          role: 'user',
          content: 'Draft a concise pre-launch QA checklist for a mobile-first web app.',
          createdAt: now - day - 60_000,
        },
        {
          id: 'msg_seed_4',
          role: 'assistant',
          content: `Here is a streamlined pre-launch checklist tailored for mobile-responsive web apps:\n\n### 1. Viewport & Touch Ergonomics\n- Verify \`100dvh\` layout behavior when the Android virtual keyboard opens.\n- Ensure interactive buttons meet a **44x44px** minimum touch target.\n- Confirm zero horizontal scrolling at \`390px\` width.\n\n### 2. Resilience & States\n- Test offline/network error recovery with clear retry actions.\n- Validate light and dark theme contrast across all inputs and drawers.`,
          createdAt: now - day,
          model: 'gemini-4-hydrogen',
        },
      ],
    },
  ];
}
