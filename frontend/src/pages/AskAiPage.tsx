import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ArrowUp,
  Bell,
  BookOpen,
  Calendar,
  Code2,
  Database,
  FolderGit2,
  FolderTree,
  GitBranch,
  Github,
  Globe,
  Home,
  LayoutGrid,
  LoaderCircle,
  MessageCircle,
  Moon,
  PanelLeft,
  Plus,
  Route,
  Server,
  Sparkles,
  SquarePen,
  Sun,
  X,
  Zap,
} from 'lucide-react'
import { api } from '../lib/api'
import { useGithubSummary, useWorkspaces } from '../hooks/useWorkspaces'
import { RagAssistant } from '../components/workspace/RagAssistant'
import { useAppState } from '../state/AppState'
import type { Workspace } from '../types/api'

export function AskAiPage() {
  const { state, dispatch } = useAppState()
  const queryClient = useQueryClient()
  const [searchParams] = useSearchParams()
  const repoParam = searchParams.get('repo') || ''
  const { data: workspaces = [], isLoading } = useWorkspaces()

  const [selectedId, setSelectedId] = useState<string>(repoParam)
  const [connectOpen, setConnectOpen] = useState(false)
  const [repoUrl, setRepoUrl] = useState('')
  const [initialQuestion, setInitialQuestion] = useState('')
  const [queuedPrompt, setQueuedPrompt] = useState<string | undefined>(undefined)

  useEffect(() => {
    if (repoParam) {
      setSelectedId(repoParam)
    } else if (!selectedId && workspaces.length > 0) {
      setSelectedId(workspaces[0].id)
    }
  }, [repoParam, workspaces, selectedId])

  const activeWorkspace = useMemo(
    () => workspaces.find((ws) => ws.id === selectedId) || workspaces[0] || null,
    [workspaces, selectedId]
  )

  const githubSummary = useGithubSummary(
    activeWorkspace?.id || '',
    Boolean(activeWorkspace?.github_repository_url)
  )

  const connectRepoMutation = useMutation({
    mutationFn: async ({ url, prompt }: { url: string; prompt?: string }) => {
      const cleaned = url.trim().replace(/\/+$/, '').replace(/\.git$/i, '')
      const inferredName = cleaned.split('/').slice(-2).join('/') || 'repository'
      const res = await api.post<Workspace>('/repository-workspaces', {
        repository_name: inferredName,
        github_repository_url: url.trim(),
      })
      return { workspace: res.data, prompt }
    },
    onSuccess: async ({ workspace, prompt }) => {
      await queryClient.invalidateQueries({ queryKey: ['workspaces'] })
      setQueuedPrompt(prompt)
      setSelectedId(workspace.id)
      setRepoUrl('')
      setInitialQuestion('')
      setConnectOpen(false)
    },
  })

  const errorMessage =
    connectRepoMutation.error && 'response' in connectRepoMutation.error
      ? (connectRepoMutation.error.response as { data?: { detail?: string } })?.data?.detail ||
        'Could not connect that GitHub repository URL.'
      : connectRepoMutation.error
      ? 'Unable to reach the backend API on port 8000.'
      : null

  const fileCount =
    githubSummary.data?.analysis?.files_analyzed.length ||
    activeWorkspace?.source_file_count ||
    0

  if (activeWorkspace && !connectOpen) {
    return (
      <RagAssistant
        key={activeWorkspace.id}
        workspace={activeWorkspace}
        workspaces={workspaces}
        onSelectWorkspace={(nextId) => {
          setQueuedPrompt(undefined)
          setSelectedId(nextId)
        }}
        fileCount={fileCount}
        fullPage
        backTo={`/my-workspace?repo=${activeWorkspace.id}`}
        initialQuery={queuedPrompt}
        onAddRepo={() => setConnectOpen(true)}
      />
    )
  }

  return (
    <div className="rm-nt-shell">
      <aside className="rm-nt-sidebar" aria-label="AI Chat sidebar">
        <div className="flex items-center justify-between px-1 pb-0.5">
          <span className="rm-nt-icon-btn" style={{ cursor: 'default' }}>
            <PanelLeft size={16} />
          </span>
          <div className="flex items-center gap-0.5">
            <Link to="/my-workspace" className="rm-nt-icon-btn" title="Dashboard">
              <Bell size={15} />
            </Link>
            <button
              type="button"
              className="rm-nt-icon-btn"
              onClick={() => activeWorkspace && setConnectOpen(false)}
              title="New chat"
            >
              <SquarePen size={15} />
            </button>
          </div>
        </div>

        <div className="rm-nt-search">
          <span style={{ color: 'var(--nt-subtle)' }}>Search or ask</span>
          <span className="rm-nt-kbd">⌘K</span>
        </div>

        <div className="rm-nt-seg-row">
          <Link to="/" className="rm-nt-icon-btn" title="Home">
            <Home size={16} />
          </Link>
          <span className="rm-nt-chat-pill">
            <MessageCircle size={14} />
            <span>Chat</span>
          </span>
          <Link to="/my-workspace" className="rm-nt-icon-btn" title="Dashboard">
            <Calendar size={15} />
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="rm-nt-section-label">Repositories</div>
          {workspaces.map((ws) => (
            <button
              key={ws.id}
              type="button"
              className="rm-nt-nav-item"
              onClick={() => {
                setSelectedId(ws.id)
                setConnectOpen(false)
              }}
            >
              <Github size={14} style={{ color: 'var(--nt-muted)' }} />
              <span className="truncate">{ws.repository_name}</span>
            </button>
          ))}
        </div>

        <div className="pt-2 space-y-2" style={{ borderTop: '1px solid var(--nt-border)' }}>
          <Link to="/my-workspace" className="rm-nt-nav-item" style={{ color: 'var(--nt-muted)', fontSize: 12.5 }}>
            <LayoutGrid size={14} />
            <span>Dashboard</span>
          </Link>

          <div className="flex items-center justify-between gap-2 px-1 pt-0.5">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-5 h-5 rounded-md flex items-center justify-center text-[10.5px] font-bold shrink-0"
                style={{ background: 'var(--nt-ink)', color: 'var(--nt-bg)' }}
              >
                R
              </span>
              <span className="text-[12.5px] font-semibold truncate">Local Workspace</span>
            </div>
            <button
              type="button"
              className="rm-nt-icon-btn"
              style={{ width: 24, height: 24 }}
              onClick={() =>
                dispatch({ type: 'set-theme', theme: state.theme === 'light' ? 'dark' : 'light' })
              }
              aria-label="Toggle theme"
            >
              {state.theme === 'light' ? <Moon size={13} /> : <Sun size={13} />}
            </button>
          </div>
        </div>
      </aside>

      <main className="rm-nt-main">
        {activeWorkspace && (
          <button
            type="button"
            onClick={() => setConnectOpen(false)}
            className="rm-nt-icon-btn"
            style={{ position: 'absolute', top: 14, right: 16 }}
            title="Close"
            aria-label="Cancel adding repository"
          >
            <X size={16} />
          </button>
        )}

        <div className="flex-1 flex flex-col items-center justify-center px-5 py-12">
          <div className="w-full max-w-[640px] flex flex-col items-center gap-5 rm-msg-enter">
            <div className="rm-nt-avatar" aria-hidden="true">
              <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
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

            <h1
              className="text-[28px] sm:text-[31px] font-semibold text-center"
              style={{ color: 'var(--nt-ink)', letterSpacing: '-0.028em' }}
            >
              How may I be of service?
            </h1>

            {isLoading ? (
              <div className="rm-nt-stack-wrap p-5 text-center text-xs" style={{ color: 'var(--nt-muted)' }}>
                Loading saved repositories...
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!repoUrl.trim() || connectRepoMutation.isPending) return
                  connectRepoMutation.mutate({
                    url: repoUrl,
                    prompt: initialQuestion.trim() || undefined,
                  })
                }}
                className="rm-nt-stack-wrap"
                data-has-banner="true"
              >
                <div className="rm-nt-prompt-box">
                  <div className="flex items-center gap-2 pb-2" style={{ borderBottom: '1px solid var(--nt-border)' }}>
                    <FolderGit2 size={15} style={{ color: 'var(--nt-muted)', flexShrink: 0 }} />
                    <input
                      type="url"
                      required
                      value={repoUrl}
                      onChange={(e) => setRepoUrl(e.target.value)}
                      placeholder="Paste GitHub URL (https://github.com/owner/repo)"
                      className="w-full bg-transparent text-[13.5px] focus:outline-none"
                      style={{ color: 'var(--nt-ink)' }}
                    />
                  </div>
                  <textarea
                    rows={1}
                    value={initialQuestion}
                    onChange={(e) => setInitialQuestion(e.target.value)}
                    placeholder="Ask RepoMentor AI"
                    className="rm-nt-textarea"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <span className="rm-nt-icon-btn" style={{ width: 26, height: 26, cursor: 'default' }}>
                        <Plus size={15} />
                      </span>
                      <span className="rm-nt-prompt-btn" style={{ cursor: 'default' }}>
                        Always ask
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="rm-nt-prompt-btn" style={{ cursor: 'default' }}>
                        Auto
                      </span>
                      <button
                        type="submit"
                        disabled={connectRepoMutation.isPending || !repoUrl.trim()}
                        className="rm-nt-send"
                        title="Connect & Ask AI"
                      >
                        {connectRepoMutation.isPending ? (
                          <LoaderCircle size={13} className="animate-spin" />
                        ) : (
                          <ArrowUp size={14} strokeWidth={2.3} />
                        )}
                      </button>
                    </div>
                  </div>
                  {errorMessage && (
                    <div className="text-xs text-red-500 pt-1">{errorMessage}</div>
                  )}
                </div>

                <div className="rm-nt-banner-strip">
                  <span>Get better answers from your sources</span>
                  <div className="flex items-center gap-1.5">
                    <Github size={14} style={{ color: 'var(--nt-ink)' }} />
                    <Globe size={14} style={{ color: '#2563eb' }} />
                    <Route size={14} style={{ color: '#059669' }} />
                    <Database size={14} style={{ color: '#d97706' }} />
                    <Zap size={14} style={{ color: '#10b981' }} />
                    <Code2 size={14} style={{ color: '#7c3aed' }} />
                    <Server size={14} style={{ color: '#ea580c' }} />
                    <GitBranch size={14} style={{ color: '#0284c7' }} />
                  </div>
                </div>
              </form>
            )}

            <div className="rm-nt-quick-row pt-0.5">
              <button
                type="button"
                className="rm-nt-quick-item"
                onClick={() => setInitialQuestion('Create a full repository guide')}
              >
                <BookOpen size={14} />
                <span>Guide</span>
              </button>
              <button
                type="button"
                className="rm-nt-quick-item"
                onClick={() => setInitialQuestion('Explain this project in simple terms')}
              >
                <Sparkles size={14} />
                <span>Explain</span>
              </button>
              <button
                type="button"
                className="rm-nt-quick-item"
                onClick={() => setInitialQuestion('How do API routes reach the database?')}
              >
                <Route size={14} />
                <span>Trace Routes</span>
              </button>
              <button
                type="button"
                className="rm-nt-quick-item"
                onClick={() => setInitialQuestion('Explain the folder structure and file roles')}
              >
                <FolderTree size={14} />
                <span>Structure</span>
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
