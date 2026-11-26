import {
  Check,
  CheckCircle2,
  CircleDashed,
  Copy,
  Download,
  Github,
  BookOpen,
  Terminal,
  FileCode,
  Sparkles,
  HelpCircle,
  Route,
  Layers,
  Cpu,
  Users,
  FolderTree,
  ExternalLink,
} from 'lucide-react'
import { useState } from 'react'
import type { Guide } from '../../types/api'

export function GuideView({ data }: { data: Guide }) {
  const [copied, setCopied] = useState(false)

  const sections: { title: string; text: string; icon: React.ReactNode; category: string }[] = [
    {
      title: 'Architectural Overview',
      text: data.guide.overview_content,
      icon: <BookOpen size={16} className="text-emerald-400" />,
      category: 'System Structure',
    },
    {
      title: 'Getting Started & Local Setup',
      text: data.guide.getting_started_content,
      icon: <Terminal size={16} className="text-blue-400" />,
      category: 'Environment Runbook',
    },
    {
      title: 'How to Contribute',
      text: data.guide.how_to_contribute_content,
      icon: <Sparkles size={16} className="text-amber-400" />,
      category: 'Collaboration Guidelines',
    },
    {
      title: 'Architecture & Verification Notes',
      text: data.guide.open_questions_content,
      icon: <HelpCircle size={16} className="text-purple-400" />,
      category: 'Codebase Heuristics',
    },
  ]

  const copyGuide = async () => {
    const content = [
      `# RepoMentor Contributor Guide: ${data.repository.repository_name}\n`,
      ...sections.map((s) => `## ${s.title}\n${s.text}`),
      `## Setup Checklist\n${data.guide.setup_checklist
        .map((item) => `${item.status === 'found' ? '[x]' : '[ ]'} ${item.label}: ${item.instructions}`)
        .join('\n')}`,
    ].join('\n\n')
    await navigator.clipboard?.writeText(content)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const foundCount = data.guide.setup_checklist.filter((item) => item.status === 'found').length

  return (
    <div className="grid gap-6 lg:grid-cols-[1.55fr_1fr] my-6">
      {/* Main Guide Content */}
      <article className="space-y-6">
        {/* Header */}
        <div className="rounded-xl border border-white/10 bg-[#12141c] p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 mb-1.5">
              <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-[3px] flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                <span>Contributor Guide</span>
              </span>
              <span className="text-xs font-mono text-zinc-500">
                Generated {new Date(data.guide.generated_at).toLocaleDateString()}
              </span>
            </div>
            <h2 className="text-2xl font-bold text-white tracking-tight">
              A Practical Guide for {data.repository.repository_name}
            </h2>
            <p className="text-xs text-zinc-400 font-sans">
              Compiled from verified repository source files, dependencies, routes, and environment configuration.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={copyGuide}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[4px] bg-[#1a1d28] hover:bg-[#242938] border border-white/10 hover:border-white/20 text-xs font-mono text-white transition-all shadow-sm cursor-pointer"
            >
              {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
              <span>{copied ? 'Copied Markdown' : 'Copy Guide'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[4px] bg-[#1a1d28] hover:bg-[#242938] border border-white/10 hover:border-white/20 text-xs font-mono text-white transition-all shadow-sm cursor-pointer"
            >
              <Download size={14} />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>

        {/* Project Purpose */}
        {data.guide.project_description && (
          <div className="rounded-xl border border-emerald-500/20 bg-gradient-to-r from-emerald-950/20 via-[#12141c] to-[#12141c] p-5 shadow-sm space-y-2">
            <div className="flex items-center gap-2">
              <Sparkles size={15} className="text-emerald-400" />
              <span className="text-[11px] font-mono text-emerald-400 uppercase tracking-wider font-bold">
                Project Purpose &amp; Domain
              </span>
            </div>
            <p className="text-sm text-zinc-200 leading-relaxed font-sans">
              {data.guide.project_description}
            </p>
          </div>
        )}

        {/* Setup Checklist */}
        <div className="rounded-xl border border-white/10 bg-[#12141c] p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
            <div>
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Terminal size={17} className="text-blue-400" />
                <span>Onboarding Checklist</span>
              </h3>
              <p className="text-xs text-zinc-400 mt-0.5 font-sans">
                Sequential instructions from initial git clone to a verified running local state
              </p>
            </div>
            <span className="font-mono text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-[4px]">
              {foundCount} / {data.guide.setup_checklist.length} verified signals
            </span>
          </div>

          <div className="space-y-3">
            {data.guide.setup_checklist.map((item, index) => (
              <div
                key={item.id}
                className={`p-4 rounded-lg border transition-all flex items-start gap-3.5 ${
                  item.status === 'found'
                    ? 'border-emerald-500/20 bg-emerald-500/[0.04]'
                    : 'border-white/[0.06] bg-white/[0.01]'
                }`}
              >
                <div className="mt-0.5 flex-shrink-0">
                  {item.status === 'found' ? (
                    <div className="w-6 h-6 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                      <Check size={13} strokeWidth={2.5} />
                    </div>
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-zinc-800/80 border border-zinc-700 flex items-center justify-center text-zinc-500">
                      <CircleDashed size={13} />
                    </div>
                  )}
                </div>

                <div className="flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white flex items-center gap-2">
                      <span className="font-mono text-zinc-500 text-[11px]">{index + 1}.</span>
                      <span>{item.label}</span>
                    </span>
                    <span
                      className={`text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded-[3px] font-semibold ${
                        item.status === 'found'
                          ? 'text-emerald-300 bg-emerald-500/15 border border-emerald-500/30'
                          : 'text-zinc-400 bg-zinc-800 border border-zinc-700'
                      }`}
                    >
                      {item.status === 'found' ? 'Detected in source' : 'Manual verification'}
                    </span>
                  </div>

                  <p className="text-xs text-zinc-300 font-sans leading-relaxed">
                    {item.instructions}
                  </p>

                  {item.evidence.length > 0 && (
                    <div className="pt-1.5 flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-mono text-zinc-500">Evidence files:</span>
                      {item.evidence.map((ev, idx) => (
                        <span
                          key={idx}
                          className="px-2 py-0.5 rounded-[3px] bg-white/[0.04] border border-white/[0.08] text-[10px] font-mono text-emerald-300"
                        >
                          {ev}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Content Sections */}
        {sections.map((section) => (
          <div
            key={section.title}
            className="rounded-xl border border-white/10 bg-[#12141c] p-6 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <div className="flex items-center gap-2.5">
                {section.icon}
                <h3 className="text-sm font-bold text-white tracking-tight">{section.title}</h3>
              </div>
              <span className="text-[10px] font-mono text-zinc-400 bg-white/[0.04] border border-white/[0.08] px-2 py-0.5 rounded-[3px]">
                {section.category}
              </span>
            </div>

            <SectionContentFormatter content={section.text} />
          </div>
        ))}
      </article>

      {/* Right Column: Repository Structure */}
      <aside className="space-y-4 h-fit">
        <div className="rounded-xl border border-white/10 bg-[#12141c] p-5 shadow-sm space-y-3 sticky top-6">
          <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.08]">
            <div className="flex items-center gap-2">
              <FolderTree size={16} className="text-emerald-400" />
              <h3 className="text-sm font-bold text-white">Repository Key Paths</h3>
            </div>
            <span className="text-xs font-mono text-zinc-400 bg-white/[0.04] px-2 py-0.5 rounded border border-white/[0.06]">
              {data.guide.repository_structure.length} paths
            </span>
          </div>

          <p className="text-xs text-zinc-400 font-sans leading-relaxed">
            Essential entry points and modules identified for understanding the repository layout:
          </p>

          <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
            {data.guide.repository_structure.map((item) => (
              <div
                key={item.file_path}
                className="p-3 rounded-lg bg-[#0d0e14] border border-white/[0.06] hover:border-white/15 transition-all space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <code className="text-xs font-mono text-emerald-300 font-semibold truncate">
                    {item.file_path}
                  </code>
                  <span className="text-[9px] font-mono text-zinc-500 uppercase shrink-0">
                    {item.file_path.split('.').pop() || 'file'}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-400 font-sans leading-relaxed">
                  {item.role_description}
                </p>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs font-mono text-zinc-500">
            <span className="flex items-center gap-1.5">
              <Github size={13} />
              <span>Verified snapshot</span>
            </span>
            <span>{new Date(data.source_snapshot.accepted_at).toLocaleDateString()}</span>
          </div>
        </div>
      </aside>
    </div>
  )
}

function SectionContentFormatter({ content }: { content: string }) {
  if (!content || !content.trim()) {
    return <p className="text-xs text-zinc-500 italic">No instructions available for this section.</p>
  }

  // Parse lines to detect operations, tech stacks, or markdown lists
  const lines = content.split('\n').map((l) => l.trim()).filter(Boolean)

  const isOperationList = lines.some((l) => /^(Provides a|Handles)\s+(GET|POST|PUT|DELETE|PATCH)\s+/i.test(l))
  const isNumberedList = lines.every((l) => /^\d+\.\s*/.test(l))

  if (isOperationList) {
    return (
      <div className="space-y-2">
        {lines.map((line, idx) => {
          const match = line.match(/(GET|POST|PUT|DELETE|PATCH)\s+([^\s]+)/i)
          if (match) {
            const method = match[1].toUpperCase()
            const endpoint = match[2]
            const desc = line.replace(/^(Provides a|Handles)\s+(GET|POST|PUT|DELETE|PATCH)\s+[^\s]+\s*(operation\.?|:)?/i, '').trim()

            const methodBg =
              method === 'GET'
                ? 'bg-blue-500/10 text-blue-300 border-blue-500/20'
                : method === 'POST'
                ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20'
                : method === 'PUT'
                ? 'bg-amber-500/10 text-amber-300 border-amber-500/20'
                : 'bg-rose-500/10 text-rose-300 border-rose-500/20'

            return (
              <div
                key={idx}
                className="p-3 rounded-lg bg-[#0d0e14] border border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-[3px] text-xs font-mono font-bold border ${methodBg}`}>
                    {method}
                  </span>
                  <code className="text-xs font-mono text-zinc-200">{endpoint}</code>
                </div>
                {desc && <span className="text-[11px] text-zinc-400 font-sans">{desc}</span>}
              </div>
            )
          }

          return (
            <p key={idx} className="text-xs text-zinc-300 font-sans leading-relaxed">
              {line}
            </p>
          )
        })}
      </div>
    )
  }

  if (isNumberedList) {
    return (
      <div className="space-y-2.5">
        {lines.map((line, idx) => (
          <div key={idx} className="flex items-start gap-3 p-3 rounded-lg bg-[#0d0e14] border border-white/[0.04]">
            <span className="w-5 h-5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
              {idx + 1}
            </span>
            <span className="text-xs text-zinc-300 font-sans leading-relaxed">
              {line.replace(/^\d+\.\s*/, '')}
            </span>
          </div>
        ))}
      </div>
    )
  }

  // Generic content: divide into paragraphs and bullet lists
  const paragraphs = content.split('\n\n').filter(Boolean)

  return (
    <div className="space-y-3">
      {paragraphs.map((p, idx) => {
        const pLines = p.split('\n').map((l) => l.trim()).filter(Boolean)
        const isBullets = pLines.every((l) => /^[-*•]\s+/.test(l))

        if (isBullets) {
          return (
            <ul key={idx} className="space-y-1.5 pl-1">
              {pLines.map((b, bIdx) => (
                <li key={bIdx} className="flex items-start gap-2 text-xs text-zinc-300 font-sans">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
                  <span>{b.replace(/^[-*•]\s+/, '')}</span>
                </li>
              ))}
            </ul>
          )
        }

        return (
          <p key={idx} className="text-xs text-zinc-300 font-sans leading-relaxed">
            {p}
          </p>
        )
      })}
    </div>
  )
}
