import { useParams } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import { useGithubSummary, useWorkspace } from '../hooks/useWorkspaces'
import { RagAssistant } from '../components/workspace/RagAssistant'

export function WorkspaceAssistantPage() {
  const { id = '' } = useParams()
  const { data: workspace } = useWorkspace(id)
  const githubSummary = useGithubSummary(id, Boolean(workspace?.github_repository_url))

  if (!workspace) {
    return (
      <div className="min-h-screen bg-[#08090b] text-[#f8fafc] flex items-center justify-center">
        <div className="inline-flex items-center gap-2 font-mono text-xs text-zinc-300">
          <RefreshCw size={15} className="animate-spin text-emerald-400" />
          <span>Loading assistant...</span>
        </div>
      </div>
    )
  }

  const fileCount =
    githubSummary.data?.analysis?.files_analyzed.length || workspace.source_file_count || 0

  return (
    <div className="min-h-screen bg-[#08090b] text-[#f8fafc] flex flex-col">
      <RagAssistant workspace={workspace} fileCount={fileCount} fullPage />
    </div>
  )
}
