import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUp,
  Bell,
  BookOpen,
  Calendar,
  Check,
  ChevronDown,
  Code2,
  Database,
  FolderTree,
  GitBranch,
  Github,
  Globe,
  HelpCircle,
  Home,
  LayoutGrid,
  MessageCircle,
  Moon,
  PanelLeft,
  PlayCircle,
  Plus,
  RefreshCw,
  Route,
  Server,
  Sparkles,
  SquarePen,
  Sun,
  Target,
  Users,
  Wrench,
  X,
  Zap,
} from 'lucide-react'
import { api } from '../../lib/api'
import { useAppState } from '../../state/AppState'
import type { RagAnswer, RagSummary, Workspace } from '../../types/api'
import { ChatTurn, ThinkingBubble, type ChatMessageItem } from './ChatTurn'

const HISTORY_KEY = 'repomentor-ai-chat-history'

type SavedThread = {
  id: string
  title: string
  workspaceId: string
  messages: ChatMessageItem[]
  updatedAt: number
}

function loadSavedThreads(): SavedThread[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.slice(0, 12) : []
  } catch {
    return []
  }
}

function persistThreads(threads: SavedThread[]) {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(threads.slice(0, 12)))
  } catch {}
}

function NotionMascot() {
  return (
    <div className="rm-nt-avatar" aria-hidden="true">
      <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
        {/* Clean minimalist spectacles + brows + mustache avatar matching Notion AI character feel */}
        <path
          d="M12.5 11.5c1.6-1.2 3.2-1.2 4.6-.4M19.2 11.1c1.5-.8 3.1-.8 4.6.4"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="14.2" cy="15.8" r="1.45" fill="currentColor" />
        <circle cx="21.8" cy="15.8" r="1.45" fill="currentColor" />
        <path
          d="M18 16.5c-.6 1.5-.9 2.9-.2 3.6"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
        />
        <path
          d="M10.4 23.1c2.5.4 5.1-.5 7.6-2.4 2.5 1.9 5.1 2.8 7.6 2.4-1.3 2.7-4.5 3.6-7.6 1.3-3.1 2.3-6.3 1.4-7.6-1.3Z"
          fill="currentColor"
          fillOpacity="0.16"
          stroke="currentColor"
          strokeWidth="1.45"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  )
}

