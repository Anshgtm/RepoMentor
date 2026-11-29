import { useState } from 'react'
import { Check, Copy, FolderTree, Lightbulb, Route, Sparkles, Terminal } from 'lucide-react'

interface MarkdownMessageProps {
  content: string
  isStreaming?: boolean
}

type Block =
  | { type: 'code'; lang: string; code: string; closed: boolean }
  | { type: 'heading'; level: number; text: string }
  | { type: 'ordered'; items: { num: string; text: string }[] }
  | { type: 'unordered'; items: string[] }
  | { type: 'quote'; text: string }
  | { type: 'paragraph'; text: string }

/**
 * Renders AI-generated answers with RepoMentor's dark, emerald-accented styling.
 * Supports progressive streaming (including partial code blocks), inline code pills,
 * numbered/bulleted lists, code blocks with copy button, and structured teacher sections.
 */
export function MarkdownMessage({ content, isStreaming = false }: MarkdownMessageProps) {
  const hasTeacherSections =
    content.includes('### What it means') ||
    content.includes('### How it works') ||
    content.includes('### Files involved')

  if (hasTeacherSections) {
    const sections = content.split(/(?=###\s+)/).filter((s) => s.trim().length > 0)
    return (
      <div className="space-y-3">
        {sections.map((sec, i) => {
          const trimmed = sec.trim()
          if (!trimmed.startsWith('###')) {
            return (
              <MarkdownBlockList
                key={i}
                text={trimmed}
                isStreaming={isStreaming && i === sections.length - 1}
              />
            )
          }

          const lines = trimmed.split('\n')
          const title = lines[0].replace(/^###\s+/, '').trim()
          const body = lines.slice(1).join('\n').trim()
          const lower = title.toLowerCase()

          const isWhat = lower.includes('what it means')
          const isHow = lower.includes('how it works')
          const isFiles = lower.includes('files involved')
          const isExample = lower.includes('example') || lower.includes('analogy')
          const isShort = lower.includes('in short')

          const isLastSection = isStreaming && i === sections.length - 1

          return (
            <div
              key={i}
              className={`rm-step-enter p-4 rounded-[8px] border space-y-2 ${
                isWhat
                  ? 'border-emerald-500/25 bg-emerald-500/[0.04]'
                  : isExample
                  ? 'border-amber-500/20 bg-amber-500/[0.03]'
                  : isShort
                  ? 'border-blue-500/20 bg-blue-500/[0.03]'
                  : 'border-white/[0.07] bg-[#0c0e14]'
              }`}
            >
              <div className="flex items-center gap-2 text-[11px] font-mono font-semibold uppercase tracking-wider">
                {isWhat && <Lightbulb size={13} className="text-emerald-400" />}
                {isHow && <Route size={13} className="text-purple-400" />}
                {isFiles && <FolderTree size={13} className="text-blue-400" />}
                {isExample && <Sparkles size={13} className="text-amber-400" />}
                {isShort && <Check size={13} className="text-emerald-400" />}
                <span
                  className={
                    isWhat
                      ? 'text-emerald-300'
                      : isExample
                      ? 'text-amber-300'
                      : isShort
                      ? 'text-blue-300'
                      : 'text-zinc-200'
                  }
                >
                  {title}
                </span>
              </div>
              {body ? (
                <MarkdownBlockList text={body} isStreaming={isLastSection} />
              ) : (
                isLastSection && <span className="rm-stream-cursor" />
              )}
            </div>
          )
        })}
      </div>
    )
  }

  return <MarkdownBlockList text={content} isStreaming={isStreaming} />
}

function MarkdownBlockList({ text, isStreaming }: { text: string; isStreaming: boolean }) {
  const blocks = parseMarkdownBlocks(text)

  if (blocks.length === 0) {
    return isStreaming ? <span className="rm-stream-cursor" /> : null
  }

  return (
    <div className="space-y-3.5 text-[14.5px] sm:text-[15px] leading-[1.75] text-zinc-100 font-sans">
      {blocks.map((block, idx) => {
        const showCursor = isStreaming && idx === blocks.length - 1

        if (block.type === 'code') {
          return (
            <CodeBlockCard
              key={idx}
              lang={block.lang}
              code={block.code}
              isStreaming={showCursor && !block.closed}
            />
          )
        }

        if (block.type === 'heading') {
          return (
            <h4
              key={idx}
              className="text-xs font-mono font-semibold uppercase tracking-wider text-emerald-300/90 pt-1"
            >
              <InlineTokens text={block.text} />
              {showCursor && <span className="rm-stream-cursor" />}
            </h4>
          )
        }

        if (block.type === 'ordered') {
          return (
            <ol key={idx} className="space-y-2 pl-0.5">
              {block.items.map((item, itemIdx) => {
                const isLastItem = showCursor && itemIdx === block.items.length - 1
                return (
                  <li key={itemIdx} className="flex items-start gap-2.5">
                    <span className="mt-[2px] min-w-[20px] h-5 px-1 rounded-[4px] bg-white/[0.05] border border-white/[0.08] text-[11px] font-mono text-emerald-400 flex items-center justify-center shrink-0">
                      {item.num}
                    </span>
                    <div className="flex-1 min-w-0 text-zinc-100">
                      <InlineTokens text={item.text} />
                      {isLastItem && <span className="rm-stream-cursor" />}
                    </div>
                  </li>
                )
              })}
            </ol>
          )
        }

        if (block.type === 'unordered') {
          return (
            <ul key={idx} className="space-y-1.5 pl-1">
              {block.items.map((item, itemIdx) => {
                const isLastItem = showCursor && itemIdx === block.items.length - 1
                return (
                  <li key={itemIdx} className="flex items-start gap-2.5">
                    <span className="mt-[9px] w-1.5 h-1.5 rounded-full bg-emerald-400/80 shrink-0" />
                    <div className="flex-1 min-w-0 text-zinc-100">
                      <InlineTokens text={item} />
                      {isLastItem && <span className="rm-stream-cursor" />}
                    </div>
                  </li>
                )
              })}
            </ul>
          )
        }

        if (block.type === 'quote') {
          return (
            <blockquote
              key={idx}
              className="border-l-2 border-emerald-500/50 bg-emerald-500/[0.04] pl-3.5 py-2 pr-3 rounded-r-[6px] text-zinc-300 text-[13px]"
            >
              <InlineTokens text={block.text} />
              {showCursor && <span className="rm-stream-cursor" />}
            </blockquote>
          )
        }

        return (
          <p key={idx} className="text-zinc-100 whitespace-pre-wrap">
            <InlineTokens text={block.text} />
            {showCursor && <span className="rm-stream-cursor" />}
          </p>
        )
      })}
    </div>
  )
}

function CodeBlockCard({
  lang,
  code,
  isStreaming,
}: {
  lang: string
  code: string
  isStreaming: boolean
}) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    navigator.clipboard.writeText(code)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="rounded-[8px] border border-white/[0.09] bg-[#090a0d] overflow-hidden shadow-[inset_0_1px_0_0_rgba(255,255,255,0.04)]">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-white/[0.06] bg-[#0e1015]">
        <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-400">
          <Terminal size={12} className="text-emerald-400/80" />
          <span>{lang || 'code'}</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-[4px] text-[11px] font-mono text-zinc-400 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check size={12} className="text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy size={12} />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[12px] leading-[1.65] font-mono text-zinc-200">
        <code>
          <HighlightedCode code={code} />
          {isStreaming && <span className="rm-stream-cursor" />}
        </code>
      </pre>
    </div>
  )
}

/**
 * Lightweight, zero-dependency token highlighting for dark terminal readability.
 */
function HighlightedCode({ code }: { code: string }) {
  const lines = code.split('\n')
  return (
    <>
      {lines.map((line, lineIdx) => (
        <span key={lineIdx} className="block">
          {highlightLine(line)}
        </span>
      ))}
    </>
  )
}

function highlightLine(line: string) {
  const trimmed = line.trimStart()
  if (trimmed.startsWith('//') || trimmed.startsWith('#') || trimmed.startsWith('--')) {
    return <span className="text-zinc-500">{line}</span>
  }

  const tokenRegex =
    /('[^']*'|"[^"]*"|`[^`]*`|\b(?:import|from|export|default|const|let|var|function|async|await|return|if|else|for|while|class|interface|type|try|catch|def|SELECT|FROM|WHERE|AND|OR|UPDATE|SET|ALTER|TABLE|ADD|COLUMN|CHECK|NOT|NULL|VALID|CREATE|INSERT|INTO|VALUES|npm|npx|python|git)\b|\b\d+(?:\.\d+)?\b)/g

  const parts: React.ReactNode[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push(line.slice(lastIndex, match.index))
    }
    const token = match[0]
    let className = 'text-zinc-200'
    if (token.startsWith("'") || token.startsWith('"') || token.startsWith('`')) {
      className = 'text-emerald-300'
    } else if (/^\d/.test(token)) {
      className = 'text-amber-300'
    } else {
      className = 'text-sky-300'
    }
    parts.push(
      <span key={match.index} className={className}>
        {token}
      </span>
    )
    lastIndex = match.index + token.length
  }

  if (lastIndex < line.length) {
    parts.push(line.slice(lastIndex))
  }
  return parts.length > 0 ? parts : ' '
}

/**
 * Renders inline `code`, **bold**, and *italic* segments cleanly.
 */
export function InlineTokens({ text }: { text: string }) {
  const regex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g
  const nodes: React.ReactNode[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index))
    }
    const token = match[0]
    if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={match.index}
          className="px-1.5 py-0.5 mx-0.5 rounded-[4px] bg-[#0b0c10] border border-white/[0.1] font-mono text-[12px] text-emerald-300"
        >
          {token.slice(1, -1)}
        </code>
      )
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={match.index} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      )
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={match.index} className="italic text-zinc-300">
          {token.slice(1, -1)}
        </em>
      )
    }
    lastIndex = match.index + token.length
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex))
  }

  return <>{nodes}</>
}

