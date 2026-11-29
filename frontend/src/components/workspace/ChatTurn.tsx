import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  FileCode2,
  FolderSearch,
  Globe,
  RotateCcw,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react'
import type { RagAnswer } from '../../types/api'
import { InlineTokens, MarkdownMessage } from './MarkdownMessage'
import { reducedMotion } from '../motion/motion'

export interface ChatMessageItem {
  id: string
  query: string
  data: RagAnswer
  thoughtSeconds: number
  shouldStream: boolean
  timestamp: number
}

const THINKING_STEPS = [
  'Scanning indexed repository files',
  'Matching relevant code symbols & routes',
  'Drafting plain-English explanation',
]

export function ThinkingBubble({
  query,
  repoName,
  fileCount,
}: {
  query: string
  repoName: string
  fileCount: number
}) {
  const [elapsedMs, setElapsedMs] = useState(0)
  const [stepIdx, setStepIdx] = useState(0)

  useEffect(() => {
    const start = performance.now()
    const timer = window.setInterval(() => {
      const ms = performance.now() - start
      setElapsedMs(ms)
      setStepIdx(Math.min(THINKING_STEPS.length - 1, Math.floor(ms / 1300)))
    }, 100)
    return () => window.clearInterval(timer)
  }, [])

  const seconds = (elapsedMs / 1000).toFixed(1)

  return (
    <div className="space-y-5">
      <UserBubble query={query} />

      <div className="rm-msg-enter space-y-2.5">
        <div className="flex items-center gap-2.5 text-xs font-mono">
          <MentorGlyph active />
          <span className="rm-shimmer-text font-medium">
            Thinking for {seconds}s
          </span>
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-white/[0.07] bg-[#121318] text-[11px] font-mono text-zinc-400 rm-step-enter">
          <FolderSearch size={12} className="text-emerald-400 shrink-0" />
          <span className="text-zinc-300">{THINKING_STEPS[stepIdx]}</span>
          {fileCount > 0 && (
            <span className="text-zinc-500">· {repoName} ({fileCount} files)</span>
          )}
        </div>

        <div className="space-y-2 max-w-lg pt-1">
          <div className="h-3 rounded bg-white/[0.05] rm-skeleton-bar w-5/6" />
          <div className="h-3 rounded bg-white/[0.05] rm-skeleton-bar w-2/3" />
        </div>
      </div>
    </div>
  )
}

export function UserBubble({ query }: { query: string }) {
  return (
    <div className="rm-msg-enter flex justify-end">
      <div className="max-w-[85%] sm:max-w-[75%] rounded-2xl rounded-br-sm border border-white/[0.08] bg-[#1b1d24] px-4 py-2.5 text-[14.5px] leading-relaxed text-zinc-100">
        <InlineTokens text={query} />
      </div>
    </div>
  )
}

export function ChatTurn({
  item,
  repoName,
  fileCount,
  loadedUrlsCount,
  onRegenerate,
  onStreamUpdate,
  onStreamComplete,
}: {
  item: ChatMessageItem
  repoName: string
  fileCount: number
  loadedUrlsCount: number
  onRegenerate: (query: string) => void
  onStreamUpdate?: () => void
  onStreamComplete?: (id: string) => void
}) {
  const fullText = item.data.answer || ''
  const [visibleChars, setVisibleChars] = useState<number>(() =>
    !item.shouldStream || reducedMotion() ? fullText.length : 0
  )
  const [thoughtOpen, setThoughtOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [feedback, setFeedback] = useState<'up' | 'down' | null>(null)
  const completedRef = useRef(!item.shouldStream || reducedMotion())

  const isStreaming = visibleChars < fullText.length

  useEffect(() => {
    if (!item.shouldStream || reducedMotion()) {
      setVisibleChars(fullText.length)
      if (!completedRef.current) {
        completedRef.current = true
        onStreamComplete?.(item.id)
      }
      return
    }

    completedRef.current = false
    setVisibleChars(0)

    const totalLen = fullText.length
    const targetTicks = Math.min(115, Math.max(24, Math.ceil(totalLen / 10)))
    const baseStep = Math.max(4, Math.ceil(totalLen / targetTicks))

    let current = 0
    const timer = window.setInterval(() => {
      let next = Math.min(totalLen, current + baseStep)
      while (next < totalLen && fullText[next] !== ' ' && fullText[next] !== '\n' && next - current < baseStep + 10) {
        next++
      }
      current = next
      setVisibleChars(current)
      onStreamUpdate?.()

      if (current >= totalLen) {
        window.clearInterval(timer)
        if (!completedRef.current) {
          completedRef.current = true
          onStreamComplete?.(item.id)
        }
      }
    }, 26)

    return () => window.clearInterval(timer)
  }, [item.id, item.shouldStream, fullText])

  const skipAnimation = () => {
    setVisibleChars(fullText.length)
    if (!completedRef.current) {
      completedRef.current = true
      onStreamComplete?.(item.id)
    }
  }

  const referencedFiles = useMemo(() => {
    const fromSources = (item.data.sources || []).map((s) => s.file_path).filter(Boolean)
    if (fromSources.length > 0) return Array.from(new Set(fromSources)).slice(0, 4)

    const matches = fullText.match(/`([a-zA-Z0-9_./-]+\.[a-zA-Z0-9]{1,8})`/g) || []
    const cleaned = matches.map((m) => m.slice(1, -1))
    return Array.from(new Set(cleaned)).slice(0, 4)
  }, [item.data.sources, fullText])

  const displayedText = fullText.slice(0, visibleChars)
  const thoughtLabel = item.thoughtSeconds < 1 ? '< 1s' : `${item.thoughtSeconds.toFixed(1)}s`
  const modeLabel =
    item.data.model_mode === 'teacher_llm_rag'
      ? 'LLM + Repo Index'
      : 'Local Hybrid FAISS + BM25'

  const handleCopy = () => {
    navigator.clipboard.writeText(fullText)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="space-y-5">
      <UserBubble query={item.query} />

      <div className="rm-msg-enter space-y-2.5">
        {/* Compact Thought & Retrieval Row */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setThoughtOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-400 hover:text-zinc-200 transition-colors cursor-pointer group"
          >
            <MentorGlyph active={isStreaming} />
            <span>{isStreaming ? 'Generating' : `Thought for ${thoughtLabel}`}</span>
            {thoughtOpen ? (
              <ChevronDown size={13} className="text-zinc-500 group-hover:text-zinc-300" />
            ) : (
              <ChevronRight size={13} className="text-zinc-500 group-hover:text-zinc-300" />
            )}
          </button>

          <span className="text-zinc-700 text-xs">·</span>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border border-white/[0.06] bg-[#111217] text-[11px] font-mono text-zinc-400">
            <FolderSearch size={11} className="text-emerald-400" />
            <span>{repoName}</span>
            {fileCount > 0 && <span className="text-zinc-500">({fileCount})</span>}
            {loadedUrlsCount > 0 && (
              <span className="inline-flex items-center gap-1 text-emerald-400/90">
                · <Globe size={10} /> {loadedUrlsCount}
              </span>
            )}
          </div>

          {referencedFiles.map((filePath) => (
            <span
              key={filePath}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-white/[0.06] bg-white/[0.03] text-[10.5px] font-mono text-zinc-300"
            >
              <FileCode2 size={10} className="text-zinc-500" />
              <span className="truncate max-w-[160px]">{filePath}</span>
            </span>
          ))}

          {isStreaming && (
            <button
              type="button"
              onClick={skipAnimation}
              className="ml-auto text-[11px] font-mono text-zinc-500 hover:text-emerald-400 transition-colors cursor-pointer"
            >
              Skip animation
            </button>
          )}
        </div>

        {/* Collapsible Reasoning Trace */}
        {thoughtOpen && (
          <div className="rm-step-enter rounded-lg border border-white/[0.08] bg-[#101116] p-3 text-[11.5px] font-mono text-zinc-400 space-y-1.5 max-w-lg">
            <div className="flex items-center justify-between gap-3">
              <span className="text-zinc-500">Engine</span>
              <span className="text-emerald-300">{modeLabel}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-zinc-500">Scope</span>
              <span className="text-zinc-200 truncate">
                {repoName}{fileCount > 0 ? ` · ${fileCount} indexed files` : ''}
              </span>
            </div>
            {referencedFiles.length > 0 && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-zinc-500">Files</span>
                <span className="text-zinc-300 truncate">{referencedFiles.join(', ')}</span>
              </div>
            )}
          </div>
        )}

        {/* Main Answer Content */}
        <div className="pt-0.5">
          <MarkdownMessage content={displayedText} isStreaming={isStreaming} />
        </div>

        {/* Minimal Action Icons (ChatGPT / Claude style) */}
        {!isStreaming && (
          <div className="rm-step-enter flex items-center gap-1 pt-1 text-zinc-500">
            <button
              type="button"
              onClick={handleCopy}
              title={copied ? 'Copied' : 'Copy response'}
              className="p-1.5 rounded-md hover:bg-white/[0.06] hover:text-zinc-200 transition-colors cursor-pointer"
            >
              {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
            </button>

            <button
              type="button"
              onClick={() => onRegenerate(item.query)}
              title="Regenerate response"
              className="p-1.5 rounded-md hover:bg-white/[0.06] hover:text-zinc-200 transition-colors cursor-pointer"
            >
              <RotateCcw size={14} />
            </button>

            <button
              type="button"
              onClick={() => setFeedback((f) => (f === 'up' ? null : 'up'))}
              title="Helpful"
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                feedback === 'up'
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : 'hover:bg-white/[0.06] hover:text-zinc-200'
              }`}
            >
              <ThumbsUp size={14} />
            </button>

            <button
              type="button"
              onClick={() => setFeedback((f) => (f === 'down' ? null : 'down'))}
              title="Needs improvement"
              className={`p-1.5 rounded-md transition-colors cursor-pointer ${
                feedback === 'down'
                  ? 'bg-rose-500/15 text-rose-400'
                  : 'hover:bg-white/[0.06] hover:text-zinc-200'
              }`}
            >
              <ThumbsDown size={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

function MentorGlyph({ active }: { active: boolean }) {
  return (
    <span className="relative inline-flex items-center justify-center w-5 h-5 rounded-md border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 shrink-0">
      <Sparkles size={11} className={active ? 'rm-pulse-dot' : ''} />
      {active && (
        <span className="absolute inset-0 rounded-md border border-emerald-400/40 rm-node-orbit pointer-events-none" />
      )}
    </span>
  )
}
