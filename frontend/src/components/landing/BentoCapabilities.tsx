import { Code2, GitBranch, MessageSquare, ShieldCheck } from 'lucide-react'

const CAPABILITIES = [
  {
    badge: '01 · Static AST',
    title: 'Zero-Execution Code Intelligence',
    description:
      'Parses directory trees, manifests, routes, and data models statically so you never run untrusted code.',
    icon: ShieldCheck,
    accent: 'text-blue-400 bg-blue-500/10 border-blue-500/25',
    span: 'md:col-span-7',
  },
  {
    badge: '02 · Hybrid RAG',
    title: 'LangChain FAISS + BM25',
    description:
      'Combines semantic vector similarity, MMR diversity, and exact symbol matching for grounded code answers.',
    icon: MessageSquare,
    accent: 'text-sky-400 bg-sky-500/10 border-sky-500/25',
    span: 'md:col-span-5',
  },
  {
    badge: '03 · Architecture',
    title: 'Interactive Flow Mapping',
    description:
      'Visualizes entry points, API handlers, and database models in a clean node graph you can trace end-to-end.',
    icon: GitBranch,
    accent: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
    span: 'md:col-span-5',
  },
  {
    badge: '04 · Live Explorer',
    title: 'Side-by-Side File Inspection',
    description:
      'Browse any GitHub repository tree in-browser with syntax highlighting, reading order guides, and saved workspaces.',
    icon: Code2,
    accent: 'text-violet-400 bg-violet-500/10 border-violet-500/25',
    span: 'md:col-span-7',
  },
]

export function BentoCapabilities() {
  return (
    <section className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 px-1">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-[0.08em] text-blue-400 font-medium">
            / Capabilities
          </span>
          <h3 className="font-heading text-xl sm:text-2xl font-semibold tracking-tight text-white mt-0.5">
            Everything needed to onboard onto any codebase
          </h3>
        </div>
        <span className="text-xs font-mono text-zinc-500">
          Built for clarity across Light &amp; Dark themes
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        {CAPABILITIES.map((item) => {
          const Icon = item.icon
          return (
            <div
              key={item.title}
              className={`${item.span} rounded-[8px] border border-white/[0.08] bg-[#141416] p-5 sm:p-6 flex flex-col justify-between gap-4 hover:border-white/[0.18] transition-all`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono uppercase tracking-wider text-zinc-400">{item.badge}</span>
                <span className={`w-8 h-8 rounded-[6px] border flex items-center justify-center ${item.accent}`}>
                  <Icon size={15} />
                </span>
              </div>

              <div className="space-y-1.5">
                <h4 className="font-heading text-base font-semibold text-white">
                  {item.title}
                </h4>
                <p className="text-xs sm:text-[13px] text-zinc-400 leading-relaxed font-sans">
                  {item.description}
                </p>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