function parseMarkdownBlocks(raw: string): Block[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n')
  const blocks: Block[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      i++
      continue
    }

    // Fenced code block (supports unclosed blocks while streaming)
    const fenceMatch = trimmed.match(/^```(\w*)/)
    if (fenceMatch) {
      const lang = fenceMatch[1] || ''
      const codeLines: string[] = []
      i++
      let closed = false
      while (i < lines.length) {
        if (lines[i].trim().startsWith('```')) {
          closed = true
          i++
          break
        }
        codeLines.push(lines[i])
        i++
      }
      blocks.push({ type: 'code', lang, code: codeLines.join('\n'), closed })
      continue
    }

    // Headings
    const headingMatch = trimmed.match(/^(#{2,4})\s+(.+)$/)
    if (headingMatch) {
      blocks.push({
        type: 'heading',
        level: headingMatch[1].length,
        text: headingMatch[2],
      })
      i++
      continue
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''))
        i++
      }
      blocks.push({ type: 'quote', text: quoteLines.join('\n') })
      continue
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: { num: string; text: string }[] = []
      while (i < lines.length) {
        const m = lines[i].trim().match(/^(\d+)\.\s+(.+)$/)
        if (!m) break
        items.push({ num: m[1], text: m[2] })
        i++
      }
      blocks.push({ type: 'ordered', items })
      continue
    }

    // Unordered list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = []
      while (i < lines.length) {
        const m = lines[i].trim().match(/^[-*•]\s+(.+)$/)
        if (!m) break
        items.push(m[1])
        i++
      }
      blocks.push({ type: 'unordered', items })
      continue
    }

    // Paragraph (coalesce contiguous plain lines)
    const paraLines: string[] = []
    while (i < lines.length) {
      const cur = lines[i].trim()
      if (
        !cur ||
        cur.startsWith('```') ||
        /^#{2,4}\s+/.test(cur) ||
        cur.startsWith('>') ||
        /^\d+\.\s+/.test(cur) ||
        /^[-*•]\s+/.test(cur)
      ) {
        break
      }
      paraLines.push(lines[i])
      i++
    }
    blocks.push({ type: 'paragraph', text: paraLines.join('\n') })
  }

  return blocks
}
