import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  RefreshCw,
  Cpu,
  Github,
  ExternalLink,
  Route,
  FolderTree,
  LayoutGrid,
  MessageSquare,
  Search,
  Home,
  Plus,
  GitBranch,
  Star,
} from 'lucide-react'
import { useGithubSummary, useWorkspace, useWorkspaces } from '../hooks/useWorkspaces'
import { useAppState } from '../state/AppState'
import { Shell } from '../components/layout/Shell'
import { GithubSummary } from '../components/workspace/GithubSummary'
import { GithubExplorer } from '../components/workspace/GithubExplorer'
import { ImportantPaths } from '../components/workspace/ImportantPaths'
import { RagAssistant } from '../components/workspace/RagAssistant'

type TabId = 'overview' | 'explorer' | 'routes' | 'rag'

export function WorkspacePage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { state } = useAppState()
  const [activeTab, setActiveTab] = useState<TabId>('overview')
  const [sidebarSearch, setSidebarSearch] = useState('')

  const { data: workspace } = useWorkspace(id)
  const { data: allWorkspaces = [] } = useWorkspaces()
  const githubSummary = useGithubSummary(id, Boolean(workspace?.github_repository_url))

  const sidebarWorkspaces = useMemo(() => {
    const seen = new Set<string>()
    const deduped = allWorkspaces.filter((ws) => {
      if (!ws.github_repository_url) return true
      const norm = ws.github_repository_url.trim().toLowerCase().replace(/\.git$/i, '').replace(/\/+$/, '')
      if (seen.has(norm)) return false
      seen.add(norm)
      return true
    })
    const q = sidebarSearch.trim().toLowerCase()
    if (!q) return deduped
    return deduped.filter((ws) => ws.repository_name.toLowerCase().includes(q))
  }, [allWorkspaces, sidebarSearch])

  if (!workspace) {
    return (
      <Shell>
        <div className="mx-auto max-w-7xl px-6 py-24 text-center space-y-3">
          <div className="inline-flex items-center gap-2 font-mono text-xs text-zinc-300">
            <RefreshCw size={15} className="animate-spin" />
            <span>Loading workspace...</span>
          </div>
        </div>
      </Shell>
    )
  }

  const summaryData = githubSummary.data
  const analysis = summaryData?.analysis
  const routeCount = analysis?.routes_and_endpoints.length || 0
  const fileCount = analysis?.files_analyzed.length || workspace.source_file_count || 0
  const modelCount = analysis?.data_models.length || 0
  const entryCount = analysis?.entry_points.length || 0
  const manifestCount = analysis?.dependency_manifests.length || 0

  const milestones = [
    { label: 'Entry Points', detail: entryCount ? `${entryCount} detected` : 'Scanned', done: entryCount > 0 },
    { label: 'API Routes', detail: routeCount ? `${routeCount} endpoints` : 'None', done: routeCount > 0 },
    { label: 'Data Models', detail: modelCount ? `${modelCount} schemas` : 'None', done: modelCount > 0 },
    { label: 'Manifests', detail: manifestCount ? `${manifestCount} files` : 'Checked', done: manifestCount > 0 },
  ]

  const completedStages = milestones.filter((m) => m.done).length
  const coveragePct = Math.round((completedStages / milestones.length) * 100)

  return (
    <Shell>
      <div className="mx-auto max-w-[1440px] px-3 py-5 sm:px-6">
        <div className="rounded-2xl border border-white/[0.08] bg-[#111214] overflow-hidden flex flex-col lg:flex-row min-h-[calc(100vh-8.5rem)] shadow-[0_20px_50px_rgba(0,0,0,0.45)]">
          {/* LEFT SIDEBAR */}
          <aside className="w-full lg:w-60 shrink-0 border-b lg:border-b-0 lg:border-r border-white/[0.07] bg-[#0e0f11] flex flex-col justify-between">
            <div className="p-3.5 space-y-5">
              {/* Workspace Brand */}
              <div className="flex items-center justify-between px-1.5">
                <Link to="/" className="flex items-center gap-2 text-xs font-semibold text-white hover:text-zinc-300 transition-colors">
                  <span className="w-5 h-5 rounded bg-white text-black flex items-center justify-center text-[10px] font-bold">
                    R
                  </span>
                  <span>RepoMentor</span>
                </Link>
                <span className="text-[10px] font-mono text-zinc-500">Board</span>
              </div>

              {/* Search */}
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500" />
                <input
                  type="text"
                  value={sidebarSearch}
                  onChange={(e) => setSidebarSearch(e.target.value)}
                  placeholder="Search workspaces"
                  className="w-full rounded-lg border border-white/[0.07] bg-[#15161a] py-1.5 pl-8 pr-2.5 text-xs text-zinc-200 placeholder:text-zinc-500 focus:border-white/20 focus:outline-none"
                />
              </div>

              {/* Primary Navigation */}
              <nav className="space-y-0.5 text-xs">
                <Link
                  to="/"
                  className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-md text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04] transition-colors"
                >
                  <Home size={14} />
                  <span>All Workspaces</span>
                </Link>
                <SidebarNavButton
                  active={activeTab === 'overview'}
                  onClick={() => setActiveTab('overview')}
                  icon={<LayoutGrid size={14} />}
                  label="Overview"
                />
                {workspace.github_repository_url && (
                  <SidebarNavButton
                    active={activeTab === 'explorer'}
                    onClick={() => setActiveTab('explorer')}
                    icon={<FolderTree size={14} />}
                    label="Code Explorer"
                    count={fileCount || undefined}
                  />
                )}
                <SidebarNavButton
                  active={activeTab === 'routes'}
                  onClick={() => setActiveTab('routes')}
                  icon={<Route size={14} />}
                  label="API & Routes"
                  count={routeCount || undefined}
                />
                <SidebarNavButton
                  active={activeTab === 'rag'}
                  onClick={() => setActiveTab('rag')}
                  icon={<MessageSquare size={14} />}
                  label="Ask Assistant"
                />
              </nav>

              {/* Saved Workspaces List */}
              <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
                <div className="flex items-center justify-between px-2 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                  <span>Projects</span>
                  <Link to="/new" className="text-zinc-400 hover:text-white" title="New workspace">
                    <Plus size={12} />
                  </Link>
                </div>

                <div className="space-y-1 max-h-56 overflow-y-auto pr-0.5">
                  {sidebarWorkspaces.map((ws) => {
                    const isCurrent = ws.id === id
                    return (
                      <button
                        key={ws.id}
                        type="button"
                        onClick={() => navigate(`/workspace/${ws.id}`)}
                        className={`w-full text-left px-2.5 py-2 rounded-lg transition-colors cursor-pointer ${
                          isCurrent
                            ? 'bg-white/[0.08] text-white'
                            : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              isCurrent ? 'bg-emerald-400' : 'bg-zinc-600'
                            }`}
                          />
                          <span className="text-xs font-medium truncate">{ws.repository_name}</span>
                        </div>
                        <div className="text-[10px] text-zinc-500 pl-3.5 mt-0.5 truncate">
                          {ws.language || 'Repository'} · {ws.source_file_count || 0} files
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Bottom User Footer */}
            <div className="p-3.5 border-t border-white/[0.06] flex items-center gap-2.5">
              {state.githubUser?.avatar_url ? (
                <img
                  src={state.githubUser.avatar_url}
                  alt={state.githubUser.username}
                  className="w-7 h-7 rounded-full object-cover border border-white/10"
                />
              ) : (
                <div className="w-7 h-7 rounded-full bg-white/[0.08] flex items-center justify-center text-xs font-medium text-zinc-300">
                  {(state.githubUser?.username || state.authEmail || 'G')[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-medium text-zinc-200 truncate">
                  {state.githubUser ? `@${state.githubUser.username}` : state.authEmail || 'Guest session'}
                </div>
                <div className="text-[10px] text-zinc-500 truncate">
                  {summaryData?.configured ? 'Authenticated' : 'Public mode'}
                </div>
              </div>
            </div>
          </aside>

          {/* CENTER MAIN BOARD */}
          <main className="flex-1 min-w-0 flex flex-col">
            {/* Top Header Bar */}
            <header className="px-5 py-3.5 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs min-w-0">
                <Link to="/" className="text-zinc-500 hover:text-zinc-300 transition-colors">
                  Projects
                </Link>
                <span className="text-zinc-600">/</span>
                <span className="text-white font-semibold truncate">{workspace.repository_name}</span>
              </div>

              <div className="flex items-center gap-2">
                {workspace.github_repository_url && (
                  <a
                    href={workspace.github_repository_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs text-zinc-200 transition-colors"
                  >
                    <Github size={13} />
                    <span className="hidden sm:inline">GitHub</span>
                    <ExternalLink size={11} className="text-zinc-500" />
                  </a>
                )}

                <Link
                  to="/new"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#27272a] hover:bg-[#3f3f46] border border-white/[0.08] text-xs font-medium text-zinc-100 transition-colors"
                >
                  <Plus size={13} />
                  <span>New</span>
                </Link>
              </div>
            </header>

            {/* Sub-Tab Strip */}
            <div className="px-5 pt-2.5 border-b border-white/[0.07] flex items-center gap-1 overflow-x-auto">
              <TabPill active={activeTab === 'overview'} onClick={() => setActiveTab('overview')} label="Overview" />
              {workspace.github_repository_url && (
                <TabPill
                  active={activeTab === 'explorer'}
                  onClick={() => setActiveTab('explorer')}
                  label="Code Explorer"
                  count={fileCount || undefined}
                />
              )}
              <TabPill
                active={activeTab === 'routes'}
                onClick={() => setActiveTab('routes')}
                label="API & Routes"
                count={routeCount || undefined}
              />
              <TabPill active={activeTab === 'rag'} onClick={() => setActiveTab('rag')} label="Ask Assistant" />
            </div>

            {/* Main Scrollable Content */}
            <div className="p-5 sm:p-6 space-y-6 flex-1">
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  {/* Description & Status Row */}
                  <div className="space-y-3">
                    <p className="text-sm text-zinc-300 leading-relaxed max-w-3xl">
                      {summaryData?.description ||
                        summaryData?.structured_overview?.what_it_does.content ||
                        'Analyzing repository structure, entry points, and architecture.'}
                    </p>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-medium">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        {summaryData?.available ? 'Analyzed' : workspace.state.replaceAll('_', ' ')}
                      </span>
                      {summaryData?.language && (
                        <span className="inline-flex items-center gap-1.5 text-zinc-300">
                          <Cpu size={13} className="text-zinc-500" />
                          {summaryData.language}
                        </span>
                      )}
                      {summaryData?.default_branch && (
                        <span className="inline-flex items-center gap-1.5 text-zinc-400 font-mono">
                          <GitBranch size={13} className="text-zinc-500" />
                          {summaryData.default_branch}
                        </span>
                      )}
                      {summaryData?.stars !== undefined && (
                        <span className="inline-flex items-center gap-1 text-zinc-400 font-mono">
                          <Star size={12} className="text-zinc-500" />
                          {summaryData.stars.toLocaleString()}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 4-Column Metric Row (Matching Project Board Screenshot) */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 rounded-xl border border-white/[0.08] bg-[#141518] divide-y sm:divide-y-0 sm:divide-x divide-white/[0.07]">
                    <div className="p-4 space-y-2">
                      <div className="text-[11px] text-zinc-400">Coverage</div>
                      <div className="flex items-center gap-3">
                        <span className="text-xl font-semibold text-white">{coveragePct}%</span>
                        <div className="flex-1 h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                          <div className="h-full bg-zinc-200 rounded-full" style={{ width: `${coveragePct}%` }} />
                        </div>
                      </div>
                    </div>

                    <div
                      onClick={() => workspace.github_repository_url && setActiveTab('explorer')}
                      className={`p-4 space-y-1 ${workspace.github_repository_url ? 'cursor-pointer hover:bg-white/[0.02]' : ''}`}
                    >
                      <div className="text-[11px] text-zinc-400">Files analyzed</div>
                      <div className="text-xl font-semibold text-white">{fileCount}</div>
                      <div className="text-[11px] text-zinc-500">Clean source index</div>
                    </div>

                    <div
                      onClick={() => setActiveTab('routes')}
                      className="p-4 space-y-1 cursor-pointer hover:bg-white/[0.02]"
                    >
                      <div className="text-[11px] text-zinc-400">API endpoints</div>
                      <div className="text-xl font-semibold text-white">{routeCount}</div>
                      <div className="text-[11px] text-zinc-500">{modelCount} data models</div>
                    </div>

                    <div
                      onClick={() => setActiveTab('rag')}
                      className="p-4 space-y-1 cursor-pointer hover:bg-white/[0.02]"
                    >
                      <div className="text-[11px] text-zinc-400">Entry points</div>
                      <div className="text-xl font-semibold text-white">{entryCount}</div>
                      <div className="text-[11px] text-zinc-500">{manifestCount} manifests</div>
                    </div>
                  </div>

                  {/* Architecture Milestones Strip */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-zinc-200">
                        Analysis Stages{' '}
                        <span className="text-zinc-500 font-normal ml-1">
                          {completedStages} of {milestones.length} detected
                        </span>
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {milestones.map((m) => (
                        <div
                          key={m.label}
                          className="rounded-xl border border-white/[0.08] bg-[#141518] p-3 space-y-2"
                        >
                          <div className="text-xs font-medium text-zinc-200 truncate">{m.label}</div>
                          <div className="text-[11px] text-zinc-500">{m.detail}</div>
                          <div className="h-1 rounded-full bg-white/[0.07] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${m.done ? 'bg-emerald-400 w-full' : 'bg-zinc-600 w-1/4'}`}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Detailed Plain-English Overview */}
                  <GithubSummary
                    summary={githubSummary.data}
                    loading={githubSummary.isLoading}
                    error={githubSummary.error}
                  />
                </div>
              )}

              {activeTab === 'explorer' && workspace.github_repository_url && (
                <GithubExplorer workspaceId={id} />
              )}

              {activeTab === 'routes' && (
                <ImportantPaths
                  analysis={githubSummary.data?.analysis}
                  loading={githubSummary.isLoading}
                  error={githubSummary.error}
                />
              )}

              {activeTab === 'rag' && <RagAssistant workspace={workspace} />}
            </div>
          </main>
        </div>
      </div>
    </Shell>
  )
}

function SidebarNavButton({
  active,
  onClick,
  icon,
  label,
  count,
}: {
  active: boolean
  onClick: () => void
  icon: React.ReactNode
  label: string
  count?: number
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md transition-colors cursor-pointer ${
        active
          ? 'bg-white/[0.08] text-white font-medium'
          : 'text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.04]'
      }`}
    >
      <span className="flex items-center gap-2.5 truncate">
        {icon}
        <span className="truncate">{label}</span>
      </span>
      {count !== undefined && (
        <span className="text-[10px] font-mono text-zinc-500">{count}</span>
      )}
    </button>
  )
}

function TabPill({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean
  onClick: () => void
  label: string
  count?: number
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border-b-2 -mb-px transition-colors whitespace-nowrap cursor-pointer ${
        active
          ? 'border-white text-white'
          : 'border-transparent text-zinc-400 hover:text-zinc-200'
      }`}
    >
      <span>{label}</span>
      {count !== undefined && (
        <span className="px-1.5 py-0.5 rounded bg-white/[0.07] text-[10px] font-mono text-zinc-400">
          {count}
        </span>
      )}
    </button>
  )
}
