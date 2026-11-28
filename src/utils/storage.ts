import type { Conversation, ThemeMode } from '../types/chat';
import { createSeedConversations } from './chatLogic';

const CONVERSATIONS_KEY = 'my_ai_conversations_v1';
const ACTIVE_ID_KEY = 'my_ai_active_conv_v1';
const THEME_KEY = 'my_ai_theme_v1';

export function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(CONVERSATIONS_KEY);
    if (!raw) {
      const seeded = createSeedConversations();
      saveConversations(seeded);
      return seeded;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return createSeedConversations();
    }
    return parsed.map((conv) => ({
      ...conv,
      messages: Array.isArray(conv.messages)
        ? conv.messages.map((m: Record<string, unknown>) => ({
            ...m,
            isStreaming: false,
          }))
        : [],
    }));
  } catch {
    return createSeedConversations();
  }
}

export function saveConversations(conversations: Conversation[]): void {
  try {
    // Strip transient streaming flags before persisting
    const serializable = conversations.map((conv) => ({
      ...conv,
      messages: conv.messages.map((m) => ({
        ...m,
        isStreaming: undefined,
      })),
    }));
    localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(serializable));
  } catch {
    // Ignore storage quota errors gracefully if large attachments fill localStorage
  }
}

export function loadActiveConversationId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_ID_KEY);
  } catch {
    return null;
  }
}

export function saveActiveConversationId(id: string | null): void {
  try {
    if (id) {
      localStorage.setItem(ACTIVE_ID_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_ID_KEY);
    }
  } catch {
    // ignore
  }
}

export function loadTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // ignore
  }
  return 'light';
}

export function applyAndSaveTheme(theme: ThemeMode): void {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}
