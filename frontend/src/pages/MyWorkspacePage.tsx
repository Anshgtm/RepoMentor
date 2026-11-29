import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Activity,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  FileText,
  Folder,
  FolderGit2,
  Home,
  MessageSquare,
  NotebookPen,
  PanelLeft,
  Pin,
  Plus,
  Search,
  Settings,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { Shell } from '../components/layout/Shell'
import { useAccountHistory, useWorkspaces } from '../hooks/useWorkspaces'
import { useAppState } from '../state/AppState'
import { api } from '../lib/api'
import type { AccountHistoryEntry, ActivityActionType } from '../types/api'

type ActiveView =
  | { type: 'overview' }
  | { type: 'repo'; workspaceId: string }
  | { type: 'notes' }

const REPO_BADGE_TONES = [
  'from-emerald-400/80 to-teal-500/80 text-black',
  'from-sky-400/80 to-indigo-500/80 text-black',
  'from-violet-400/80 to-fuchsia-500/80 text-black',
  'from-amber-400/80 to-orange-500/80 text-black',
]

function toneForName(name: string) {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  }
  return REPO_BADGE_TONES[hash % REPO_BADGE_TONES.length]
}

function formatRelativeTime(iso?: string) {
  if (!iso) return 'Recently'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return 'Recently'
  const diffMs = Date.now() - d.getTime()
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days === 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days}d ago`
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

function actionDisplay(action: ActivityActionType) {
  switch (action) {
    case 'assistant':
      return { label: 'Assistant', tone: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25' }
    case 'code_explorer':
      return { label: 'Explorer', tone: 'bg-sky-500/15 text-sky-300 border-sky-500/25' }
    case 'overview':
      return { label: 'Analyzed', tone: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25' }
    case 'guide':
      return { label: 'Guide', tone: 'bg-violet-500/15 text-violet-300 border-violet-500/25' }
    case 'created':
      return { label: 'Created', tone: 'bg-amber-500/15 text-amber-300 border-amber-500/25' }
    default:
      return { label: 'Opened', tone: 'bg-white/[0.06] text-zinc-300 border-white/[0.1]' }
  }
}

function stateBadge(entry: AccountHistoryEntry) {
  if (entry.state === 'guide_generated' || entry.source_file_count > 0) {
    return { label: 'Analyzed', tone: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/25' }
  }
  if (entry.state === 'source_ready') {
    return { label: 'Indexed', tone: 'bg-sky-500/15 text-sky-300 border-sky-500/25' }
  }
  return actionDisplay(entry.last_action)
}

export function MyWorkspacePage() {
  const { state } = useAppState()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const isSignedIn = Boolean(state.authEmail)
  const { data: historyData, isLoading: historyLoading } = useAccountHistory(isSignedIn)
  const { data: fallbackWorkspaces = [] } = useWorkspaces()

  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [projectsOpen, setProjectsOpen] = useState(true)
  const [activeView, setActiveView] = useState<ActiveView>({ type: 'overview' })
  const [searchQuery, setSearchQuery] = useState('')
  const [notesDraft, setNotesDraft] = useState('')
  const [notesSynced, setNotesSynced] = useState(false)

  useEffect(() => {
    if (historyData && typeof historyData.notes === 'string') {
      setNotesDraft(historyData.notes)
    }
  }, [historyData?.notes])

  const entries: AccountHistoryEntry[] = useMemo(() => {
    const serverEntries = historyData?.history || []
    if (serverEntries.length > 0) return serverEntries

    return fallbackWorkspaces.map((ws) => ({
      workspace_id: ws.id,
      repository_name: ws.repository_name,
      github_repository_url: ws.github_repository_url,
      language: ws.language,
      state: ws.state,
      source_file_count: ws.source_file_count || 0,
      last_action: 'opened',
      first_accessed_at: ws.created_at || new Date().toISOString(),
      last_accessed_at: ws.updated_at || ws.created_at || new Date().toISOString(),
      access_count: 1,
      actions: [{ action: 'opened', at: ws.updated_at || new Date().toISOString() }],
    }))
  }, [historyData?.history, fallbackWorkspaces])

  const pinnedIds = historyData?.pinned_workspace_ids || []

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return entries
    return entries.filter(
      (e) =>
        e.repository_name.toLowerCase().includes(q) ||
        (e.github_repository_url || '').toLowerCase().includes(q) ||
        (e.language || '').toLowerCase().includes(q)
    )
  }, [entries, searchQuery])

  const pinnedEntries = useMemo(
    () => entries.filter((e) => pinnedIds.includes(e.workspace_id)),
    [entries, pinnedIds]
  )

  const selectedRepo = useMemo(() => {
    if (activeView.type !== 'repo') return null
    return entries.find((e) => e.workspace_id === activeView.workspaceId) || null
  }, [activeView, entries])

  const prefsMutation = useMutation({
    mutationFn: (payload: { notes?: string; pinned_workspace_ids?: string[] }) =>
      api.put('/repository-workspaces/account/preferences', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['account-history'] })
      setNotesSynced(true)
      setTimeout(() => setNotesSynced(false), 1800)
    },
  })

  const removeHistoryMutation = useMutation({
    mutationFn: (workspaceId: string) =>
      api.delete(`/repository-workspaces/account/history/${workspaceId}`),
    onSuccess: (_res, workspaceId) => {
      queryClient.invalidateQueries({ queryKey: ['account-history'] })
      if (activeView.type === 'repo' && activeView.workspaceId === workspaceId) {
        setActiveView({ type: 'overview' })
      }
    },
  })

  const togglePin = (workspaceId: string) => {
    const nextPinned = pinnedIds.includes(workspaceId)
      ? pinnedIds.filter((id) => id !== workspaceId)
      : [workspaceId, ...pinnedIds]
    prefsMutation.mutate({ pinned_workspace_ids: nextPinned })
  }

  if (!state.authEmail) {
    return <Navigate to="/login" state={{ from: '/my-workspace' }} replace />
  }

  const displayName = state.githubUser?.username
    ? `@${state.githubUser.username}`
    : state.authEmail.split('@')[0]

  const totalFiles = entries.reduce((sum, e) => sum + (e.source_file_count || 0), 0)
  const totalSessions = entries.reduce((sum, e) => sum + (e.access_count || 1), 0)

  const breadcrumbLabel =
    activeView.type === 'repo'
      ? selectedRepo?.repository_name || 'Repository'
      : activeView.type === 'notes'
      ? 'Architecture Notes'
      : 'Overview'

  return (
    <Shell>
      <div className="mx-auto max-w-[1400px] px-3 py-5 sm:px-6">
        <div className="rounded-2xl border border-white/[0.08] bg-[#111214] overflow-hidden flex flex-col lg:flex-row min-h-[calc(100vh-8.5rem)] shadow-[0_24px_60px_rgba(0,0,0,0.5)]">
          {/* LEFT SIDEBAR (Reference: Arc Workspace Sidebar) */}
          {sidebarOpen && (
            <aside className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-white/[0.07] bg-[#0e0f11] flex flex-col justify-between">
              <div className="p-3.5 space-y-5">
                {/* Workspace Identity */}
                <div className="flex items-center gap-2.5 px-1.5 py-1">
                  <div className="w-7 h-7 rounded-lg bg-white text-black flex items-center justify-center text-xs font-bold shrink-0">
                    R
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white truncate">
                      {displayName}
                    </div>
                    <div className="text-[11px] text-zinc-500 truncate">
                      Personal Workspace
                    </div>
                  </div>
                </div>

                {/* Primary Nav */}
                <nav className="space-y-0.5 text-xs">
                  <Link
                    to="/"
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] transition-colors"
                  >
                    <Home size={14} />
                    <span>Home</span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => setActiveView({ type: 'overview' })}
                    className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                      activeView.type === 'overview'
                        ? 'bg-white/[0.08] text-white font-medium'
                        : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Activity size={14} />
                      <span>Activity</span>
                    </span>
                    <span className="text-[11px] font-mono text-zinc-400">
                      {entries.length}
                    </span>
                  </button>

                  <Link
                    to="/new"
                    className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] transition-colors"
                  >
                    <Plus size={14} />
                    <span>New Analysis</span>
                  </Link>
                </nav>

                {/* Workspace Repositories Tree */}
                <div className="space-y-1">
                  <div className="px-2.5 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                    Workspace
                  </div>

                  <button
                    type="button"
                    onClick={() => setProjectsOpen((v) => !v)}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-zinc-300 hover:bg-white/[0.04] transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Folder size={14} className="text-zinc-400" />
                      <span className="font-medium">Repositories</span>
                    </span>
                    {projectsOpen ? (
                      <ChevronDown size={13} className="text-zinc-500" />
                    ) : (
                      <ChevronRight size={13} className="text-zinc-500" />
                    )}
                  </button>

                  {projectsOpen && (
                    <div className="ml-3 pl-2.5 border-l border-white/[0.07] space-y-0.5 max-h-56 overflow-y-auto">
                      {entries.length > 0 ? (
                        entries.map((entry) => {
                          const isSelected =
                            activeView.type === 'repo' &&
                            activeView.workspaceId === entry.workspace_id
                          return (
                            <button
                              key={entry.workspace_id}
                              type="button"
                              onClick={() =>
                                setActiveView({
                                  type: 'repo',
                                  workspaceId: entry.workspace_id,
                                })
                              }
                              className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer truncate ${
                                isSelected
                                  ? 'bg-white/[0.09] text-white font-medium'
                                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                              }`}
                            >
                              {entry.repository_name}
                            </button>
                          )
                        })
                      ) : (
                        <div className="px-2.5 py-1.5 text-[11px] text-zinc-600">
                          No repositories yet
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Pinned Section */}
                <div className="space-y-1">
                  <div className="px-2.5 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                    Pinned
                  </div>
                  <div className="space-y-0.5 text-xs">
                    {pinnedEntries.map((entry) => (
                      <button
                        key={entry.workspace_id}
                        type="button"
                        onClick={() =>
                          setActiveView({ type: 'repo', workspaceId: entry.workspace_id })
                        }
                        className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                          activeView.type === 'repo' &&
                          activeView.workspaceId === entry.workspace_id
                            ? 'bg-white/[0.08] text-white font-medium'
                            : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                        }`}
                      >
                        <Pin size={13} className="text-emerald-400 shrink-0" />
                        <span className="truncate">{entry.repository_name}</span>
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() => setActiveView({ type: 'notes' })}
                      className={`w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer ${
                        activeView.type === 'notes'
                          ? 'bg-white/[0.08] text-white font-medium'
                          : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
                      }`}
                    >
                      <FileText size={13} className="text-zinc-400 shrink-0" />
                      <span>Architecture Notes</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Bottom Settings & Account Footer */}
              <div className="p-3.5 border-t border-white/[0.07] space-y-2.5">
                <Link
                  to="/settings"
                  className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] transition-colors"
                >
                  <Settings size={14} />
                  <span>Settings</span>
                </Link>

                <div className="flex items-center gap-2.5 px-2 pt-1">
                  {state.githubUser?.avatar_url ? (
                    <img
                      src={state.githubUser.avatar_url}
                      alt={displayName}
                      className="w-7 h-7 rounded-full object-cover border border-white/10 shrink-0"
                    />
                  ) : (
                    <div className="w-7 h-7 rounded-full bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-xs font-semibold text-emerald-300 shrink-0">
                      {displayName.replace('@', '')[0]?.toUpperCase() || 'U'}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-zinc-200 truncate">
                      {displayName}
                    </div>
                    <div className="flex items-center gap-1.5 text-[10px] text-zinc-500 truncate">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
                      <span>History synced</span>
                    </div>
                  </div>
                </div>
              </div>
            </aside>
          )}

          {/* RIGHT MAIN PANEL */}
          <main className="flex-1 min-w-0 flex flex-col">
            {/* Top Breadcrumb Bar */}
            <header className="px-5 py-3 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs min-w-0">
                <button
                  type="button"
                  onClick={() => setSidebarOpen((v) => !v)}
                  title={sidebarOpen ? 'Hide sidebar' : 'Show sidebar'}
                  className="p-1.5 rounded-md text-zinc-400 hover:text-white hover:bg-white/[0.05] transition-colors cursor-pointer"
                >
                  <PanelLeft size={15} />
                </button>
                <span className="text-zinc-500 hidden sm:inline">Workspace</span>
                <span className="text-zinc-600 hidden sm:inline">/</span>
                <button
                  type="button"
                  onClick={() => setActiveView({ type: 'overview' })}
                  className="text-zinc-400 hover:text-white transition-colors cursor-pointer"
                >
                  Repositories
                </button>
                <span className="text-zinc-600">/</span>
                <span className="text-white font-semibold truncate">{breadcrumbLabel}</span>
              </div>

              <div className="flex items-center gap-2">
                {activeView.type === 'overview' && (
                  <div className="relative hidden sm:block">
                    <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter history..."
                      className="w-44 rounded-lg border border-white/[0.08] bg-[#16171b] py-1.5 pl-7 pr-2.5 text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-emerald-500/40 focus:outline-none"
                    />
                  </div>
                )}

                <Link
                  to="/new"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-medium text-zinc-100 transition-colors"
                >
                  <Plus size={13} />
                  <span>New Analysis</span>
                </Link>
              </div>
            </header>

            {/* Main View Content */}
            <div className="p-6 sm:p-8 flex-1 space-y-7">
              {activeView.type === 'overview' && (
                <>
                  <div className="space-y-1">
                    <h1 className="text-2xl font-semibold tracking-tight text-white">
                      Accessed Repositories
                    </h1>
                    <p className="text-xs sm:text-sm text-zinc-400">
                      Every repository you have opened, analyzed, or queried stays saved to{' '}
                      <span className="font-mono text-zinc-300">{state.authEmail}</span> even after sign out.
                    </p>
                  </div>

                  {/* 3-Column Metrics */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <MetricCard label="Repositories" value={entries.length} />
                    <MetricCard label="Files indexed" value={totalFiles} />
                    <MetricCard label="Total sessions" value={totalSessions} />
                  </div>

                  {/* Repository History Rows */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xs font-semibold text-zinc-200 opacity-100">
                        Recent repositories
                      </h2>
                      <span className="text-[11px] font-mono text-zinc-500">
                        Sorted by last accessed
                      </span>
                    </div>

                    {historyLoading && entries.length === 0 ? (
                      <div className="rounded-xl border border-white/[0.07] bg-[#141518] p-8 text-center text-xs font-mono text-zinc-400">
                        Loading your account repository history...
                      </div>
                    ) : filteredEntries.length > 0 ? (
                      <div className="rounded-xl border border-white/[0.08] bg-[#141518] divide-y divide-white/[0.06] overflow-hidden">
                        {filteredEntries.map((entry) => {
                          const badge = stateBadge(entry)
                          const isPinned = pinnedIds.includes(entry.workspace_id)
                          return (
                            <div
                              key={entry.workspace_id}
                              className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/[0.025] transition-colors group"
                            >
                              <div
                                onClick={() =>
                                  setActiveView({
                                    type: 'repo',
                                    workspaceId: entry.workspace_id,
                                  })
                                }
                                className="flex items-center gap-3.5 min-w-0 cursor-pointer flex-1"
                              >
                                <div
                                  className={`w-8 h-8 rounded-full bg-gradient-to-br ${toneForName(
                                    entry.repository_name
                                  )} flex items-center justify-center text-xs font-bold shrink-0`}
                                >
                                  {entry.repository_name[0]?.toUpperCase() || 'R'}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-sm font-medium text-white group-hover:text-emerald-300 transition-colors truncate">
                                    {entry.repository_name}
                                  </div>
                                  <div className="text-xs text-zinc-500 truncate">
                                    {entry.last_detail
                                      ? `${entry.last_detail} · ${entry.source_file_count || 0} files`
                                      : entry.github_repository_url ||
                                        `${entry.source_file_count || 0} files indexed`}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2.5 shrink-0 justify-end">
                                <span
                                  className={`px-2 py-0.5 rounded-md border text-[11px] font-medium ${badge.tone}`}
                                >
                                  {badge.label}
                                </span>

                                <span className="text-xs font-mono text-zinc-500 min-w-[64px] text-right">
                                  {formatRelativeTime(entry.last_accessed_at)}
                                </span>

                                <button
                                  type="button"
                                  onClick={() => togglePin(entry.workspace_id)}
                                  title={isPinned ? 'Unpin repository' : 'Pin repository'}
                                  className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                                    isPinned
                                      ? 'text-emerald-400 bg-emerald-500/10'
                                      : 'text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.06]'
                                  }`}
                                >
                                  <Pin size={13} />
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    navigate(`/workspace/${entry.workspace_id}/assistant`)
                                  }
                                  title="Ask Assistant"
                                  className="p-1.5 rounded-md text-zinc-400 hover:text-emerald-300 hover:bg-white/[0.06] transition-colors cursor-pointer"
                                >
                                  <MessageSquare size={13} />
                                </button>

                                <Link
                                  to={`/workspace/${entry.workspace_id}`}
                                  title="Open workspace"
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.07] text-xs text-zinc-200 transition-colors"
                                >
                                  <span>Open</span>
                                  <ArrowUpRight size={12} />
                                </Link>
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-white/[0.07] bg-[#141518] p-10 text-center space-y-3">
                        <FolderGit2 size={24} className="mx-auto text-zinc-600" />
                        <div className="text-sm font-medium text-white">
                          No repositories accessed yet
                        </div>
                        <p className="text-xs text-zinc-400 max-w-sm mx-auto leading-relaxed">
                          Analyze a GitHub repository or open any workspace—your accessed history will be saved here permanently.
                        </p>
                        <div className="pt-1">
                          <Link
                            to="/new"
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-semibold transition-colors"
                          >
                            <Sparkles size={13} />
                            <span>Analyze a Repository</span>
                          </Link>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}

              {activeView.type === 'repo' && selectedRepo && (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <h1 className="text-2xl font-semibold tracking-tight text-white truncate">
                        {selectedRepo.repository_name}
                      </h1>
                      <p className="text-xs sm:text-sm text-zinc-400 truncate">
                        {selectedRepo.github_repository_url || 'Local Repository Snapshot'}
                        {selectedRepo.language ? ` · ${selectedRepo.language}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => togglePin(selectedRepo.workspace_id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                          pinnedIds.includes(selectedRepo.workspace_id)
                            ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                            : 'bg-white/[0.04] border-white/[0.08] text-zinc-300 hover:text-white'
                        }`}
                      >
                        <Pin size={12} />
                        <span>
                          {pinnedIds.includes(selectedRepo.workspace_id) ? 'Pinned' : 'Pin'}
                        </span>
                      </button>

                      <Link
                        to={`/workspace/${selectedRepo.workspace_id}/assistant`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/[0.08] bg-white/[0.05] hover:bg-white/[0.1] text-xs font-medium text-zinc-100 transition-colors"
                      >
                        <MessageSquare size={12} className="text-emerald-400" />
                        <span>Ask Assistant</span>
                      </Link>

                      <Link
                        to={`/workspace/${selectedRepo.workspace_id}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-semibold transition-colors"
                      >
                        <span>Open Workspace</span>
                        <ExternalLink size={12} />
                      </Link>

                      <button
                        type="button"
                        onClick={() => removeHistoryMutation.mutate(selectedRepo.workspace_id)}
                        title="Remove from history"
                        className="p-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] hover:bg-red-500/10 hover:border-red-500/30 text-zinc-400 hover:text-red-300 transition-colors cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>

                  {/* 3-Column Metrics */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                    <MetricCard
                      label="Files indexed"
                      value={selectedRepo.source_file_count || 0}
                    />
                    <MetricCard
                      label="Sessions"
                      value={selectedRepo.access_count || 1}
                    />
                    <MetricCard
                      label="Last used"
                      value={formatRelativeTime(selectedRepo.last_accessed_at)}
                    />
                  </div>

                  {/* Repository Usage History */}
                  <div className="space-y-3">
                    <h2 className="text-xs font-semibold text-zinc-200 opacity-100">
                      Usage history
                    </h2>
                    <div className="rounded-xl border border-white/[0.08] bg-[#141518] divide-y divide-white/[0.06] overflow-hidden">
                      {(selectedRepo.actions && selectedRepo.actions.length > 0
                        ? selectedRepo.actions
                        : [
                            {
                              action: selectedRepo.last_action,
                              detail: selectedRepo.last_detail,
                              at: selectedRepo.last_accessed_at,
                            },
                          ]
                      ).map((ev, idx) => {
                        const badge = actionDisplay(ev.action)
                        return (
                          <div
                            key={idx}
                            className="px-4 py-3.5 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <div
                                className={`w-7 h-7 rounded-full bg-gradient-to-br ${toneForName(
                                  `${selectedRepo.repository_name}-${idx}`
                                )} flex items-center justify-center text-[11px] font-bold shrink-0`}
                              >
                                {badge.label[0]}
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs sm:text-sm font-medium text-white truncate">
                                  {ev.action === 'assistant'
                                    ? 'Asked AI Assistant'
                                    : ev.action === 'code_explorer'
                                    ? 'Inspected source code'
                                    : ev.action === 'overview'
                                    ? 'Viewed repository overview'
                                    : ev.action === 'guide'
                                    ? 'Generated repository guide'
                                    : ev.action === 'created'
                                    ? 'Created workspace'
                                    : 'Opened repository workspace'}
                                </div>
                                {ev.detail && (
                                  <div className="text-xs text-zinc-500 truncate">
                                    {ev.detail}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-3 shrink-0">
                              <span
                                className={`px-2 py-0.5 rounded-md border text-[11px] font-medium ${badge.tone}`}
                              >
                                {badge.label}
                              </span>
                              <span className="text-xs font-mono text-zinc-500">
                                {formatRelativeTime(ev.at)}
                              </span>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </>
              )}

              {activeView.type === 'notes' && (
                <div className="space-y-5 max-w-3xl">
                  <div className="flex items-center justify-between gap-3">
                    <div className="space-y-1">
                      <h1 className="text-2xl font-semibold tracking-tight text-white flex items-center gap-2.5">
                        <NotebookPen size={20} className="text-emerald-400" />
                        <span>Architecture Notes</span>
                      </h1>
                      <p className="text-xs sm:text-sm text-zinc-400">
                        Saved directly to your account so your notes remain available after signing out.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => prefsMutation.mutate({ notes: notesDraft })}
                      disabled={prefsMutation.isPending}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-black text-xs font-semibold transition-colors cursor-pointer shrink-0"
                    >
                      {notesSynced ? <Check size={13} /> : null}
                      <span>
                        {prefsMutation.isPending
                          ? 'Saving...'
                          : notesSynced
                          ? 'Saved'
                          : 'Save Notes'}
                      </span>
                    </button>
                  </div>

                  <div className="rounded-xl border border-white/[0.08] bg-[#141518] p-4 space-y-2.5">
                    <textarea
                      value={notesDraft}
                      onChange={(e) => setNotesDraft(e.target.value)}
                      placeholder="Log mental models, entry points, API flows, or environment setup notes..."
                      className="w-full h-72 bg-[#0e0f12] border border-white/[0.07] rounded-lg p-3.5 text-xs sm:text-sm font-mono text-zinc-200 placeholder:text-zinc-500 focus:border-emerald-500/40 focus:outline-none resize-y leading-relaxed"
                    />
                    <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
                      <span>Synced with {state.authEmail}</span>
                      <span>{notesDraft.length} characters</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </main>
        </div>
      </div>
    </Shell>
  )
}

function MetricCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl border border-white/[0.08] bg-[#141518] p-4 space-y-1.5">
      <div className="text-xs text-zinc-400">{label}</div>
      <div className="text-2xl font-semibold text-white tracking-tight tabular-nums">
        {value}
      </div>
    </div>
  )
}
