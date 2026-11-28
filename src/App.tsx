import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Clapperboard,
  Code2,
  Cpu,
  Menu,
  MessageSquare,
  MessageSquarePlus,
  Moon,
  PanelLeft,
  Pin,
  PinOff,
  Sun,
} from 'lucide-react';
import type {
  ArtifactItem,
  Attachment,
  ChatMessage,
  Conversation,
  GroundingSource,
  ModelId,
  ThemeMode,
  ThinkingDepth,
} from './types/chat';
import type {
  ModelSlotConfig,
  ResponseProviderMeta,
  RouterPublicState,
  RoutingMode,
  SpendingLimitsConfig,
} from './types/models';
import type { ScriptDashboardFilter, ScriptProject } from './types/scriptwriter';
import {
  createConversation,
  deleteConversationById,
  deleteMessageFromConversation,
  deriveTitleFromPrompt,
  editUserMessageAndTruncate,
  filterAndSortConversations,
  generateId,
  parseMessageContentAndArtifacts,
  prepareRegenerateFromAssistantMessage,
  renameConversation,
  toggleArchiveConversation,
  togglePinConversation,
} from './utils/chatLogic';
import {
  applyAndSaveTheme,
  loadActiveConversationId,
  loadConversations,
  loadTheme,
  saveActiveConversationId,
  saveConversations,
} from './utils/storage';
import {
  loadActiveScriptId,
  loadScriptProjects,
  saveActiveScriptId,
  saveScriptProjects,
} from './utils/scriptStorage';
import { Sidebar, type WorkspaceMode } from './components/Sidebar';
import { WelcomeScreen } from './components/WelcomeScreen';
import { MessageItem } from './components/MessageItem';
import { ChatComposer } from './components/ChatComposer';
import { ArtifactPanel } from './components/ArtifactPanel';
import {
  ScriptwriterWorkspace,
  type ScriptwriterTab,
} from './components/scriptwriter/ScriptwriterWorkspace';
import { ModelsDashboard } from './components/ModelsDashboard';

