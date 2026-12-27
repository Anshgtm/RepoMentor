import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowUp,
  BookOpen,
  Check,
  FolderTree,
  Globe,
  MessageSquare,
  Moon,
  PlayCircle,
  Plus,
  RefreshCw,
  Route,
  Sparkles,
  Sun,
  Target,
  Users,
  Wrench,
  X,
} from 'lucide-react'
import { api } from '../../lib/api'
import { useAppState } from '../../state/AppState'
import type { RagAnswer, RagSummary, Workspace } from '../../types/api'
import { ChatTurn, ThinkingBubble, type ChatMessageItem } from './ChatTurn'

const SUGGESTED_QUESTIONS = [
  'Explain this project in simple terms',
  'Where does execution start?',
  'How does authentication and login work?',
  'What database or storage is used?',
  'Explain the folder structure and file roles',
  'How can I run and test this locally?',
]

export function RagAssistant({
  workspace,
  fileCount,
  fullPage = false,
}: {
  workspace: Workspace
  fileCount?: number
  fullPage?: boolean
}) {
  const { state, dispatch } = useAppState()
  const effectiveFileCount = fileCount ?? workspace.source_file_count ?? 0

  const [mode, setMode] = useState<'qa' | 'summary'>('qa')
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(false)
  const [pendingQuery, setPendingQuery] = useState<string | null>(null)
  const [summaryLoading, setSummaryLoading] = useState(false)
  const [messages, setMessages] = useState<ChatMessageItem[]>([])
  const [summary, setSummary] = useState<RagSummary | null>(null)
  const [showUrlPopover, setShowUrlPopover] = useState(false)
  const [showQuickPrompts, setShowQuickPrompts] = useState(false)
  const [webUrl, setWebUrl] = useState('')
  const [loadingWebUrl, setLoadingWebUrl] = useState(false)
  const [loadedUrls, setLoadedUrls] = useState<string[]>([])
  const [urlStatus, setUrlStatus] = useState<string | null>(null)

  const bottomAnchorRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const stickToBottomRef = useRef(true)

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    if (!stickToBottomRef.current) return
    if (fullPage) {
      window.scrollTo({
        top: document.documentElement.scrollHeight,
        behavior,
      })
    } else {
      bottomAnchorRef.current?.scrollIntoView({ behavior, block: 'end' })
    }
  }, [fullPage])

  useEffect(() => {
    if (!fullPage) return

    const onScroll = () => {
      const distanceFromBottom =
        document.documentElement.scrollHeight - window.scrollY - window.innerHeight
      stickToBottomRef.current = distanceFromBottom < 120
    }

    const onWheel = (e: WheelEvent) => {
      if (e.deltaY < 0) {
        stickToBottomRef.current = false
      }
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('wheel', onWheel, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('wheel', onWheel)
    }
  }, [fullPage])

  useEffect(() => {
    if (loading || messages.length > 0) {
      scrollToBottom('smooth')
    }
  }, [loading, messages.length, scrollToBottom])

  useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }, [query])

  const handleAsk = async (questionText?: string) => {
    const q = (questionText || query).trim()
    if (!q || loading) return

    stickToBottomRef.current = true
    setLoading(true)
    setPendingQuery(q)
    setShowQuickPrompts(false)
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
      setMessages((prev) => [...prev, newItem])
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

  const handleStreamComplete = useCallback((id: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, shouldStream: false } : m))
    )
  }, [])

  const handleGenerateSummary = async () => {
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
      setMode('summary')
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
        setUrlStatus(`Added "${res.data.title || target}" (${res.data.chunks_added || 1} chunks)`)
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

  return (
    <div className="flex-1 flex flex-col bg-[#08090b]">
      {/* Sticky Slim Top Bar */}
      <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 border-b border-white/[0.07] bg-[#0b0c10]/95 backdrop-blur-md flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to={`/workspace/${workspace.id}`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/[0.08] bg-[#14151a] hover:bg-white/[0.07] text-xs font-medium text-zinc-200 hover:text-white transition-colors shrink-0"
          >
            <ArrowLeft size={13} />
            <span className="hidden sm:inline">Dashboard</span>
          </Link>

          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
            <span className="text-sm font-semibold text-white truncate">
              {workspace.repository_name}
            </span>
            {effectiveFileCount > 0 && (
              <span className="hidden md:inline text-[11px] font-mono text-zinc-500">
                · {effectiveFileCount} files
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#121318] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setMode('qa')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                mode === 'qa'
                  ? 'bg-white/[0.1] text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <MessageSquare size={12} />
              <span>Chat</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('summary')
                if (!summary) handleGenerateSummary()
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                mode === 'summary'
                  ? 'bg-white/[0.1] text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <BookOpen size={12} />
              <span>{summaryLoading ? 'Generating...' : 'Guide'}</span>
            </button>
          </div>

          {mode === 'qa' && messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMessages([])
                setShowQuickPrompts(false)
              }}
              title="New chat"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/[0.08] bg-[#14151a] hover:bg-white/[0.07] text-xs font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer"
            >
              <Plus size={13} />
              <span className="hidden sm:inline">New chat</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => dispatch({ type: 'toggle-theme' })}
            aria-label={state.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={state.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="w-8 h-8 rounded-lg border border-white/[0.08] bg-[#14151a] hover:bg-white/[0.07] flex items-center justify-center text-zinc-300 hover:text-white transition-colors cursor-pointer shrink-0"
          >
            {state.theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
          </button>
        </div>
      </header>

      {/* Mode 1: Full-Page ChatGPT / Claude Conversation */}
      {mode === 'qa' && (
        <div className="flex-1 flex flex-col">
          {/* Natural-Scrolling Message Thread */}
          <div className="flex-1 px-4 sm:px-6 flex flex-col">
            {messages.length === 0 && !loading ? (
              <div className="flex-1 flex flex-col items-center justify-center py-12">
                <div className="w-full max-w-2xl space-y-7">
                  <div className="text-center space-y-3 rm-msg-enter">
                    <div className="mx-auto w-11 h-11 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex items-center justify-center text-emerald-400">
                      <Sparkles size={20} />
                    </div>
                    <h1 className="text-xl sm:text-2xl font-semibold text-white tracking-tight">
                      What would you like to understand?
                    </h1>
                    <p className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto leading-relaxed">
                      Ask about files, routes, auth, or architecture in{' '}
                      <span className="font-mono text-zinc-200">{workspace.repository_name}</span>.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {SUGGESTED_QUESTIONS.map((suggestion, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleAsk(suggestion)}
                        style={{ animationDelay: `${i * 40}ms` }}
                        className="rm-msg-enter text-left px-4 py-3 rounded-xl border border-white/[0.08] bg-[#121318] hover:bg-[#181a21] hover:border-emerald-500/35 text-xs sm:text-[13px] text-zinc-300 hover:text-white transition-all cursor-pointer flex items-center justify-between gap-2 group"
                      >
                        <span className="leading-snug">{suggestion}</span>
                        <ArrowUp
                          size={13}
                          className="rotate-45 text-zinc-600 group-hover:text-emerald-400 transition-colors shrink-0"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="max-w-3xl mx-auto w-full py-8 space-y-8">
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
            )}
          </div>

          {/* Sticky Bottom Composer */}
          <div className="sticky bottom-0 z-30 px-4 sm:px-6 pb-4 pt-3 bg-gradient-to-t from-[#08090b] via-[#08090b] to-transparent">
            <div className="max-w-3xl mx-auto space-y-2">
              {showUrlPopover && (
                <div className="rm-step-enter rounded-xl border border-white/[0.1] bg-[#121318] p-3 space-y-2 shadow-lg">
                  <div className="flex items-center justify-between text-xs text-zinc-300">
                    <span className="font-mono text-[11px] text-zinc-400">
                      Include external docs URL in RAG context
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowUrlPopover(false)}
                      className="text-zinc-500 hover:text-white cursor-pointer"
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
                      className="flex-1 rounded-lg border border-white/[0.08] bg-[#0b0c10] px-3 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/50 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={loadingWebUrl || !webUrl.trim()}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-black text-xs font-semibold transition-colors cursor-pointer shrink-0"
                    >
                      {loadingWebUrl ? 'Adding...' : 'Add'}
                    </button>
                  </form>
                  {urlStatus && (
                    <div className="text-[11px] font-mono text-emerald-400">{urlStatus}</div>
                  )}
                  {loadedUrls.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {loadedUrls.map((u, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-[10.5px] font-mono truncate max-w-xs"
                        >
                          {u}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {showQuickPrompts && messages.length > 0 && (
                <div className="rm-step-enter flex flex-wrap gap-1.5">
                  {SUGGESTED_QUESTIONS.map((suggestion, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => handleAsk(suggestion)}
                      className="px-2.5 py-1 rounded-lg border border-white/[0.08] bg-[#121318] hover:border-emerald-500/35 hover:text-white text-[11px] text-zinc-300 transition-colors cursor-pointer"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  handleAsk()
                }}
                className="rounded-2xl border border-white/[0.1] bg-[#121318] focus-within:border-emerald-500/50 shadow-[0_8px_30px_rgba(0,0,0,0.45)] px-3.5 py-2.5 space-y-2 transition-colors"
              >
                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      handleAsk()
                    }
                  }}
                  placeholder={`Message ${workspace.repository_name} Assistant...`}
                  className="w-full resize-none bg-transparent px-1 py-1 text-[14.5px] text-zinc-100 placeholder:text-zinc-500 focus:outline-none font-sans leading-relaxed"
                />

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowUrlPopover((v) => !v)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono transition-colors cursor-pointer ${
                        showUrlPopover || loadedUrls.length > 0
                          ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                          : 'bg-white/[0.04] hover:bg-white/[0.08] text-zinc-400 hover:text-zinc-200 border border-white/[0.06]'
                      }`}
                    >
                      <Globe size={11} />
                      <span>
                        {loadedUrls.length > 0 ? `${loadedUrls.length} Docs` : 'Add Docs'}
                      </span>
                    </button>

                    {messages.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowQuickPrompts((v) => !v)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono transition-colors cursor-pointer ${
                          showQuickPrompts
                            ? 'bg-white/[0.1] text-white border border-white/[0.15]'
                            : 'bg-white/[0.04] hover:bg-white/[0.08] text-zinc-400 hover:text-zinc-200 border border-white/[0.06]'
                        }`}
                      >
                        <Sparkles size={11} />
                        <span>Prompts</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={loading || !query.trim()}
                    className="w-8 h-8 rounded-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-35 disabled:hover:bg-emerald-500 text-black flex items-center justify-center transition-all cursor-pointer shrink-0"
                    title="Send message"
                  >
                    {loading ? (
                      <RefreshCw size={14} className="animate-spin" />
                    ) : (
                      <ArrowUp size={15} strokeWidth={2.5} />
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Mode 2: The 8-Part Beginner Repository Guide */}
      {mode === 'summary' && (
        <div className="flex-1 px-4 sm:px-6 py-8">
          <div className="max-w-4xl mx-auto space-y-6">
            {summaryLoading ? (
              <div className="p-8 rounded-xl border border-white/[0.08] bg-[#141416] space-y-4 rm-msg-enter">
                <div className="flex items-center gap-2.5 text-xs font-mono">
                  <span className="relative inline-flex items-center justify-center w-5 h-5 rounded-[5px] border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                    <Sparkles size={11} className="rm-pulse-dot" />
                  </span>
                  <span className="rm-shimmer-text font-medium">
                    Synthesizing 8-part plain-English repository guide...
                  </span>
                </div>
                <div className="space-y-2.5 max-w-2xl">
                  <div className="h-3.5 rounded bg-white/[0.04] rm-skeleton-bar w-3/4" />
                  <div className="h-3.5 rounded bg-white/[0.04] rm-skeleton-bar w-full" />
                  <div className="h-3.5 rounded bg-white/[0.04] rm-skeleton-bar w-2/3" />
                </div>
              </div>
            ) : summary ? (
              <div className="space-y-6">
                <div className="rm-msg-enter p-6 rounded-[8px] border border-emerald-500/30 bg-[#141416] space-y-3">
                  <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 font-semibold">
                    <Sparkles size={14} />
                    <span>1. WHAT IS THIS PROJECT?</span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold text-white font-heading leading-snug">
                    {summary.what_is_this_project || summary.headline}
                  </h3>
                  <p className="text-xs text-zinc-400 font-mono">{summary.free_guarantee}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rm-msg-enter" style={{ animationDelay: '60ms' }}>
                  <div className="p-5 rounded-[8px] border border-white/[0.08] bg-[#141416] space-y-2">
                    <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-emerald-400">
                      <Target size={14} />
                      <span>2. What Problem Does It Solve?</span>
                    </div>
                    <p className="text-xs sm:text-[13px] text-zinc-300 font-sans leading-relaxed">
                      {summary.problem_it_solves || 'Eliminates developer confusion, automates repetitive setup, and makes complex code clear.'}
                    </p>
                  </div>

                  <div className="p-5 rounded-[8px] border border-white/[0.08] bg-[#141416] space-y-2">
                    <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-blue-400">
                      <Users size={14} />
                      <span>3. Who Is This Useful For?</span>
                    </div>
                    <p className="text-xs sm:text-[13px] text-zinc-300 font-sans leading-relaxed">
                      {summary.who_is_it_for || summary.target_audience || 'Developers, students, contributors, and software teams.'}
                    </p>
                  </div>
                </div>

                <div className="rm-msg-enter p-6 rounded-[8px] border border-white/[0.08] bg-[#141416] space-y-4" style={{ animationDelay: '120ms' }}>
                  <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-purple-400">
                    <Wrench size={14} />
                    <span>4. Which Technologies Are Used &amp; Why?</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {(summary.technologies_used && summary.technologies_used.length > 0
                      ? summary.technologies_used
                      : summary.tech_stack.map((t) => ({ name: t, reason: 'Essential library powering application capabilities.' }))
                    ).map((tech, idx) => (
                      <div key={idx} className="p-3.5 rounded-[6px] border border-white/[0.06] bg-[#0c0e14] space-y-1">
                        <span className="text-xs font-bold text-white font-mono block">{tech.name}</span>
                        <p className="text-[11px] text-zinc-400 font-sans leading-relaxed">{tech.reason}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {summary.main_features && summary.main_features.length > 0 && (
                  <div className="rm-msg-enter p-6 rounded-[8px] border border-white/[0.08] bg-[#141416] space-y-3" style={{ animationDelay: '180ms' }}>
                    <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-amber-400">
                      <Sparkles size={14} />
                      <span>5. What Are The Main Features?</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {summary.main_features.map((feat, idx) => (
                        <div key={idx} className="p-3 rounded-[4px] border border-white/[0.06] bg-[#0c0e14] flex items-start gap-2.5 text-xs text-zinc-300 font-sans">
                          <Check size={14} className="text-emerald-400 shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="rm-msg-enter p-6 rounded-[8px] border border-white/[0.08] bg-[#141416] space-y-4" style={{ animationDelay: '220ms' }}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-emerald-400">
                      <FolderTree size={14} />
                      <span>6. Folder Structure &amp; File Responsibilities</span>
                    </div>
                    <span className="text-[10px] font-mono text-zinc-400">No Blank Filenames · Real Explanations</span>
                  </div>
                  <div className="space-y-2.5">
                    {(summary.folder_explanations || [
                      { path: 'src/', responsibility: 'The main workspace where all custom components and business logic are created.' },
                      { path: 'package.json', responsibility: 'The project recipe book listing commands and third-party tools.' },
                    ]).map((item, idx) => (
                      <div key={idx} className="p-3.5 rounded-[6px] border border-white/[0.06] bg-[#0c0e14] space-y-1">
                        <div className="text-xs font-mono font-bold text-emerald-400">{item.path}</div>
                        <p className="text-xs text-zinc-300 font-sans leading-relaxed">{item.responsibility}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rm-msg-enter p-6 rounded-[8px] border border-white/[0.08] bg-[#141416] space-y-4" style={{ animationDelay: '260ms' }}>
                  <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-blue-400">
                    <Route size={14} />
                    <span>7. How Do The Different Parts Work Together?</span>
                  </div>
                  <div className="space-y-2.5">
                    {(summary.how_parts_work_together || [
                      { step: 1, title: 'User Input', explanation: 'You click a button or type in the browser.' },
                      { step: 2, title: 'Backend Logic', explanation: 'The server verifies your input and runs calculation rules.' },
                      { step: 3, title: 'Data Check', explanation: 'The server retrieves or updates records safely.' },
                      { step: 4, title: 'Friendly Output', explanation: 'The browser displays clear visual results.' },
                    ]).map((part, idx) => (
                      <div key={idx} className="p-3.5 rounded-[6px] border border-white/[0.06] bg-[#0c0e14] flex items-start gap-3 text-xs text-zinc-200 font-sans">
                        <div className="w-6 h-6 rounded-[4px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-mono font-bold text-xs shrink-0 mt-0.5">
                          {part.step || idx + 1}
                        </div>
                        <div>
                          {part.title && <span className="font-semibold text-white block mb-0.5 font-sans">{part.title}</span>}
                          <p className="text-zinc-300 leading-relaxed">{part.explanation}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rm-msg-enter p-6 rounded-[8px] border border-white/[0.08] bg-[#141416] space-y-4" style={{ animationDelay: '300ms' }}>
                  <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-emerald-400">
                    <PlayCircle size={14} />
                    <span>8. How Can Someone Run This Project Locally?</span>
                  </div>
                  <div className="space-y-3">
                    {(summary.how_to_run_locally || [
                      { step: 1, command: 'npm install', explanation: 'Download supporting libraries.' },
                      { step: 2, command: 'npm run dev', explanation: 'Start local development server.' },
                    ]).map((item, idx) => (
                      <div key={idx} className="p-3.5 rounded-[6px] border border-white/[0.06] bg-[#0c0e14] space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-mono text-zinc-400">Step {item.step || idx + 1}:</span>
                          <code className="text-xs font-mono text-emerald-300 bg-black/40 px-2 py-0.5 rounded border border-white/10">
                            {item.command}
                          </code>
                        </div>
                        <p className="text-xs text-zinc-300 font-sans leading-relaxed">{item.explanation}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-10 rounded-[8px] border border-white/[0.06] bg-[#141416] text-center space-y-3">
                <Sparkles size={28} className="mx-auto text-emerald-400" />
                <h4 className="text-base font-semibold text-white">Generate 8-Part Beginner Repository Guide</h4>
                <p className="text-xs text-zinc-400 max-w-md mx-auto leading-relaxed">
                  Click below to synthesize a comprehensive, beginner-friendly guide answering the 8 core repository questions with real file responsibilities.
                </p>
                <button
                  type="button"
                  onClick={handleGenerateSummary}
                  disabled={summaryLoading}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[4px] bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold transition-all cursor-pointer shadow-sm"
                >
                  {summaryLoading ? <RefreshCw size={14} className="animate-spin" /> : <Sparkles size={14} />}
                  <span>{summaryLoading ? 'Synthesizing Guide...' : 'Generate 8-Part Guide'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