export function RagAssistant({
  workspace,
  workspaces = [],
  onSelectWorkspace,
  fileCount,
  fullPage = false,
  backTo,
  initialQuery,
  onAddRepo,
}: {
  workspace: Workspace
  workspaces?: Workspace[]
  onSelectWorkspace?: (workspaceId: string) => void
  fileCount?: number
  fullPage?: boolean
  backTo?: string
  backLabel?: string
  repoSwitcher?: React.ReactNode
  initialQuery?: string
  onAddRepo?: () => void
}) {
  const { state, dispatch } = useAppState()
  const effectiveFileCount = fileCount ?? workspace.source_file_count ?? 0

  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [sidebarSearch, setSidebarSearch] = useState('')
  const [mode, setMode] = useState<'qa' | 'summary'>('qa')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [pendingQuery, setPendingQuery] = useState<string | null>(null)
  const [summaryLoading, setSummaryLoading] = useState(false)
  const [messages, setMessages] = useState<ChatMessageItem[]>([])
  const [threadId, setThreadId] = useState<string>(() => `chat-${Date.now()}`)
  const [savedThreads, setSavedThreads] = useState<SavedThread[]>(loadSavedThreads)
  const [summary, setSummary] = useState<RagSummary | null>(null)
  const [showUrlPopover, setShowUrlPopover] = useState(false)
  const [showBanner, setShowBanner] = useState(true)
  const [askMode, setAskMode] = useState<'Always ask' | 'All sources' | 'Repo only'>('Always ask')
  const [webUrl, setWebUrl] = useState('')
  const [loadingWebUrl, setLoadingWebUrl] = useState(false)
  const [loadedUrls, setLoadedUrls] = useState<string[]>([])
  const [urlStatus, setUrlStatus] = useState<string | null>(null)

  const bottomAnchorRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const stickToBottomRef = useRef(true)
  const didRunInitialQuery = useRef(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSidebarOpen(true)
        setTimeout(() => searchRef.current?.focus(), 40)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const scrollToBottom = useCallback(
    (behavior: ScrollBehavior = 'smooth') => {
      if (!stickToBottomRef.current) return
      if (fullPage) {
        window.scrollTo({
          top: document.documentElement.scrollHeight,
          behavior,
        })
      } else {
        bottomAnchorRef.current?.scrollIntoView({ behavior, block: 'end' })
      }
    },
    [fullPage]
  )

  useEffect(() => {
    if (loading || messages.length > 0) {
      scrollToBottom('smooth')
    }
  }, [loading, messages.length, scrollToBottom])

  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 170)}px`
  }, [query])

  const saveThread = useCallback(
    (nextMessages: ChatMessageItem[], activeThreadId: string) => {
      if (nextMessages.length === 0) return
      const firstTitle = nextMessages[0].query.slice(0, 46)
      setSavedThreads((prev) => {
        const filtered = prev.filter((t) => t.id !== activeThreadId)
        const updated: SavedThread[] = [
          {
            id: activeThreadId,
            title: firstTitle,
            workspaceId: workspace.id,
            messages: nextMessages.map((m) => ({ ...m, shouldStream: false })),
            updatedAt: Date.now(),
          },
          ...filtered,
        ].slice(0, 12)
        persistThreads(updated)
        return updated
      })
    },
    [workspace.id]
  )

  const handleNewChat = () => {
    setMode('qa')
    setMessages([])
    setQuery('')
    setThreadId(`chat-${Date.now()}`)
    setShowUrlPopover(false)
    setTimeout(() => textareaRef.current?.focus(), 40)
  }

  const handleOpenThread = (thread: SavedThread) => {
    setMode('qa')
    setThreadId(thread.id)
    setMessages(thread.messages.map((m) => ({ ...m, shouldStream: false })))
    if (thread.workspaceId && thread.workspaceId !== workspace.id) {
      onSelectWorkspace?.(thread.workspaceId)
    }
  }

  const handleAsk = async (questionText?: string) => {
    const q = (questionText || query).trim()
    if (!q || loading) return

    setMode('qa')
    stickToBottomRef.current = true
    setLoading(true)
    setPendingQuery(q)
    setShowUrlPopover(false)
    if (!questionText) setQuery('')

    const startedAt = performance.now()

    try {
      const res = await api.post<RagAnswer>(
        `/repository-workspaces/${workspace.id}/rag/ask`,
        {
          query: q,
          repository_name: workspace.repository_name,
          github_repository_url: workspace.github_repository_url,
        }
      )
      const thoughtSeconds = Math.max(0.4, (performance.now() - startedAt) / 1000)
      const newItem: ChatMessageItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        query: q,
        data: { ...res.data, query: q },
        thoughtSeconds,
        shouldStream: true,
        timestamp: Date.now(),
      }
      setMessages((prev) => {
        const next = [...prev, newItem]
        saveThread(next, threadId)
        return next
      })
    } catch (err: any) {
      console.error(err)
      const thoughtSeconds = Math.max(0.4, (performance.now() - startedAt) / 1000)
      const serverDetail = err?.response?.data?.detail
      const status = err?.response?.status
      const errorMessage = serverDetail
        ? `Unable to answer right now: ${serverDetail}`
        : status
        ? `RAG request failed with HTTP ${status}. Please try again.`
        : 'Unable to reach the RepoMentor RAG backend. Please try again in a moment.'
      const errorItem: ChatMessageItem = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        query: q,
        data: {
          answer: errorMessage,
          simplest_explanation: serverDetail || 'Error connecting to RAG backend.',
          sources: [],
          model_mode: 'teacher_local_rag',
          query: q,
        },
        thoughtSeconds,
        shouldStream: true,
        timestamp: Date.now(),
      }
      setMessages((prev) => [...prev, errorItem])
    } finally {
      setLoading(false)
      setPendingQuery(null)
    }
  }

  const handleAskRef = useRef(handleAsk)
  handleAskRef.current = handleAsk

  useEffect(() => {
    if (initialQuery && !didRunInitialQuery.current) {
      didRunInitialQuery.current = true
      handleAskRef.current(initialQuery)
    }
  }, [initialQuery])

  const handleStreamComplete = useCallback((id: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, shouldStream: false } : m))
    )
  }, [])

  const handleGenerateSummary = async () => {
    setMode('summary')
    if (summary) return
    setSummaryLoading(true)
    try {
      const res = await api.get<RagSummary>(
        `/repository-workspaces/${workspace.id}/rag/summary`,
        {
          params: {
            repository_name: workspace.repository_name,
            github_repository_url: workspace.github_repository_url,
          },
        }
      )
      setSummary(res.data)
    } catch (err) {
      console.error(err)
    } finally {
      setSummaryLoading(false)
    }
  }

  const handleLoadUrl = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    const target = webUrl.trim()
    if (!target || loadingWebUrl) return

    setLoadingWebUrl(true)
    setUrlStatus(null)

    try {
      const res = await api.post<{ status: string; url: string; title?: string; chunks_added?: number }>(
        `/repository-workspaces/${workspace.id}/rag/load-url`,
        { url: target }
      )
      if (res.data.status === 'success') {
        setLoadedUrls((prev) => (prev.includes(target) ? prev : [...prev, target]))
        setUrlStatus(`Added "${res.data.title || target}"`)
        setWebUrl('')
      } else {
        setUrlStatus(`Loaded ${target}`)
      }
    } catch (err: any) {
      setUrlStatus(`Failed: ${err.response?.data?.detail || err.message}`)
    } finally {
      setLoadingWebUrl(false)
    }
  }

  const filteredThreads = useMemo(() => {
    const q = sidebarSearch.trim().toLowerCase()
    if (!q) return savedThreads
    return savedThreads.filter((t) => t.title.toLowerCase().includes(q))
  }, [savedThreads, sidebarSearch])

  const cycleAskMode = () => {
    setAskMode((prev) =>
      prev === 'Always ask' ? 'All sources' : prev === 'All sources' ? 'Repo only' : 'Always ask'
    )
  }

  const displayAccount = state.githubUser?.username
    ? `@${state.githubUser.username}`
    : state.authEmail
    ? `${state.authEmail.split('@')[0]}'s Space`
    : 'Local Workspace'

  const renderStackedComposer = (isHome: boolean) => (
    <div className="w-full space-y-2.5">
      {showUrlPopover && (
        <div className="rm-nt-popover rm-step-enter space-y-2 text-left">
          <div className="flex items-center justify-between text-xs">
            <span style={{ color: 'var(--nt-muted)', fontWeight: 500 }}>
              Add external docs URL to sources
            </span>
            <button
              type="button"
              onClick={() => setShowUrlPopover(false)}
              className="rm-nt-icon-btn"
              style={{ width: 22, height: 22 }}
              aria-label="Close docs URL panel"
            >
              <X size={13} />
            </button>
          </div>
          <form onSubmit={handleLoadUrl} className="flex gap-2">
            <input
              type="url"
              value={webUrl}
              onChange={(e) => setWebUrl(e.target.value)}
              placeholder="https://docs.example.com/..."
              className="rm-nt-input flex-1"
            />
            <button
              type="submit"
              disabled={loadingWebUrl || !webUrl.trim()}
              className="rm-nt-prompt-btn"
              style={{
                background: 'var(--nt-send-bg)',
                color: 'var(--nt-send-ink)',
                padding: '6px 12px',
              }}
            >
              {loadingWebUrl ? 'Adding...' : 'Add'}
            </button>
          </form>
          {urlStatus && <div className="text-[11.5px] text-emerald-500">{urlStatus}</div>}
          {loadedUrls.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {loadedUrls.map((u, idx) => (
                <span
                  key={idx}
                  className="text-[11px] px-2 py-0.5 rounded-full truncate max-w-xs"
                  style={{ background: 'var(--nt-hover)', color: 'var(--nt-ink)' }}
                >
                  {u}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault()
          handleAsk()
        }}
        className="rm-nt-stack-wrap"
        data-has-banner={isHome && showBanner}
      >
        <div className="rm-nt-prompt-box">
          <textarea
            ref={textareaRef}
            rows={isHome ? 2 : 1}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                handleAsk()
              }
            }}
            placeholder={`Ask RepoMentor AI about ${workspace.repository_name}`}
            className="rm-nt-textarea"
          />

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                className="rm-nt-icon-btn"
                style={{ width: 26, height: 26 }}
                onClick={() => setShowUrlPopover((v) => !v)}
                title="Add docs URL"
                aria-label="Add docs URL"
              >
                <Plus size={15} />
              </button>
              <button
                type="button"
                className="rm-nt-prompt-btn"
                onClick={cycleAskMode}
                title="Switch context mode"
              >
                <span>{askMode}</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <span
                className="rm-nt-prompt-btn"
                style={{ cursor: 'default', fontSize: 12 }}
                title="Powered by Groq GPT-OSS 120B"
              >
                Auto
              </span>
              <button
                type="submit"
                disabled={loading || !query.trim()}
                className="rm-nt-send"
                title="Send message"
                aria-label="Send message"
              >
                {loading ? (
                  <RefreshCw size={13} className="animate-spin" />
                ) : (
                  <ArrowUp size={14} strokeWidth={2.3} />
                )}
              </button>
            </div>
          </div>
        </div>

        {isHome && showBanner && (
          <div className="rm-nt-banner-strip">
            <span>Get better answers from your sources</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                className="rm-nt-app-icon-btn"
                title="GitHub Repository"
                onClick={() => onAddRepo?.()}
              >
                <Github size={14} style={{ color: 'var(--nt-ink)' }} />
              </button>
              <button
                type="button"
                className="rm-nt-app-icon-btn"
                title="Add Web Docs URL"
                onClick={() => setShowUrlPopover((v) => !v)}
              >
                <Globe size={14} style={{ color: '#2563eb' }} />
              </button>
              <button
                type="button"
                className="rm-nt-app-icon-btn"
                title="API Routes"
                onClick={() => handleAsk('How do API routes reach the database?')}
              >
                <Route size={14} style={{ color: '#059669' }} />
              </button>
              <button
                type="button"
                className="rm-nt-app-icon-btn"
                title="FAISS Vector Index"
                onClick={() => handleAsk('Explain the folder structure and file roles')}
              >
                <Database size={14} style={{ color: '#d97706' }} />
              </button>
              <button
                type="button"
                className="rm-nt-app-icon-btn"
                title="Groq LLM (GPT-OSS 120B)"
                onClick={() => handleGenerateSummary()}
              >
                <Zap size={14} style={{ color: '#10b981' }} />
              </button>
              <button
                type="button"
                className="rm-nt-app-icon-btn"
                title="Source Architecture"
                onClick={() => handleAsk('Where does execution start?')}
              >
                <Code2 size={14} style={{ color: '#7c3aed' }} />
              </button>
              <button
                type="button"
                className="rm-nt-app-icon-btn"
                title="Backend Services"
                onClick={() => handleAsk('Explain the backend services and entry points')}
              >
                <Server size={14} style={{ color: '#ea580c' }} />
              </button>
              <button
                type="button"
                className="rm-nt-app-icon-btn"
                title="Repository Branches"
                onClick={() => onAddRepo?.()}
              >
                <GitBranch size={14} style={{ color: '#0284c7' }} />
              </button>
              <button
                type="button"
                className="rm-nt-app-icon-btn"
                title="Dismiss banner"
                aria-label="Dismiss banner"
                onClick={() => setShowBanner(false)}
                style={{ marginLeft: 3, color: 'var(--nt-subtle)' }}
              >
                <X size={13} />
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  )

  return (
    <div className="rm-nt-shell">
      {/* Left Sidebar matching exact Notion AI layout */}
      {sidebarOpen && (
        <aside className="rm-nt-sidebar" aria-label="AI Chat sidebar">
          {/* Top toolbar */}
          <div className="flex items-center justify-between px-1 pb-0.5">
            <button
              type="button"
              className="rm-nt-icon-btn"
              title="Collapse sidebar"
              aria-label="Collapse sidebar"
              onClick={() => setSidebarOpen(false)}
            >
              <PanelLeft size={16} />
            </button>
            <div className="flex items-center gap-0.5">
              <Link
                to={backTo || `/my-workspace?repo=${workspace.id}`}
                className="rm-nt-icon-btn"
                title="Back to Dashboard"
                aria-label="Back to Dashboard"
              >
                <Bell size={15} />
                {workspaces.length > 0 && (
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-red-500 absolute top-1.5 right-1.5"
                    aria-hidden="true"
                  />
                )}
              </Link>
              <button
                type="button"
                className="rm-nt-icon-btn"
                title="New chat"
                aria-label="New chat"
                onClick={handleNewChat}
              >
                <SquarePen size={15} />
              </button>
            </div>
          </div>

          {/* Search or ask pill */}
          <div className="rm-nt-search">
            <input
              ref={searchRef}
              type="search"
              value={sidebarSearch}
              onChange={(e) => setSidebarSearch(e.target.value)}
              placeholder="Search or ask"
              aria-label="Search chats"
            />
            <span className="rm-nt-kbd">⌘K</span>
          </div>

          {/* Home / Chat Pill / Dashboard row */}
          <div className="rm-nt-seg-row">
            <Link to="/" className="rm-nt-icon-btn" title="Home" aria-label="Home">
              <Home size={16} />
            </Link>
            <button
              type="button"
              className="rm-nt-chat-pill"
              onClick={() => setMode('qa')}
            >
              <MessageCircle size={14} />
              <span>Chat</span>
            </button>
            <Link
              to={backTo || `/my-workspace?repo=${workspace.id}`}
              className="rm-nt-icon-btn"
              title="Dashboard"
              aria-label="Dashboard"
            >
              <Calendar size={15} />
            </Link>
          </div>

          {/* New chat */}
          <button type="button" className="rm-nt-nav-item" onClick={handleNewChat}>
            <SquarePen size={15} style={{ color: 'var(--nt-muted)' }} />
            <span>New chat</span>
          </button>

          {/* Chats List */}
          <div className="flex-1 overflow-y-auto space-y-3 pr-0.5">
            <div>
              <div className="rm-nt-section-label">Chats</div>
              {filteredThreads.length > 0 ? (
                filteredThreads.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    data-active={t.id === threadId && messages.length > 0}
                    className="rm-nt-nav-item"
                    onClick={() => handleOpenThread(t)}
                  >
                    <MessageCircle size={14} style={{ color: 'var(--nt-muted)', flexShrink: 0 }} />
                    <span className="truncate">{t.title}</span>
                  </button>
                ))
              ) : (
                <>
                  <button
                    type="button"
                    className="rm-nt-nav-item"
                    onClick={() => handleAsk('Explain this project in simple terms')}
                  >
                    <MessageCircle size={14} style={{ color: 'var(--nt-muted)', flexShrink: 0 }} />
                    <span className="truncate">Explain {workspace.repository_name} overview</span>
                  </button>
                  <button
                    type="button"
                    className="rm-nt-nav-item"
                    onClick={() => handleAsk('How do API routes reach the database?')}
                  >
                    <MessageCircle size={14} style={{ color: 'var(--nt-muted)', flexShrink: 0 }} />
                    <span className="truncate">Trace API routes &amp; data flow</span>
                  </button>
                </>
              )}
            </div>

            {/* Repositories section (matching Agents slot) */}
            <div>
              <div className="rm-nt-section-label">Repositories</div>
              {workspaces.map((ws) => (
                <button
                  key={ws.id}
                  type="button"
                  data-active={ws.id === workspace.id}
                  className="rm-nt-nav-item"
                  onClick={() => {
                    setSummary(null)
                    onSelectWorkspace?.(ws.id)
                  }}
                >
                  <Github size={14} style={{ color: 'var(--nt-muted)', flexShrink: 0 }} />
                  <span className="truncate">{ws.repository_name}</span>
                </button>
              ))}
              {onAddRepo && (
                <button type="button" className="rm-nt-nav-item" onClick={onAddRepo}>
                  <Plus size={14} style={{ color: 'var(--nt-muted)', flexShrink: 0 }} />
                  <span>Add repository</span>
                </button>
              )}
            </div>
          </div>

          {/* Bottom Sidebar Footer */}
          <div className="pt-2 space-y-2" style={{ borderTop: '1px solid var(--nt-border)' }}>
            <Link
              to={backTo || `/my-workspace?repo=${workspace.id}`}
              className="rm-nt-nav-item"
              style={{ color: 'var(--nt-muted)', fontSize: 12.5 }}
            >
              <LayoutGrid size={14} />
              <span>Dashboard</span>
            </Link>

            <button
              type="button"
              className="rm-nt-connect-card"
              onClick={() => setShowUrlPopover((v) => !v)}
            >
              <span>Connect sources</span>
              <span className="flex items-center gap-1">
                <Github size={13} />
                <Globe size={13} style={{ color: '#2563eb' }} />
                <Zap size={13} style={{ color: '#10b981' }} />
              </span>
            </button>

            <div className="flex items-center justify-between gap-2 px-1 pt-0.5">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-5 h-5 rounded-md flex items-center justify-center text-[10.5px] font-bold shrink-0"
                  style={{ background: 'var(--nt-ink)', color: 'var(--nt-bg)' }}
                >
                  R
                </span>
                <span className="text-[12.5px] font-semibold truncate">{displayAccount}</span>
                <ChevronDown size={13} style={{ color: 'var(--nt-muted)', flexShrink: 0 }} />
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  className="rm-nt-icon-btn"
                  style={{ width: 24, height: 24 }}
                  onClick={() =>
                    dispatch({
                      type: 'set-theme',
                      theme: state.theme === 'light' ? 'dark' : 'light',
                    })
                  }
                  title={state.theme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
                  aria-label="Toggle theme"
                >
                  {state.theme === 'light' ? <Moon size={13} /> : <Sun size={13} />}
                </button>
                <button
                  type="button"
                  className="rm-nt-icon-btn"
                  style={{ width: 24, height: 24 }}
                  onClick={handleGenerateSummary}
                  title="Open 8-Part Repository Guide"
                  aria-label="Repository Guide"
                >
                  <HelpCircle size={13} />
                </button>
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Right Pure Open Canvas */}
      <main className="rm-nt-main">
        {!sidebarOpen && (
          <div className="fixed top-3 left-3 z-20 flex items-center gap-1">
            <button
              type="button"
              className="rm-nt-icon-btn"
              style={{
                background: 'var(--nt-surface)',
                border: '1px solid var(--nt-border)',
              }}
              onClick={() => setSidebarOpen(true)}
              title="Open sidebar"
              aria-label="Open sidebar"
            >
              <PanelLeft size={15} />
            </button>
          </div>
        )}

        {/* Mode 1: Notion AI Chat Home / Active Chat */}
        {mode === 'qa' && (
          <>
            {messages.length === 0 && !loading ? (
              <div className="flex-1 flex flex-col items-center justify-center px-5 py-12">
                <div className="w-full max-w-[640px] flex flex-col items-center gap-5 rm-msg-enter">
                  <NotionMascot />

                  <h1
                    className="text-[28px] sm:text-[31px] font-semibold text-center"
                    style={{
                      color: 'var(--nt-ink)',
                      letterSpacing: '-0.028em',
                      lineHeight: 1.15,
                    }}
                  >
                    How may I be of service?
                  </h1>

                  <div className="w-full pt-1">{renderStackedComposer(true)}</div>

                  {/* Single Horizontal Quick Actions Row */}
                  <div className="rm-nt-quick-row pt-0.5">
                    <button
                      type="button"
                      className="rm-nt-quick-item"
                      onClick={handleGenerateSummary}
                    >
                      <BookOpen size={14} />
                      <span>Guide</span>
                    </button>
                    <button
                      type="button"
                      className="rm-nt-quick-item"
                      onClick={() => handleAsk('Explain this project in simple terms')}
                    >
                      <Sparkles size={14} />
                      <span>Explain</span>
                    </button>
                    <button
                      type="button"
                      className="rm-nt-quick-item"
                      onClick={() => handleAsk('How do API routes reach the database?')}
                    >
                      <Route size={14} />
                      <span>Trace Routes</span>
                    </button>
                    <button
                      type="button"
                      className="rm-nt-quick-item"
                      onClick={() => handleAsk('Explain the folder structure and file roles')}
                    >
                      <FolderTree size={14} />
                      <span>Structure</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="flex-1 px-5">
                  <div className="max-w-3xl mx-auto w-full py-10 space-y-8">
                    {messages.map((item) => (
                      <ChatTurn
                        key={item.id}
                        item={item}
                        repoName={workspace.repository_name}
                        fileCount={effectiveFileCount}
                        loadedUrlsCount={loadedUrls.length}
                        onRegenerate={(q) => handleAsk(q)}
                        onStreamUpdate={() => scrollToBottom('auto')}
                        onStreamComplete={handleStreamComplete}
                      />
                    ))}

                    {loading && pendingQuery && (
                      <ThinkingBubble
                        query={pendingQuery}
                        repoName={workspace.repository_name}
                        fileCount={effectiveFileCount}
                      />
                    )}

                    <div ref={bottomAnchorRef} className="h-2" />
                  </div>
                </div>

                <div
                  className="sticky bottom-0 z-20 px-5 pb-5 pt-3"
                  style={{
                    background:
                      'linear-gradient(to top, var(--nt-bg) 74%, color-mix(in srgb, var(--nt-bg) 0%, transparent))',
                  }}
                >
                  <div className="max-w-3xl mx-auto">{renderStackedComposer(false)}</div>
                </div>
              </>
            )}
          </>
        )}

        {/* Mode 2: Groq-Generated 8-Part Guide View */}
        {mode === 'summary' && (
          <div className="flex-1 px-5 py-10">
            <div className="max-w-3xl mx-auto space-y-5">
              <div className="flex items-center justify-between gap-2 pb-2" style={{ borderBottom: '1px solid var(--nt-border)' }}>
                <div>
                  <h2 className="text-lg font-semibold">{workspace.repository_name} — Repository Guide</h2>
                  <p className="text-xs" style={{ color: 'var(--nt-muted)' }}>
                    {summary?.free_guarantee || 'Generated via Groq LLM grounded in repository files'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setMode('qa')}
                  className="rm-nt-connect-card"
                  style={{ width: 'auto', padding: '6px 12px' }}
                >
                  <MessageCircle size={13} />
                  <span>Back to Chat</span>
                </button>
              </div>

              {summaryLoading ? (
                <div className="rm-nt-popover p-8 space-y-3">
                  <div className="flex items-center gap-2 text-xs font-medium">
                    <Sparkles size={14} className="rm-pulse-dot text-emerald-500" />
                    <span>Generating 8-part guide via Groq LLM...</span>
                  </div>
                  <div className="h-3.5 rounded rm-skeleton-bar w-3/4" style={{ background: 'var(--nt-hover)' }} />
                  <div className="h-3.5 rounded rm-skeleton-bar w-full" style={{ background: 'var(--nt-hover)' }} />
                </div>
              ) : summary ? (
                <div className="space-y-4">
                  <div className="rm-nt-popover p-5 space-y-1.5">
                    <div className="text-xs font-semibold text-emerald-600 flex items-center gap-1.5">
                      <Sparkles size={13} />
                      <span>1. What Is This Project?</span>
                    </div>
                    <p className="text-sm leading-relaxed">{summary.what_is_this_project || summary.headline}</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rm-nt-popover p-5 space-y-1.5">
                      <div className="text-xs font-semibold text-emerald-600 flex items-center gap-1.5">
                        <Target size={13} />
                        <span>2. Problem It Solves</span>
                      </div>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--nt-muted)' }}>
                        {summary.problem_it_solves || 'Clarifies project workflows and architecture.'}
                      </p>
                    </div>
                    <div className="rm-nt-popover p-5 space-y-1.5">
                      <div className="text-xs font-semibold text-blue-600 flex items-center gap-1.5">
                        <Users size={13} />
                        <span>3. Who It Is For</span>
                      </div>
                      <p className="text-xs leading-relaxed" style={{ color: 'var(--nt-muted)' }}>
                        {summary.who_is_it_for || summary.target_audience || 'Developers and contributors.'}
                      </p>
                    </div>
                  </div>

                  {summary.technologies_used?.length ? (
                    <div className="rm-nt-popover p-5 space-y-3">
                      <div className="text-xs font-semibold text-purple-600 flex items-center gap-1.5">
                        <Wrench size={13} />
                        <span>4. Technologies Used</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {summary.technologies_used.map((t, i) => (
                          <div key={i} className="p-3 rounded-lg" style={{ background: 'var(--nt-surface-sub)', border: '1px solid var(--nt-border)' }}>
                            <strong className="text-xs block">{t.name}</strong>
                            <span className="text-[11.5px]" style={{ color: 'var(--nt-muted)' }}>{t.reason}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {summary.main_features?.length ? (
                    <div className="rm-nt-popover p-5 space-y-2.5">
                      <div className="text-xs font-semibold text-amber-600 flex items-center gap-1.5">
                        <Sparkles size={13} />
                        <span>5. Main Features</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {summary.main_features.map((f, i) => (
                          <div key={i} className="flex items-start gap-2 text-xs">
                            <Check size={13} className="text-emerald-600 shrink-0 mt-0.5" />
                            <span>{f}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {summary.folder_explanations?.length ? (
                    <div className="rm-nt-popover p-5 space-y-2.5">
                      <div className="text-xs font-semibold text-emerald-600 flex items-center gap-1.5">
                        <FolderTree size={13} />
                        <span>6. Folder Structure &amp; Responsibilities</span>
                      </div>
                      {summary.folder_explanations.map((f, i) => (
                        <div key={i} className="p-3 rounded-lg" style={{ background: 'var(--nt-surface-sub)', border: '1px solid var(--nt-border)' }}>
                          <div className="text-xs font-semibold text-emerald-600">{f.path}</div>
                          <div className="text-xs mt-0.5" style={{ color: 'var(--nt-muted)' }}>{f.responsibility}</div>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {summary.how_parts_work_together?.length ? (
                    <div className="rm-nt-popover p-5 space-y-2.5">
                      <div className="text-xs font-semibold text-blue-600 flex items-center gap-1.5">
                        <Route size={13} />
                        <span>7. How Parts Work Together</span>
                      </div>
                      {summary.how_parts_work_together.map((p, i) => (
                        <div key={i} className="flex items-start gap-3 p-3 rounded-lg" style={{ background: 'var(--nt-surface-sub)', border: '1px solid var(--nt-border)' }}>
                          <span className="w-5 h-5 rounded bg-emerald-500/15 text-emerald-600 text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                            {p.step || i + 1}
                          </span>
                          <div>
                            <strong className="text-xs block">{p.title}</strong>
                            <span className="text-xs" style={{ color: 'var(--nt-muted)' }}>{p.explanation}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}

                  {summary.how_to_run_locally?.length ? (
                    <div className="rm-nt-popover p-5 space-y-2.5">
                      <div className="text-xs font-semibold text-emerald-600 flex items-center gap-1.5">
                        <PlayCircle size={13} />
                        <span>8. How To Run Locally</span>
                      </div>
                      {summary.how_to_run_locally.map((r, i) => (
                        <div key={i} className="p-3 rounded-lg space-y-1" style={{ background: 'var(--nt-surface-sub)', border: '1px solid var(--nt-border)' }}>
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-[11px]" style={{ color: 'var(--nt-muted)' }}>Step {r.step || i + 1}</span>
                            <code className="text-xs px-2 py-0.5 rounded" style={{ background: 'var(--nt-surface)', border: '1px solid var(--nt-border)' }}>
                              {r.command}
                            </code>
                          </div>
                          <div className="text-xs" style={{ color: 'var(--nt-muted)' }}>{r.explanation}</div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
