import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { GlassyDashboard } from '../components/ui/glassy-dashboard'
import {
  useAccountHistory,
  useGithubSummary,
  useGuide,
  useRagSummary,
  useWorkspaces,
} from '../hooks/useWorkspaces'
import { useAppState } from '../state/AppState'
import { api } from '../lib/api'
import type { AccountHistoryEntry, Workspace } from '../types/api'

const LOCAL_PINS_KEY = 'repomentor-local-pins'

function readLocalPins(): string[] {
  try {
    const raw = localStorage.getItem(LOCAL_PINS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function MyWorkspacePage() {
  const { state, dispatch } = useAppState()
  const { hash } = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const isSignedIn = Boolean(state.authEmail)
  const { data: historyData, isLoading: historyLoading } = useAccountHistory(isSignedIn)
  const { data: fallbackWorkspaces = [], isLoading: workspacesLoading } = useWorkspaces()

  const [localPins, setLocalPins] = useState<string[]>(readLocalPins)
  const selectedRepoId = searchParams.get('repo')

  const handleSelectRepo = (workspaceId: string | null) => {
    if (workspaceId) {
      setSearchParams({ repo: workspaceId })
    } else {
      setSearchParams({})
    }
  }

  const entries: AccountHistoryEntry[] = useMemo(() => {
    const serverEntries = isSignedIn ? historyData?.history || [] : []
    if (serverEntries.length > 0) return serverEntries

    return fallbackWorkspaces.map((ws) => ({
      workspace_id: ws.id,
      repository_name: ws.repository_name,
      github_repository_url: ws.github_repository_url,
      language: ws.language,
      state: ws.state,
      source_file_count: ws.source_file_count || 0,
      last_action: ws.state === 'guide_generated' ? 'guide' : 'opened',
      first_accessed_at: ws.created_at || new Date().toISOString(),
      last_accessed_at: ws.updated_at || ws.created_at || new Date().toISOString(),
      access_count: 1,
      actions: [
        {
          action: ws.state === 'guide_generated' ? 'guide' : 'opened',
          detail: ws.github_repository_url || 'Workspace snapshot',
          at: ws.updated_at || ws.created_at || new Date().toISOString(),
        },
      ],
    }))
  }, [isSignedIn, historyData?.history, fallbackWorkspaces])

  const selectedEntry = useMemo(
    () => (selectedRepoId ? entries.find((e) => e.workspace_id === selectedRepoId) || null : null),
    [entries, selectedRepoId]
  )

  const githubSummary = useGithubSummary(
    selectedRepoId || '',
    Boolean(selectedRepoId && selectedEntry?.github_repository_url)
  )

  const ragSummary = useRagSummary(selectedRepoId || '', Boolean(selectedRepoId), {
    repository_name: selectedEntry?.repository_name,
    github_repository_url: selectedEntry?.github_repository_url,
  })

  const guideQuery = useGuide(selectedRepoId || '', Boolean(selectedRepoId))

  useEffect(() => {
    if (githubSummary.isSuccess) {
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
      if (isSignedIn) {
        queryClient.invalidateQueries({ queryKey: ['account-history'] })
      }
    }
  }, [githubSummary.dataUpdatedAt, githubSummary.isSuccess, isSignedIn, queryClient])

  const pinnedIds = isSignedIn ? historyData?.pinned_workspace_ids || [] : localPins

  const prefsMutation = useMutation({
    mutationFn: (payload: { pinned_workspace_ids?: string[] }) =>
      api.put('/repository-workspaces/account/preferences', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['account-history'] })
    },
  })

  const removeHistoryMutation = useMutation({
    mutationFn: (workspaceId: string) =>
      isSignedIn
        ? api.delete(`/repository-workspaces/account/history/${workspaceId}`)
        : api.delete(`/repository-workspaces/${workspaceId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['account-history'] })
      queryClient.invalidateQueries({ queryKey: ['workspaces'] })
    },
  })

  const togglePin = (workspaceId: string) => {
    const nextPinned = pinnedIds.includes(workspaceId)
      ? pinnedIds.filter((id) => id !== workspaceId)
      : [workspaceId, ...pinnedIds]

    if (isSignedIn) {
      prefsMutation.mutate({ pinned_workspace_ids: nextPinned })
    } else {
      setLocalPins(nextPinned)
      try {
        localStorage.setItem(LOCAL_PINS_KEY, JSON.stringify(nextPinned))
      } catch {}
    }
  }

  const handleAnalyzeRepoUrl = async (repoUrl: string) => {
    const cleaned = repoUrl.trim().replace(/\/+$/, '').replace(/\.git$/i, '')
    const inferredName = cleaned.split('/').slice(-2).join('/') || 'repository'
    const res = await api.post<Workspace>('/repository-workspaces', {
      repository_name: inferredName,
      github_repository_url: repoUrl.trim(),
    })
    await queryClient.invalidateQueries({ queryKey: ['workspaces'] })
    if (isSignedIn) {
      await queryClient.invalidateQueries({ queryKey: ['account-history'] })
    }
    return res.data.id
  }

  const displayName = state.githubUser?.username
    ? `@${state.githubUser.username}`
    : state.authEmail
    ? state.authEmail.split('@')[0]
    : 'Local Workspace'

  return (
    <GlassyDashboard
      workspaceName="REPOMENTOR"
      accountHandle={displayName}
      authEmail={state.authEmail || 'Local browser workspace'}
      avatarUrl={state.githubUser?.avatar_url}
      panelFrost={12}
      initialTheme={state.theme}
      initialSection={hash === '#board' ? 'board' : 'overview'}
      selectedRepoId={selectedRepoId}
      onSelectRepo={handleSelectRepo}
      repoReport={{
        summary: githubSummary.data,
        summaryLoading: githubSummary.isLoading,
        summaryError: githubSummary.error,
        ragSummary: ragSummary.data,
        ragLoading: ragSummary.isLoading,
        guideData: guideQuery.data,
        onRefresh: () => {
          githubSummary.refetch()
          ragSummary.refetch()
          guideQuery.refetch()
        },
      }}
      onAnalyzeRepoUrl={handleAnalyzeRepoUrl}
      onThemeChange={(next) => dispatch({ type: 'set-theme', theme: next })}
      entries={entries}
      pinnedIds={pinnedIds}
      isLoading={isSignedIn ? historyLoading : workspacesLoading}
      onTogglePin={togglePin}
      onRemoveHistory={(id) => {
        if (selectedRepoId === id) handleSelectRepo(null)
        removeHistoryMutation.mutate(id)
      }}
      onOpenAssistant={(id) => navigate(`/ask-ai?repo=${id}`)}
      onNavigateAskAi={() => navigate('/ask-ai')}
      onNavigateDashboard={(target) => navigate(target === 'board' ? '/my-workspace#board' : '/my-workspace')}
      onOpenHome={() => navigate('/')}
    />
  )
}
