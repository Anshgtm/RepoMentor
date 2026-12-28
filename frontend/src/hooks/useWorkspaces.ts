import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { AccountHistoryResponse, GithubSummary, Guide, RagSummary, Workspace } from '../types/api'

export function useWorkspaces() {
  return useQuery({
    queryKey: ['workspaces'],
    queryFn: async () => (await api.get<{ workspaces: Workspace[] }>('/repository-workspaces')).data.workspaces,
  })
}

export function useAccountHistory(enabled: boolean) {
  return useQuery({
    queryKey: ['account-history'],
    queryFn: async () =>
      (await api.get<AccountHistoryResponse>('/repository-workspaces/account/history')).data,
    enabled,
  })
}

export function useWorkspace(id: string) {
  return useQuery({
    queryKey: ['workspace', id],
    queryFn: async () => (await api.get<Workspace>(`/repository-workspaces/${id}`)).data,
    enabled: Boolean(id),
  })
}

export function useGuide(id: string, enabled: boolean) {
  return useQuery({
    queryKey: ['guide', id],
    queryFn: async () => (await api.get<Guide>(`/repository-workspaces/${id}/guide`)).data,
    enabled,
    retry: false,
    refetchOnWindowFocus: false,
  })
}

export function useGithubSummary(id: string, enabled: boolean) {
  return useQuery({
    queryKey: ['github-summary', id],
    queryFn: async () => (await api.get<GithubSummary>(`/repository-workspaces/${id}/github-summary`)).data,
    enabled,
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 10 * 60 * 1000,
  })
}

export function useRagSummary(id: string, enabled: boolean, params?: { repository_name?: string; github_repository_url?: string | null }) {
  return useQuery({
    queryKey: ['rag-summary', id],
    queryFn: async () =>
      (
        await api.get<RagSummary>(`/repository-workspaces/${id}/rag/summary`, {
          params: params
            ? {
                repository_name: params.repository_name,
                github_repository_url: params.github_repository_url || undefined,
              }
            : undefined,
        })
      ).data,
    enabled,
    retry: false,
    refetchOnWindowFocus: false,
    staleTime: 10 * 60 * 1000,
  })
}