const WORKSPACE_MODE_KEY = 'my_ai_workspace_mode_v1';

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [conversations, setConversations] = useState<Conversation[]>(() => loadConversations());
  const [activeId, setActiveId] = useState<string | null>(() => {
    const saved = loadActiveConversationId();
    return saved;
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDesktopSidebarCollapsed, setIsDesktopSidebarCollapsed] = useState(false);

  const [model, setModel] = useState<ModelId>('gemini-4-hydrogen');
  const [thinkingDepth, setThinkingDepth] = useState<ThinkingDepth>('medium');
  const [webSearch, setWebSearch] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);

  const [routerState, setRouterState] = useState<RouterPublicState | null>(null);
  const [isRouterLoading, setIsRouterLoading] = useState(false);
  const [routingMode, setRoutingMode] = useState<RoutingMode>('auto');
  const [manualSlotId, setManualSlotId] = useState<string>('slot-1');

  const [activeArtifact, setActiveArtifact] = useState<ArtifactItem | null>(null);

  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>(() => {
    try {
      const saved = localStorage.getItem(WORKSPACE_MODE_KEY);
      if (saved === 'scriptwriter' || saved === 'models') return saved;
      return 'chat';
    } catch {
      return 'chat';
    }
  });
  const [scriptProjects, setScriptProjects] = useState<ScriptProject[]>(() =>
    loadScriptProjects()
  );
  const [activeScriptId, setActiveScriptId] = useState<string | null>(() =>
    loadActiveScriptId()
  );
  const [scriptDashboardFilter, setScriptDashboardFilter] =
    useState<ScriptDashboardFilter>('all');
  const [scriptTab, setScriptTab] = useState<ScriptwriterTab>('editor');
  const [newScriptNonce, setNewScriptNonce] = useState(0);

  const abortControllerRef = useRef<AbortController | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const shouldAutoScrollRef = useRef(true);

  useEffect(() => {
    applyAndSaveTheme(theme);
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(WORKSPACE_MODE_KEY, workspaceMode);
    } catch {
      // ignore storage errors
    }
  }, [workspaceMode]);

  useEffect(() => {
    saveScriptProjects(scriptProjects);
  }, [scriptProjects]);

  useEffect(() => {
    saveActiveScriptId(activeScriptId);
  }, [activeScriptId]);

  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  useEffect(() => {
    saveActiveConversationId(activeId);
  }, [activeId]);

  const fetchRouterState = useCallback(async () => {
    setIsRouterLoading(true);
    try {
      const res = await fetch('/api/models/state');
      if (!res.ok) return;
      const data = (await res.json()) as RouterPublicState;
      setRouterState(data);
      setRoutingMode(data.routingMode);
      setManualSlotId(data.manualSlotId);
    } catch {
      // ignore transient startup fetch errors
    } finally {
      setIsRouterLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRouterState();
  }, [fetchRouterState]);

  const saveRouterConfig = useCallback(
    async (payload: {
      slots?: ModelSlotConfig[];
      routingMode?: RoutingMode;
      manualSlotId?: string;
      spendingLimits?: SpendingLimitsConfig;
    }): Promise<RouterPublicState> => {
      const res = await fetch('/api/models/config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Failed to save model router configuration.');
      }
      const nextState = data as RouterPublicState;
      setRouterState(nextState);
      setRoutingMode(nextState.routingMode);
      setManualSlotId(nextState.manualSlotId);
      return nextState;
    },
    []
  );

  const testRouterSlot = useCallback(async (slotId: string) => {
    const res = await fetch('/api/models/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ slotId }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Connection test failed.');
    }
    if (data.state) {
      setRouterState(data.state as RouterPublicState);
    }
  }, []);

  const testAllConfiguredSlots = useCallback(async () => {
    const res = await fetch('/api/models/test', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ allConfigured: true }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || 'Connection tests failed.');
    }
    if (data.state) {
      setRouterState(data.state as RouterPublicState);
    }
  }, []);

  const resetRouterUsage = useCallback(async () => {
    const res = await fetch('/api/models/reset-usage', { method: 'POST' });
    if (res.ok) {
      const data = (await res.json()) as RouterPublicState;
      setRouterState(data);
    }
  }, []);

  const handleRoutingModeChange = (nextMode: RoutingMode) => {
    setRoutingMode(nextMode);
    saveRouterConfig({ routingMode: nextMode }).catch(() => {});
  };

  const handleManualSlotChange = (nextSlotId: string) => {
    setManualSlotId(nextSlotId);
    saveRouterConfig({ manualSlotId: nextSlotId }).catch(() => {});
  };

  const activeScript = useMemo(
    () => scriptProjects.find((p) => p.id === activeScriptId) ?? null,
    [scriptProjects, activeScriptId]
  );

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId]
  );

  // Sync model selector with active conversation if present
  useEffect(() => {
    if (activeConversation) {
      setModel(activeConversation.model);
    }
  }, [activeConversation?.id]);

  // Clear artifact if it doesn't belong to the active conversation
  useEffect(() => {
    if (!activeArtifact || !activeConversation) {
      if (!activeConversation) setActiveArtifact(null);
      return;
    }
    const belongs = activeConversation.messages.some(
      (m) => m.id === activeArtifact.messageId
    );
    if (!belongs) {
      setActiveArtifact(null);
    }
  }, [activeConversation?.id, activeConversation?.messages]);

  const latestArtifactInConversation = useMemo(() => {
    if (!activeConversation) return null;
    for (let i = activeConversation.messages.length - 1; i >= 0; i--) {
      const msg = activeConversation.messages[i];
      if (msg.role === 'assistant' && msg.content) {
        const { artifacts } = parseMessageContentAndArtifacts(msg.content, msg.id);
        if (artifacts.length > 0) {
          return artifacts[artifacts.length - 1];
        }
      }
    }
    return null;
  }, [activeConversation]);

  const filteredConversations = useMemo(
    () => filterAndSortConversations(conversations, searchQuery, showArchived),
    [conversations, searchQuery, showArchived]
  );

  const activeCount = useMemo(
    () => conversations.filter((c) => !c.archived).length,
    [conversations]
  );
  const archivedCount = useMemo(
    () => conversations.filter((c) => c.archived).length,
    [conversations]
  );

  const scrollToBottomIfNeeded = useCallback(() => {
    if (shouldAutoScrollRef.current && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, []);

  const handleScrollContainer = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    shouldAutoScrollRef.current = distanceFromBottom < 120;
  };

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleNewChat = () => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
    }
    setActiveId(null);
    setActiveArtifact(null);
    setShowArchived(false);
  };

  const streamAssistantForConversation = async (
    targetConvId: string,
    historyMessages: ChatMessage[],
    useModel: ModelId,
    useWebSearch: boolean,
    useThinking: ThinkingDepth
  ) => {
    const assistantMsgId = generateId('msg');
    const placeholderAssistant: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
      model: useModel,
      webSearchUsed: useWebSearch,
      isStreaming: true,
    };

    setConversations((prev) =>
      prev.map((c) =>
        c.id === targetConvId
          ? {
              ...c,
              messages: [...historyMessages, placeholderAssistant],
              updatedAt: Date.now(),
            }
          : c
      )
    );

    shouldAutoScrollRef.current = true;
    setTimeout(scrollToBottomIfNeeded, 30);

    const controller = new AbortController();
    abortControllerRef.current = controller;
    setIsStreaming(true);

    let accumulatedContent = '';
    let autoOpenedArtifactId: string | null = null;

    try {
      const payloadMessages = historyMessages.map((m) => ({
        role: m.role,
        content: m.content,
        attachments: m.attachments?.map((a) => ({
          name: a.name,
          mimeType: a.mimeType,
          size: a.size,
          kind: a.kind,
          data: a.data,
        })),
      }));

      const res = await fetch('/api/chat/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: payloadMessages,
          model: useModel,
          routingMode,
          manualSlotId,
          webSearch: useWebSearch,
          thinkingDepth: useThinking,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        let errorMessage = `Request failed (${res.status})`;
        try {
          const errJson = await res.json();
          if (errJson?.error) errorMessage = errJson.error;
        } catch {
          // ignore JSON parse failure
        }
        throw new Error(errorMessage);
      }

      const reader = res.body?.getReader();
      if (!reader) {
        throw new Error('Streaming response body is unavailable.');
      }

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
          const jsonPart = line.slice(5).trim();
          if (!jsonPart) continue;

          let evt: {
            type?: string;
            text?: string;
            meta?: ResponseProviderMeta;
            sources?: GroundingSource[];
            queries?: string[];
            error?: string;
          };
          try {
            evt = JSON.parse(jsonPart);
          } catch {
            continue;
          }

          if (evt.type === 'provider' && evt.meta) {
            const meta = evt.meta;
            setConversations((prev) =>
              prev.map((c) =>
                c.id === targetConvId
                  ? {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.id === assistantMsgId
                          ? { ...m, model: meta.modelId, providerMeta: meta }
                          : m
                      ),
                    }
                  : c
              )
            );
          } else if (evt.type === 'chunk' && typeof evt.text === 'string') {
            accumulatedContent += evt.text;

            // Check if an explicit artifact started streaming and open panel on desktop
            const { artifacts } = parseMessageContentAndArtifacts(
              accumulatedContent,
              assistantMsgId
            );
            if (artifacts.length > 0) {
              const latest = artifacts[artifacts.length - 1];
              if (autoOpenedArtifactId !== latest.id || activeArtifact?.id === latest.id) {
                autoOpenedArtifactId = latest.id;
                if (window.innerWidth >= 1024) {
                  setActiveArtifact(latest);
                }
              }
            }

            setConversations((prev) =>
              prev.map((c) =>
                c.id === targetConvId
                  ? {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.id === assistantMsgId
                          ? { ...m, content: accumulatedContent }
                          : m
                      ),
                    }
                  : c
              )
            );
            scrollToBottomIfNeeded();
          } else if (evt.type === 'grounding') {
            setConversations((prev) =>
              prev.map((c) =>
                c.id === targetConvId
                  ? {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.id === assistantMsgId
                          ? {
                              ...m,
                              groundingSources: evt.sources || [],
                              searchQueries: evt.queries || [],
                            }
                          : m
                      ),
                    }
                  : c
              )
            );
          } else if (evt.type === 'error') {
            throw new Error(evt.error || 'Failed to generate response.');
          }
        }
      }
    } catch (err) {
      const isAbort = err instanceof DOMException && err.name === 'AbortError';
      if (!isAbort) {
        const message =
          err instanceof Error ? err.message : 'Network error while generating response.';
        setConversations((prev) =>
          prev.map((c) =>
            c.id === targetConvId
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === assistantMsgId
                      ? { ...m, error: message, isStreaming: false }
                      : m
                  ),
                }
              : c
          )
        );
      }
    } finally {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetConvId
            ? {
                ...c,
                updatedAt: Date.now(),
                messages: c.messages.map((m) =>
                  m.id === assistantMsgId ? { ...m, isStreaming: false } : m
                ),
              }
            : c
        )
      );
      setIsStreaming(false);
      abortControllerRef.current = null;
      fetchRouterState();
    }
  };

  const handleSendMessage = async (
    text: string,
    attachments: Attachment[],
    overrideWebSearch?: boolean
  ) => {
    const useSearch = overrideWebSearch !== undefined ? overrideWebSearch : webSearch;
    if (overrideWebSearch !== undefined) {
      setWebSearch(overrideWebSearch);
    }

    const userMessage: ChatMessage = {
      id: generateId('msg'),
      role: 'user',
      content: text,
      createdAt: Date.now(),
      attachments: attachments.length > 0 ? attachments : undefined,
    };

    let targetConvId = activeId;
    let updatedMessages: ChatMessage[] = [];

    if (!activeConversation) {
      const newTitle = deriveTitleFromPrompt(
        text || attachments[0]?.name || 'New Chat'
      );
      const newConv = createConversation(newTitle, model);
      newConv.messages = [userMessage];
      targetConvId = newConv.id;
      updatedMessages = newConv.messages;
      setConversations((prev) => [newConv, ...prev]);
      setActiveId(newConv.id);
      setShowArchived(false);
    } else {
      targetConvId = activeConversation.id;
      updatedMessages = [...activeConversation.messages, userMessage];
      const shouldAutoTitle =
        activeConversation.title === 'New Chat' &&
        activeConversation.messages.length === 0;
      const updatedTitle = shouldAutoTitle
        ? deriveTitleFromPrompt(text || attachments[0]?.name || 'New Chat')
        : activeConversation.title;

      setConversations((prev) =>
        prev.map((c) =>
          c.id === targetConvId
            ? {
                ...c,
                title: updatedTitle,
                messages: updatedMessages,
                updatedAt: Date.now(),
                model,
              }
            : c
        )
      );
    }

    if (targetConvId) {
      await streamAssistantForConversation(
        targetConvId,
        updatedMessages,
        model,
        useSearch,
        thinkingDepth
      );
    }
  };

  const handleEditMessage = async (messageId: string, newContent: string) => {
    if (!activeConversation || isStreaming) return;
    const editedConv = editUserMessageAndTruncate(
      activeConversation,
      messageId,
      newContent
    );
    setConversations((prev) =>
      prev.map((c) => (c.id === activeConversation.id ? editedConv : c))
    );
    await streamAssistantForConversation(
      editedConv.id,
      editedConv.messages,
      model,
      webSearch,
      thinkingDepth
    );
  };

  const handleDeleteMessage = (messageId: string) => {
    if (!activeConversation || isStreaming) return;
    const updated = deleteMessageFromConversation(activeConversation, messageId);
    setConversations((prev) =>
      prev.map((c) => (c.id === activeConversation.id ? updated : c))
    );
    if (activeArtifact?.messageId === messageId) {
      setActiveArtifact(null);
    }
  };

  const handleRegenerateMessage = async (assistantMessageId: string) => {
    if (!activeConversation || isStreaming) return;
    const sliced = prepareRegenerateFromAssistantMessage(
      activeConversation,
      assistantMessageId
    );
    if (sliced.messages.length === 0) return;

    setConversations((prev) =>
      prev.map((c) => (c.id === activeConversation.id ? sliced : c))
    );
    if (activeArtifact?.messageId === assistantMessageId) {
      setActiveArtifact(null);
    }

    await streamAssistantForConversation(
      sliced.id,
      sliced.messages,
      model,
      webSearch,
      thinkingDepth
    );
  };

  const handleDeleteConversation = (id: string) => {
    if (id === activeId && isStreaming) {
      abortControllerRef.current?.abort();
    }
    const remaining = deleteConversationById(conversations, id);
    setConversations(remaining);
    if (activeId === id) {
      setActiveId(null);
      setActiveArtifact(null);
    }
  };

  const handleModelChange = (newModel: ModelId) => {
    setModel(newModel);
    if (activeConversation) {
      setConversations((prev) =>
        prev.map((c) => (c.id === activeConversation.id ? { ...c, model: newModel } : c))
      );
    }
  };

  const handleUpsertScriptProject = (project: ScriptProject) => {
    setScriptProjects((prev) => {
      const exists = prev.some((p) => p.id === project.id);
      if (exists) {
        return prev.map((p) => (p.id === project.id ? project : p));
      }
      return [project, ...prev];
    });
    setActiveScriptId(project.id);
  };

  const handleDeleteScriptProject = (id: string) => {
    setScriptProjects((prev) => prev.filter((p) => p.id !== id));
    if (activeScriptId === id) {
      setActiveScriptId(null);
    }
  };

  const handleNewScript = () => {
    setWorkspaceMode('scriptwriter');
    setActiveScriptId(null);
    setScriptTab('editor');
    setNewScriptNonce((n) => n + 1);
  };

  const handleSelectScriptProject = (id: string) => {
    setWorkspaceMode('scriptwriter');
    setActiveScriptId(id);
    setScriptTab('editor');
  };

  const handleOpenScriptDashboard = () => {
    setWorkspaceMode('scriptwriter');
    setScriptTab('dashboard');
  };

  return (
    <div className="h-dvh w-full flex overflow-hidden bg-[#F8F9FA] dark:bg-[#111214] text-zinc-900 dark:text-zinc-100">
      <Sidebar
        workspaceMode={workspaceMode}
        onWorkspaceModeChange={setWorkspaceMode}
        conversations={filteredConversations}
        activeId={activeId}
        searchQuery={searchQuery}
        showArchived={showArchived}
        theme={theme}
        isOpenMobile={isMobileSidebarOpen}
        isCollapsedDesktop={isDesktopSidebarCollapsed}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onSelectConversation={(id) => {
          if (isStreaming) {
            abortControllerRef.current?.abort();
          }
          setWorkspaceMode('chat');
          setActiveId(id);
        }}
        onNewChat={() => {
          setWorkspaceMode('chat');
          handleNewChat();
        }}
        onSearchChange={setSearchQuery}
        onToggleArchivedView={setShowArchived}
        onRenameConversation={(id, title) =>
          setConversations((prev) => renameConversation(prev, id, title))
        }
        onTogglePin={(id) =>
          setConversations((prev) => togglePinConversation(prev, id))
        }
        onToggleArchive={(id) =>
          setConversations((prev) => toggleArchiveConversation(prev, id))
        }
        onDeleteConversation={handleDeleteConversation}
        onToggleTheme={handleToggleTheme}
        activeCount={activeCount}
        archivedCount={archivedCount}
        scriptProjects={scriptProjects}
        activeScriptId={activeScriptId}
        onNewScript={handleNewScript}
        onSelectScriptProject={handleSelectScriptProject}
        onOpenScriptDashboard={handleOpenScriptDashboard}
        routerState={routerState}
      />

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 h-full flex">
        <main className="flex-1 min-w-0 h-full flex flex-col">
          {/* Compact Top Bar (<= 56px height) */}
          <header className="h-14 shrink-0 px-3 sm:px-5 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-[#F8F9FA]/90 dark:bg-[#111214]/90 backdrop-blur-md flex items-center justify-between gap-2 sm:gap-3 pt-safe">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setIsMobileSidebarOpen(true)}
                aria-label="Open navigation sidebar"
                className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => setIsDesktopSidebarCollapsed((v) => !v)}
                aria-label={isDesktopSidebarCollapsed ? 'Show sidebar' : 'Hide sidebar'}
                className="hidden lg:flex min-w-[38px] min-h-[38px] items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
              >
                <PanelLeft className="w-4 h-4" />
              </button>

              <span className="hidden sm:inline text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                {workspaceMode === 'models'
                  ? 'Model Status & Fallback'
                  : workspaceMode === 'scriptwriter'
                    ? activeScript?.title || 'YouTube Scriptwriter'
                    : activeConversation
                      ? activeConversation.title
                      : 'My AI'}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {/* Compact mobile workspace switcher */}
              <div className="lg:hidden flex items-center p-0.5 rounded-lg bg-zinc-200/80 dark:bg-zinc-800">
                <button
                  type="button"
                  onClick={() => setWorkspaceMode('chat')}
                  aria-label="Switch to Chat"
                  aria-pressed={workspaceMode === 'chat'}
                  className={`min-h-[32px] px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1 cursor-pointer ${
                    workspaceMode === 'chat'
                      ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Chat</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspaceMode('scriptwriter')}
                  aria-label="Switch to Scriptwriter"
                  aria-pressed={workspaceMode === 'scriptwriter'}
                  className={`min-h-[32px] px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1 cursor-pointer ${
                    workspaceMode === 'scriptwriter'
                      ? 'bg-white dark:bg-zinc-900 text-teal-800 dark:text-teal-300 shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <Clapperboard className="w-3.5 h-3.5" />
                  <span>Scripts</span>
                </button>
                <button
                  type="button"
                  onClick={() => setWorkspaceMode('models')}
                  aria-label="Switch to Models"
                  aria-pressed={workspaceMode === 'models'}
                  className={`min-h-[32px] px-2 py-1 rounded-md text-xs font-medium flex items-center gap-1 cursor-pointer ${
                    workspaceMode === 'models'
                      ? 'bg-white dark:bg-zinc-900 text-teal-800 dark:text-teal-300 shadow-xs'
                      : 'text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  <Cpu className="w-3.5 h-3.5" />
                  <span>Models</span>
                </button>
              </div>

              {workspaceMode === 'chat' && activeConversation && (
                <>
                  {!activeConversation.archived && (
                    <button
                      type="button"
                      onClick={() =>
                        setConversations((prev) =>
                          togglePinConversation(prev, activeConversation.id)
                        )
                      }
                      aria-label={
                        activeConversation.pinned
                          ? 'Unpin current chat'
                          : 'Pin current chat'
                      }
                      className={`hidden sm:flex min-w-[38px] min-h-[38px] items-center justify-center rounded-xl transition-colors cursor-pointer ${
                        activeConversation.pinned
                          ? 'text-teal-700 dark:text-teal-400 bg-teal-700/10 dark:bg-teal-500/15'
                          : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {activeConversation.pinned ? (
                        <PinOff className="w-4 h-4" />
                      ) : (
                        <Pin className="w-4 h-4" />
                      )}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setConversations((prev) =>
                        toggleArchiveConversation(prev, activeConversation.id)
                      )
                    }
                    aria-label={
                      activeConversation.archived
                        ? 'Unarchive current chat'
                        : 'Archive current chat'
                    }
                    className="hidden sm:flex min-w-[38px] min-h-[38px] items-center justify-center rounded-xl text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                  >
                    {activeConversation.archived ? (
                      <ArchiveRestore className="w-4 h-4" />
                    ) : (
                      <Archive className="w-4 h-4" />
                    )}
                  </button>
                </>
              )}

              {workspaceMode === 'chat' &&
                latestArtifactInConversation &&
                !activeArtifact && (
                  <button
                    type="button"
                    onClick={() => setActiveArtifact(latestArtifactInConversation)}
                    aria-label="Open artifact preview"
                    className="min-h-[38px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#191A1E] hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Code2 className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                    <span>Artifact</span>
                  </button>
                )}

              <button
                type="button"
                onClick={handleToggleTheme}
                aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
                className={`${isDesktopSidebarCollapsed ? 'flex' : 'flex lg:hidden'} min-w-[40px] min-h-[40px] items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition-colors cursor-pointer`}
              >
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-amber-400" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>

              {workspaceMode === 'chat' && activeConversation && (
                <button
                  type="button"
                  onClick={handleNewChat}
                  aria-label="Start new chat"
                  className="lg:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                >
                  <MessageSquarePlus className="w-5 h-5" />
                </button>
              )}
            </div>
          </header>

          {workspaceMode === 'models' ? (
            <ModelsDashboard
              routerState={routerState}
              isLoading={isRouterLoading}
              onRefreshState={fetchRouterState}
              onSaveConfig={saveRouterConfig}
              onTestSlot={testRouterSlot}
              onTestAllConfigured={testAllConfiguredSlots}
              onResetUsage={resetRouterUsage}
            />
          ) : workspaceMode === 'scriptwriter' ? (
            <div className="flex-1 min-h-0 flex flex-col">
              <ScriptwriterWorkspace
                projects={scriptProjects}
                activeProjectId={activeScriptId}
                dashboardFilter={scriptDashboardFilter}
                model={model}
                routingMode={routingMode}
                manualSlotId={manualSlotId}
                onRouterUsed={fetchRouterState}
                activeTab={scriptTab}
                onTabChange={setScriptTab}
                onDashboardFilterChange={setScriptDashboardFilter}
                onSelectProject={setActiveScriptId}
                onUpsertProject={handleUpsertScriptProject}
                onDeleteProject={handleDeleteScriptProject}
                newScriptNonce={newScriptNonce}
              />
            </div>
          ) : (
            <>
              {/* Scrollable Message Viewport or Welcome Screen */}
              {!activeConversation || activeConversation.messages.length === 0 ? (
                <div className="flex-1 overflow-y-auto flex flex-col">
                  <WelcomeScreen
                    onSelectPrompt={(prompt, enableWebSearch) =>
                      handleSendMessage(prompt, [], enableWebSearch)
                    }
                  />
                </div>
              ) : (
                <div
                  ref={scrollContainerRef}
                  onScroll={handleScrollContainer}
                  className="flex-1 overflow-y-auto"
                >
                  <div className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
                    {activeConversation.messages.map((msg, idx) => (
                      <MessageItem
                        key={msg.id}
                        message={msg}
                        messageIndex={idx}
                        activeArtifactId={activeArtifact?.id ?? null}
                        isBusy={isStreaming}
                        onEditMessage={handleEditMessage}
                        onDeleteMessage={handleDeleteMessage}
                        onRegenerateMessage={handleRegenerateMessage}
                        onOpenArtifact={(art) => setActiveArtifact(art)}
                      />
                    ))}
                    <div ref={messagesEndRef} className="h-2" />
                  </div>
                </div>
              )}

              {/* Composer */}
              <ChatComposer
                model={model}
                thinkingDepth={thinkingDepth}
                webSearch={webSearch}
                isStreaming={isStreaming}
                routerState={routerState}
                routingMode={routingMode}
                manualSlotId={manualSlotId}
                onRoutingModeChange={handleRoutingModeChange}
                onManualSlotChange={handleManualSlotChange}
                onOpenModelsDashboard={() => setWorkspaceMode('models')}
                onModelChange={handleModelChange}
                onThinkingChange={setThinkingDepth}
                onToggleWebSearch={() => setWebSearch((v) => !v)}
                onSend={(text, attachments) => handleSendMessage(text, attachments)}
                onStopStreaming={() => abortControllerRef.current?.abort()}
              />
            </>
          )}
        </main>

        {/* Artifact Split Panel / Mobile Fullscreen Preview (Chat mode only) */}
        {workspaceMode === 'chat' && (
          <ArtifactPanel
            artifact={activeArtifact}
            onClose={() => setActiveArtifact(null)}
          />
        )}
      </div>
    </div>
  );
}
