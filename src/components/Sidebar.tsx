import React, { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Bookmark,
  Check,
  Clapperboard,
  Cpu,
  FilePlus2,
  LayoutDashboard,
  MessageSquare,
  MessageSquarePlus,
  Moon,
  MoreHorizontal,
  Pencil,
  Pin,
  PinOff,
  Search,
  Sparkles,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type { Conversation, ThemeMode } from '../types/chat';
import type { RouterPublicState } from '../types/models';
import type { ScriptProject } from '../types/scriptwriter';
import { countWords, SCRIPT_CATEGORIES } from '../utils/scriptLogic';

export type WorkspaceMode = 'chat' | 'scriptwriter' | 'models';

interface SidebarProps {
  workspaceMode: WorkspaceMode;
  onWorkspaceModeChange: (mode: WorkspaceMode) => void;
  conversations: Conversation[];
  activeId: string | null;
  searchQuery: string;
  showArchived: boolean;
  theme: ThemeMode;
  isOpenMobile: boolean;
  isCollapsedDesktop: boolean;
  onCloseMobile: () => void;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onSearchChange: (q: string) => void;
  onToggleArchivedView: (archived: boolean) => void;
  onRenameConversation: (id: string, title: string) => void;
  onTogglePin: (id: string) => void;
  onToggleArchive: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onToggleTheme: () => void;
  activeCount: number;
  archivedCount: number;
  scriptProjects: ScriptProject[];
  activeScriptId: string | null;
  onNewScript: () => void;
  onSelectScriptProject: (id: string) => void;
  onOpenScriptDashboard: () => void;
  routerState?: RouterPublicState | null;
}

function formatRelativeTime(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export const Sidebar: React.FC<SidebarProps> = ({
  workspaceMode,
  onWorkspaceModeChange,
  conversations,
  activeId,
  searchQuery,
  showArchived,
  theme,
  isOpenMobile,
  isCollapsedDesktop,
  onCloseMobile,
  onSelectConversation,
  onNewChat,
  onSearchChange,
  onToggleArchivedView,
  onRenameConversation,
  onTogglePin,
  onToggleArchive,
  onDeleteConversation,
  onToggleTheme,
  activeCount,
  archivedCount,
  scriptProjects,
  activeScriptId,
  onNewScript,
  onSelectScriptProject,
  onOpenScriptDashboard,
  routerState,
}) => {
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [scriptSearchQuery, setScriptSearchQuery] = useState('');
  const renameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (renamingId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingId]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && !target.closest('[data-conv-menu]')) {
        setMenuOpenId(null);
        setConfirmDeleteId(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const startRename = (conv: Conversation) => {
    setMenuOpenId(null);
    setConfirmDeleteId(null);
    setRenamingId(conv.id);
    setRenameDraft(conv.title);
  };

  const commitRename = (id: string) => {
    if (renameDraft.trim()) {
      onRenameConversation(id, renameDraft.trim());
    }
    setRenamingId(null);
  };

  const pinnedList = conversations.filter((c) => c.pinned);
  const regularList = conversations.filter((c) => !c.pinned);

  const renderConversationRow = (conv: Conversation) => {
    const isActive = conv.id === activeId;
    const isRenaming = renamingId === conv.id;
    const isMenuOpen = menuOpenId === conv.id;
    const isConfirmingDelete = confirmDeleteId === conv.id;

    return (
      <div
        key={conv.id}
        data-conv-menu
        className={`group relative rounded-xl transition-colors ${
          isActive
            ? 'bg-zinc-200/80 dark:bg-zinc-800/90 text-zinc-950 dark:text-white'
            : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/50'
        }`}
      >
        {isRenaming ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              commitRename(conv.id);
            }}
            className="flex items-center gap-1.5 px-2.5 py-2"
          >
            <input
              ref={renameInputRef}
              type="text"
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setRenamingId(null);
                }
              }}
              aria-label={`Rename ${conv.title}`}
              className="w-full min-w-0 bg-white dark:bg-zinc-900 border border-teal-600/60 dark:border-teal-500/60 rounded-lg px-2.5 py-1.5 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none"
            />
            <button
              type="submit"
              aria-label={`Save name for ${conv.title}`}
              className="p-1.5 rounded-lg bg-teal-600 text-white hover:bg-teal-700 shrink-0 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setRenamingId(null)}
              aria-label="Cancel rename"
              className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-200 dark:hover:bg-zinc-700 shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </form>
        ) : (
          <div className="flex items-center">
            <button
              type="button"
              onClick={() => {
                onSelectConversation(conv.id);
                onCloseMobile();
              }}
              className="flex-1 min-w-0 text-left px-3 py-2.5 min-h-[44px] flex flex-col justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-600 rounded-xl"
            >
              <div className="flex items-center gap-1.5 min-w-0">
                {conv.pinned && (
                  <Pin className="w-3 h-3 text-teal-700 dark:text-teal-400 shrink-0" aria-hidden="true" />
                )}
                <span className="text-[13.5px] font-medium truncate">{conv.title}</span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                <span>{conv.messages.length} msgs</span>
                <span aria-hidden="true">·</span>
                <span>{formatRelativeTime(conv.updatedAt)}</span>
              </div>
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setConfirmDeleteId(null);
                setMenuOpenId(isMenuOpen ? null : conv.id);
              }}
              aria-label={`Actions for ${conv.title}`}
              aria-expanded={isMenuOpen}
              className={`mr-1.5 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-300/50 dark:hover:bg-zinc-700/60 transition-opacity cursor-pointer shrink-0 ${
                isMenuOpen || isActive ? 'opacity-100' : 'opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100'
              }`}
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </div>
        )}

        {isMenuOpen && (
          <div
            role="menu"
            className="absolute right-2 top-11 z-30 w-48 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1E2024] shadow-lg py-1.5 text-sm"
          >
            {isConfirmingDelete ? (
              <div className="px-3 py-2 space-y-2">
                <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Delete this chat permanently?
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpenId(null);
                      setConfirmDeleteId(null);
                      onDeleteConversation(conv.id);
                    }}
                    aria-label={`Confirm delete ${conv.title}`}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium hover:bg-red-700 cursor-pointer"
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-xs font-medium hover:bg-zinc-200 dark:hover:bg-zinc-700 cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => startRename(conv)}
                  aria-label={`Rename ${conv.title}`}
                  className="w-full px-3 py-2 text-left flex items-center gap-2.5 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  <Pencil className="w-4 h-4 text-zinc-500" />
                  <span>Rename</span>
                </button>
                {!conv.archived && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpenId(null);
                      onTogglePin(conv.id);
                    }}
                    aria-label={`${conv.pinned ? 'Unpin' : 'Pin'} ${conv.title}`}
                    className="w-full px-3 py-2 text-left flex items-center gap-2.5 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                  >
                    {conv.pinned ? (
                      <>
                        <PinOff className="w-4 h-4 text-zinc-500" />
                        <span>Unpin chat</span>
                      </>
                    ) : (
                      <>
                        <Pin className="w-4 h-4 text-zinc-500" />
                        <span>Pin chat</span>
                      </>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpenId(null);
                    onToggleArchive(conv.id);
                  }}
                  aria-label={`${conv.archived ? 'Unarchive' : 'Archive'} ${conv.title}`}
                  className="w-full px-3 py-2 text-left flex items-center gap-2.5 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  {conv.archived ? (
                    <>
                      <ArchiveRestore className="w-4 h-4 text-zinc-500" />
                      <span>Unarchive</span>
                    </>
                  ) : (
                    <>
                      <Archive className="w-4 h-4 text-zinc-500" />
                      <span>Archive</span>
                    </>
                  )}
                </button>
                <div className="my-1 border-t border-zinc-200 dark:border-zinc-800" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => setConfirmDeleteId(conv.id)}
                  aria-label={`Delete ${conv.title}`}
                  className="w-full px-3 py-2 text-left flex items-center gap-2.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Delete</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>
    );
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#F1F3F5] dark:bg-[#17181B] border-r border-zinc-200 dark:border-zinc-800/90 select-none">
      {/* Brand + New Chat */}
      <div className="p-3.5 pt-safe space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 px-1">
            <div className="w-7 h-7 rounded-lg bg-teal-700 dark:bg-teal-600 text-white flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <span className="font-semibold text-[15px] tracking-tight text-zinc-900 dark:text-zinc-100 whitespace-nowrap">
              My AI
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close sidebar"
            className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Workspace Switcher */}
        <div
          role="tablist"
          aria-label="Workspace section"
          className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-zinc-200/80 dark:bg-zinc-800/90"
        >
          <button
            type="button"
            role="tab"
            aria-selected={workspaceMode === 'chat'}
            onClick={() => {
              onWorkspaceModeChange('chat');
              onCloseMobile();
            }}
            className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              workspaceMode === 'chat'
                ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 shrink-0" />
            <span>Chat</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={workspaceMode === 'scriptwriter'}
            onClick={() => {
              onWorkspaceModeChange('scriptwriter');
              onCloseMobile();
            }}
            className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              workspaceMode === 'scriptwriter'
                ? 'bg-white dark:bg-zinc-900 text-teal-800 dark:text-teal-300 shadow-xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            <Clapperboard className="w-3.5 h-3.5 shrink-0" />
            <span>Scripts</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={workspaceMode === 'models'}
            onClick={() => {
              onWorkspaceModeChange('models');
              onCloseMobile();
            }}
            className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              workspaceMode === 'models'
                ? 'bg-white dark:bg-zinc-900 text-teal-800 dark:text-teal-300 shadow-xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            <Cpu className="w-3.5 h-3.5 shrink-0" />
            <span>Models</span>
          </button>
        </div>

        {workspaceMode === 'chat' ? (
          <>
            <button
              type="button"
              onClick={() => {
                onNewChat();
                onCloseMobile();
              }}
              className="w-full min-h-[44px] px-3.5 py-2.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 font-medium text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <MessageSquarePlus className="w-4 h-4 shrink-0" />
              <span>New chat</span>
            </button>

            {/* Search history */}
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search history..."
                aria-label="Search conversation history"
                className="w-full min-h-[40px] pl-9 pr-8 py-1.5 rounded-xl bg-white dark:bg-[#111214] border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-teal-600 dark:focus:border-teal-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Active / Archived tabs */}
            <div
              role="tablist"
              aria-label="Conversation filter"
              className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-200/70 dark:bg-zinc-800/80"
            >
              <button
                type="button"
                role="tab"
                aria-selected={!showArchived}
                onClick={() => onToggleArchivedView(false)}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  !showArchived
                    ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                Chats ({activeCount})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={showArchived}
                onClick={() => onToggleArchivedView(true)}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  showArchived
                    ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                Archived ({archivedCount})
              </button>
            </div>
          </>
        ) : workspaceMode === 'scriptwriter' ? (
          <>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onNewScript();
                  onCloseMobile();
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 font-medium text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <FilePlus2 className="w-4 h-4 shrink-0" />
                <span>New Script</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onOpenScriptDashboard();
                  onCloseMobile();
                }}
                className="min-h-[44px] px-3 py-2 rounded-xl bg-white dark:bg-[#111214] border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 font-medium text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
              >
                <LayoutDashboard className="w-4 h-4 shrink-0 text-teal-700 dark:text-teal-400" />
                <span>Dashboard</span>
              </button>
            </div>

            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={scriptSearchQuery}
                onChange={(e) => setScriptSearchQuery(e.target.value)}
                placeholder="Search scripts..."
                aria-label="Search script projects"
                className="w-full min-h-[40px] pl-9 pr-8 py-1.5 rounded-xl bg-white dark:bg-[#111214] border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:border-teal-600 dark:focus:border-teal-500"
              />
              {scriptSearchQuery && (
                <button
                  type="button"
                  onClick={() => setScriptSearchQuery('')}
                  aria-label="Clear script search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-md text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111214] p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-zinc-500 dark:text-zinc-400">Routing</span>
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                {routerState?.routingMode === 'manual' ? 'Manual Slot' : 'Auto Fallback'}
              </span>
            </div>
            <div className="flex items-center justify-between tabular-nums">
              <span className="text-zinc-500 dark:text-zinc-400">Connected</span>
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                {routerState
                  ? `${Object.values(routerState.statuses).filter((s) => s.status === 'connected').length} / 12`
                  : '0 / 12'}
              </span>
            </div>
            <div className="flex items-center justify-between tabular-nums">
              <span className="text-zinc-500 dark:text-zinc-400">Today Spend</span>
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                ${(routerState?.usage.dailyCostUsd ?? 0).toFixed(4)}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Main list area */}
      {workspaceMode === 'chat' ? (
        <nav aria-label="Conversations" className="flex-1 overflow-y-auto px-2.5 pb-4 space-y-4">
          {conversations.length === 0 ? (
            <div className="px-3 py-8 text-center">
              <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                {searchQuery
                  ? 'No matching conversations found.'
                  : showArchived
                    ? 'No archived conversations yet.'
                    : 'No conversations yet.'}
              </p>
            </div>
          ) : (
            <>
              {pinnedList.length > 0 && (
                <div className="space-y-1">
                  <div className="px-3 py-1 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                    Pinned
                  </div>
                  {pinnedList.map(renderConversationRow)}
                </div>
              )}
              {regularList.length > 0 && (
                <div className="space-y-1">
                  <div className="px-3 py-1 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                    {showArchived ? 'Archived' : pinnedList.length > 0 ? 'Recent' : 'Conversations'}
                  </div>
                  {regularList.map(renderConversationRow)}
                </div>
              )}
            </>
          )}
        </nav>
      ) : workspaceMode === 'scriptwriter' ? (
        <nav aria-label="Script projects" className="flex-1 overflow-y-auto px-2.5 pb-4 space-y-2">
          <div className="px-3 py-1 flex items-center justify-between text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
            <span>My Scripts ({scriptProjects.length})</span>
            <span>{scriptProjects.filter((p) => p.saved).length} saved</span>
          </div>
          {(() => {
            const q = scriptSearchQuery.trim().toLowerCase();
            const filtered = [...scriptProjects]
              .filter(
                (p) =>
                  !q ||
                  p.title.toLowerCase().includes(q) ||
                  p.inputs.topic.toLowerCase().includes(q)
              )
              .sort((a, b) => b.updatedAt - a.updatedAt);

            if (filtered.length === 0) {
              return (
                <div className="px-3 py-8 text-center">
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    {q ? 'No matching scripts found.' : 'No scripts yet. Create your first script.'}
                  </p>
                </div>
              );
            }

            return (
              <div className="space-y-1">
                {filtered.map((project) => {
                  const isActive = project.id === activeScriptId;
                  const catLabel =
                    SCRIPT_CATEGORIES.find((c) => c.id === project.inputs.category)?.shortLabel ||
                    project.inputs.category;
                  const words = countWords(project.content);

                  return (
                    <button
                      key={project.id}
                      type="button"
                      onClick={() => {
                        onSelectScriptProject(project.id);
                        onCloseMobile();
                      }}
                      className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-xl transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-zinc-200/80 dark:bg-zinc-800/90 text-zinc-950 dark:text-white'
                          : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/50'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {project.saved && (
                          <Bookmark
                            className="w-3 h-3 text-teal-700 dark:text-teal-400 shrink-0 fill-current"
                            aria-hidden="true"
                          />
                        )}
                        <span className="text-[13.5px] font-medium truncate">{project.title}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                        <span>{catLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{words.toLocaleString()} w</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatRelativeTime(project.updatedAt)}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            );
          })()}
        </nav>
      ) : (
        <nav aria-label="12 Model Slots Overview" className="flex-1 overflow-y-auto px-2.5 pb-4 space-y-1">
          <div className="px-3 py-1 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
            Slot Priority Order
          </div>
          {(routerState?.slots ?? [])
            .slice()
            .sort((a, b) => a.priority - b.priority || a.slotNumber - b.slotNumber)
            .map((slot) => {
              const st = routerState?.statuses[slot.id];
              const dotColor =
                st?.status === 'connected'
                  ? 'bg-emerald-500'
                  : st?.status === 'untested'
                    ? 'bg-sky-500'
                    : st?.status === 'rate_limited'
                      ? 'bg-amber-500'
                      : st?.status === 'invalid_key' || st?.status === 'error'
                        ? 'bg-red-500'
                        : 'bg-zinc-400';
              return (
                <div
                  key={slot.id}
                  className="px-3 py-2 rounded-xl text-xs flex items-center justify-between gap-2 text-zinc-700 dark:text-zinc-300"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2 h-2 rounded-full shrink-0 ${dotColor}`} />
                    <span className="truncate font-mono text-[11px]">{slot.modelId}</span>
                  </div>
                  <span className="text-[10px] text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
                    P{slot.priority}
                  </span>
                </div>
              );
            })}
        </nav>
      )}

      {/* Footer Theme Switch */}
      <div className="p-3 border-t border-zinc-200 dark:border-zinc-800/90 pb-safe">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
          className="w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-between text-sm font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2.5">
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-500" />
            ) : (
              <Moon className="w-4 h-4 text-zinc-600" />
            )}
            <span>{theme === 'dark' ? 'Light theme' : 'Dark theme'}</span>
          </span>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            {theme === 'dark' ? 'Dark' : 'Light'}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside
        className={`hidden lg:block shrink-0 h-full transition-all duration-200 overflow-hidden ${
          isCollapsedDesktop ? 'w-0 border-r-0' : 'w-[280px]'
        }`}
        aria-hidden={isCollapsedDesktop}
      >
        <div className="w-[280px] h-full">{sidebarContent}</div>
      </aside>

      {/* Mobile / Android drawer */}
      {isOpenMobile && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[85vw] max-w-[310px] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
