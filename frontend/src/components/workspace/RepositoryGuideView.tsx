import {
  BookOpen,
  Check,
  FolderTree,
  LoaderCircle,
  PlayCircle,
  Route,
  Sparkles,
  Target,
  Users,
  Wrench,
} from 'lucide-react'
import type { Guide, RagSummary } from '../../types/api'

export function RepositoryGuideView({
  ragSummary,
  ragLoading,
  guideData,
  repoName,
  onRetry,
}: {
  ragSummary?: RagSummary
  ragLoading: boolean
  guideData?: Guide
  repoName: string
  onRetry?: () => void
}) {
  if (ragLoading) {
    return (
      <div className="rounded-lg border border-white/10 bg-[#141416] p-8 text-center space-y-3 my-4 shadow-sm">
        <div className="flex items-center justify-center gap-2 text-emerald-400 font-mono text-xs">
          <LoaderCircle size={18} className="animate-spin" />
          <span>Fetching plain-English repository guide for {repoName}...</span>
        </div>
        <p className="text-xs text-zinc-500">
          Synthesizing folder responsibilities, architectural flow, tech stack, and local run steps
        </p>
      </div>
    )
  }

  if (!ragSummary && !guideData) {
    return (
      <div className="rounded-lg border border-white/[0.08] bg-[#141416] p-8 text-center space-y-3 my-4">
        <BookOpen size={24} className="mx-auto text-emerald-400" />
        <h3 className="text-sm font-semibold text-white">Repository Guide Unavailable</h3>
        <p className="text-xs text-zinc-400 max-w-md mx-auto">
          Connect a public GitHub repository URL or upload source files to fetch the contributor guide.
        </p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-semibold transition-colors cursor-pointer"
          >
            Fetch Guide
          </button>
        )}
      </div>
    )
  }

  const techList =
    ragSummary?.technologies_used && ragSummary.technologies_used.length > 0
      ? ragSummary.technologies_used
      : (ragSummary?.tech_stack || []).map((t) => ({
          name: t,
          reason: 'Core dependency used across the repository.',
        }))

  const folderList =
    ragSummary?.folder_explanations && ragSummary.folder_explanations.length > 0
      ? ragSummary.folder_explanations
      : (guideData?.guide?.repository_structure || []).map((item) => ({
          path: item.file_path,
          responsibility: item.role_description,
        }))

  const workflowSteps =
    ragSummary?.how_parts_work_together && ragSummary.how_parts_work_together.length > 0
      ? ragSummary.how_parts_work_together
      : (ragSummary?.how_data_flows || []).map((step, i) => ({
          step: i + 1,
          title: `Stage ${i + 1}`,
          explanation: step,
        }))

  const runSteps = ragSummary?.how_to_run_locally || []
  const checklist = guideData?.guide?.setup_checklist || []

  return (
    <div className="space-y-5">
      {ragSummary && (
        <div className="p-5 rounded-lg border border-emerald-500/30 bg-[#141416] space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-mono text-emerald-400 font-semibold">
            <Sparkles size={14} />
            <span>1. WHAT IS THIS PROJECT?</span>
          </div>
          <h3 className="text-lg font-bold text-white leading-snug">
            {ragSummary.what_is_this_project || ragSummary.headline}
          </h3>
          <p className="text-xs text-zinc-400 font-mono">
            {ragSummary.free_guarantee} · {ragSummary.total_files_indexed} files indexed
          </p>
        </div>
      )}

      {(ragSummary?.problem_it_solves || ragSummary?.who_is_it_for || ragSummary?.target_audience) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-5 rounded-lg border border-white/[0.08] bg-[#141416] space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-emerald-400">
              <Target size={14} />
              <span>2. Problem It Solves</span>
            </div>
            <p className="text-xs sm:text-[13px] text-zinc-300 leading-relaxed">
              {ragSummary?.problem_it_solves ||
                guideData?.guide?.project_description ||
                'Organizes the codebase workflow into maintainable modules.'}
            </p>
          </div>

          <div className="p-5 rounded-lg border border-white/[0.08] bg-[#141416] space-y-2">
            <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-blue-400">
              <Users size={14} />
              <span>3. Who It Is Useful For</span>
            </div>
            <p className="text-xs sm:text-[13px] text-zinc-300 leading-relaxed">
              {ragSummary?.who_is_it_for ||
                ragSummary?.target_audience ||
                'Developers, students, contributors, and engineering teams.'}
            </p>
          </div>
        </div>
      )}

      {techList.length > 0 && (
        <div className="p-5 rounded-lg border border-white/[0.08] bg-[#141416] space-y-3.5">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-purple-400">
            <Wrench size={14} />
            <span>4. Technologies Used &amp; Why</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {techList.map((tech, idx) => (
              <div key={idx} className="p-3.5 rounded-md border border-white/[0.06] bg-[#0c0e14] space-y-1">
                <span className="text-xs font-bold text-white font-mono block">{tech.name}</span>
                <p className="text-[11px] text-zinc-400 leading-relaxed">{tech.reason}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {ragSummary?.main_features && ragSummary.main_features.length > 0 && (
        <div className="p-5 rounded-lg border border-white/[0.08] bg-[#141416] space-y-3">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-amber-400">
            <Sparkles size={14} />
            <span>5. Main Features</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {ragSummary.main_features.map((feat, idx) => (
              <div
                key={idx}
                className="p-3 rounded border border-white/[0.06] bg-[#0c0e14] flex items-start gap-2.5 text-xs text-zinc-300"
              >
                <Check size={14} className="text-emerald-400 shrink-0 mt-0.5" />
                <span>{feat}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {folderList.length > 0 && (
        <div className="p-5 rounded-lg border border-white/[0.08] bg-[#141416] space-y-3">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-emerald-400">
            <FolderTree size={14} />
            <span>6. Folder Structure &amp; File Responsibilities</span>
          </div>
          <div className="space-y-2.5">
            {folderList.map((item, idx) => (
              <div key={idx} className="p-3.5 rounded-md border border-white/[0.06] bg-[#0c0e14] space-y-1">
                <div className="text-xs font-mono font-bold text-emerald-400">{item.path}</div>
                <p className="text-xs text-zinc-300 leading-relaxed">{item.responsibility}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {workflowSteps.length > 0 && (
        <div className="p-5 rounded-lg border border-white/[0.08] bg-[#141416] space-y-3">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-blue-400">
            <Route size={14} />
            <span>7. How Parts Work Together</span>
          </div>
          <div className="space-y-2.5">
            {workflowSteps.map((part, idx) => (
              <div
                key={idx}
                className="p-3.5 rounded-md border border-white/[0.06] bg-[#0c0e14] flex items-start gap-3 text-xs text-zinc-200"
              >
                <div className="w-6 h-6 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-mono font-bold text-xs shrink-0 mt-0.5">
                  {part.step || idx + 1}
                </div>
                <div>
                  {part.title && <span className="font-semibold text-white block mb-0.5">{part.title}</span>}
                  <p className="text-zinc-300 leading-relaxed">{part.explanation}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {(runSteps.length > 0 || checklist.length > 0 || guideData?.guide?.getting_started_content) && (
        <div className="p-5 rounded-lg border border-white/[0.08] bg-[#141416] space-y-3">
          <div className="flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-wider text-emerald-400">
            <PlayCircle size={14} />
            <span>8. How To Run &amp; Contribute Locally</span>
          </div>
          {runSteps.length > 0 && (
            <div className="space-y-2.5">
              {runSteps.map((item, idx) => (
                <div key={idx} className="p-3.5 rounded-md border border-white/[0.06] bg-[#0c0e14] space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-mono text-zinc-400">Step {item.step || idx + 1}:</span>
                    <code className="text-xs font-mono text-emerald-300 bg-black/40 px-2 py-0.5 rounded border border-white/10">
                      {item.command}
                    </code>
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">{item.explanation}</p>
                </div>
              ))}
            </div>
          )}
          {checklist.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              {checklist.map((item) => (
                <div key={item.id} className="p-3 rounded-md border border-white/[0.06] bg-[#0c0e14] space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-white">{item.label}</span>
                    <span className="text-[10px] font-mono text-emerald-400">{item.status}</span>
                  </div>
                  <p className="text-[11px] text-zinc-400">{item.instructions}</p>
                </div>
              ))}
            </div>
          )}
          {guideData?.guide?.getting_started_content && (
            <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-wrap pt-1">
              {guideData.guide.getting_started_content}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
