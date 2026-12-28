import { useEffect, useState } from 'react'
import {
  ChevronDown,
  ChevronRight,
  Copy,
  ExternalLink,
  File,
  FileCode2,
  Folder,
  FolderOpen,
  LoaderCircle,
  Search,
  X,
  Code2,
  Check,
  GitBranch,
} from 'lucide-react'
import Editor from '@monaco-editor/react'
import { useGithubDirectory, useGithubFile } from '../../hooks/useGithubBrowser'
import type { GithubBrowserEntry } from '../../types/browser'
import { useAppState } from '../../state/AppState'

function iconFor(name: string) {
  const extension = name.split('.').pop()?.toLowerCase()
  if (['ts', 'tsx', 'js', 'jsx'].includes(extension || ''))
    return <FileCode2 size={14} style={{ color: 'var(--gd-ochre)', flexShrink: 0 }} />
  if (['py'].includes(extension || ''))
    return <FileCode2 size={14} style={{ color: 'var(--gd-teal)', flexShrink: 0 }} />
  if (['json', 'yml', 'yaml', 'toml'].includes(extension || ''))
    return <FileCode2 size={14} style={{ color: 'var(--gd-teal)', flexShrink: 0 }} />
  if (['css', 'html'].includes(extension || ''))
    return <FileCode2 size={14} style={{ color: 'var(--gd-coral)', flexShrink: 0 }} />
  if (['md'].includes(extension || ''))
    return <File size={14} style={{ color: 'var(--gd-muted)', flexShrink: 0 }} />
  return <File size={14} style={{ color: 'var(--gd-muted)', flexShrink: 0 }} />
}

function languageFor(name: string) {
  const extension = name.split('.').pop()?.toLowerCase()
  const languages: Record<string, string> = {
    js: 'javascript',
    jsx: 'javascript',
    ts: 'typescript',
    tsx: 'typescript',
    py: 'python',
    java: 'java',
    cpp: 'cpp',
    cc: 'cpp',
    cxx: 'cpp',
    h: 'cpp',
    html: 'html',
    htm: 'html',
    css: 'css',
    scss: 'scss',
    json: 'json',
    md: 'markdown',
    mdx: 'markdown',
    sql: 'sql',
    go: 'go',
    rs: 'rust',
    yml: 'yaml',
    yaml: 'yaml',
    xml: 'xml',
    sh: 'shell',
  }
  return languages[extension || ''] || 'plaintext'
}

function formatBytes(size = 0) {
  return size < 1024
    ? `${size} B`
    : size < 1024 * 1024
    ? `${(size / 1024).toFixed(1)} KB`
    : `${(size / (1024 * 1024)).toFixed(1)} MB`
}

export function GithubExplorer({ workspaceId }: { workspaceId: string }) {
  const { state } = useAppState()
  const [expanded, setExpanded] = useState<string[]>(() =>
    JSON.parse(sessionStorage.getItem(`repomentor-expanded-${workspaceId}`) || '[]')
  )
  const [selectedPath, setSelectedPath] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [copied, setCopied] = useState(false)

  const root = useGithubDirectory(workspaceId, '', true)
  const selectedFile = useGithubFile(workspaceId, selectedPath)

  useEffect(() => {
    sessionStorage.setItem(`repomentor-expanded-${workspaceId}`, JSON.stringify(expanded))
  }, [expanded, workspaceId])

  const toggle = (path: string) =>
    setExpanded((items) =>
      items.includes(path) ? items.filter((item) => item !== path) : [...items, path]
    )

  const file = selectedFile.data
  const rootError = apiErrorMessage(root.error, 'Could not load repository files.')

  const handleCopyCode = async () => {
    if (file?.content) {
      await navigator.clipboard?.writeText(file.content)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  return (
    <div className="gd-explorer-shell">
      <div className="gd-explorer-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="gd-explorer-icon">
            <Code2 size={15} />
          </div>
          <div>
            <h2 style={{ fontSize: 13.5, fontWeight: 820, color: 'var(--gd-ink)' }}>
              Repository Code Browser
            </h2>
            <p style={{ fontSize: 11, color: 'var(--gd-muted)', marginTop: 1 }}>
              Explore file structure, read source, and inspect dependencies
            </p>
          </div>
        </div>

        <span className="gd-repo-pill">
          <GitBranch size={12} style={{ color: 'var(--gd-teal)' }} />
          <span>{root.data?.branch || 'main'} branch</span>
        </span>
      </div>

      <div className="gd-explorer-body">
        <aside className="gd-explorer-tree-col">
          <div className="gd-explorer-search-wrap">
            <div className="gd-explorer-search-box">
              <Search />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter files in repository..."
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  style={{ border: 0, background: 'transparent', padding: 0, color: 'var(--gd-muted)' }}
                  aria-label="Clear file filter"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>

          <div className="gd-explorer-tree-scroll">
            {root.isLoading ? (
              <div style={{ padding: '40px 12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, color: 'var(--gd-muted)', fontSize: 12 }}>
                <LoaderCircle size={16} className="animate-spin" style={{ color: 'var(--gd-teal)' }} />
                <span>Loading repository tree...</span>
              </div>
            ) : root.isError ? (
              <div style={{ padding: 16, fontSize: 12, color: 'var(--gd-coral)', textAlign: 'center' }}>
                {rootError}
              </div>
            ) : (
              <Tree
                entries={root.data?.entries || []}
                depth={0}
                expanded={expanded}
                selectedPath={selectedPath}
                search={search}
                workspaceId={workspaceId}
                onToggle={toggle}
                onSelect={setSelectedPath}
              />
            )}
          </div>
        </aside>

        <div className="gd-explorer-viewer">
          {selectedPath && file ? (
            <>
              <div className="gd-explorer-toolbar">
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {selectedPath.split('/').map((part, index, parts) => (
                    <span key={`${part}-${index}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      <span
                        style={{
                          fontWeight: index === parts.length - 1 ? 800 : 560,
                          color: index === parts.length - 1 ? 'var(--gd-ink)' : 'var(--gd-muted)',
                        }}
                      >
                        {part}
                      </span>
                      {index < parts.length - 1 && <span style={{ color: 'var(--gd-muted)', opacity: 0.6 }}>/</span>}
                    </span>
                  ))}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                  <span className="gd-code-chip" style={{ textTransform: 'uppercase', fontSize: 10, fontWeight: 780, color: 'var(--gd-teal)' }}>
                    {languageFor(selectedPath)}
                  </span>
                  <span style={{ fontSize: 10.5, color: 'var(--gd-muted)' }}>
                    {formatBytes(file.size)}
                  </span>

                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="gd-explorer-tool-btn"
                    title="Copy code"
                  >
                    {copied ? <Check size={13} style={{ color: 'var(--gd-teal)' }} /> : <Copy size={13} />}
                  </button>

                  {file.html_url && (
                    <a
                      href={file.html_url}
                      target="_blank"
                      rel="noreferrer"
                      className="gd-explorer-tool-btn"
                      title="Open on GitHub"
                    >
                      <ExternalLink size={13} />
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => setSelectedPath(null)}
                    className="gd-explorer-tool-btn"
                    title="Close preview"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>

              <div style={{ flex: 1, minHeight: 460 }}>
                {file.status === 'ready' ? (
                  <Editor
                    height="460px"
                    language={languageFor(selectedPath)}
                    theme={state.theme === 'dark' ? 'vs-dark' : 'light'}
                    value={file.content}
                    options={{
                      readOnly: true,
                      lineNumbers: 'on',
                      minimap: { enabled: false },
                      wordWrap: 'on',
                      fontSize: 12,
                      fontFamily: 'Inter, sans-serif',
                      padding: { top: 14, bottom: 14 },
                      renderLineHighlight: 'all',
                    }}
                  />
                ) : (
                  <div style={{ padding: '72px 24px', textAlign: 'center', fontSize: 12, color: 'var(--gd-muted)' }}>
                    {file.message || 'This file cannot be previewed.'}
                  </div>
                )}
              </div>
            </>
          ) : selectedPath && selectedFile.isLoading ? (
            <div className="gd-explorer-empty">
              <LoaderCircle size={18} className="animate-spin" style={{ color: 'var(--gd-teal)' }} />
              <span style={{ fontSize: 12 }}>Fetching file content from GitHub...</span>
            </div>
          ) : (
            <div className="gd-explorer-empty">
              <div className="gd-explorer-icon" style={{ inlineSize: 44, blockSize: 44, borderRadius: 14 }}>
                <Code2 size={22} />
              </div>
              <h3 style={{ fontSize: 14, fontWeight: 800, color: 'var(--gd-ink)' }}>Select a file to inspect</h3>
              <p style={{ fontSize: 12, maxWidth: 340, lineHeight: 1.55 }}>
                Choose any file from the repository tree on the left to inspect its syntax-highlighted source code, routes, or imports.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const EXCLUDED_NAMES = ['__pycache__', '.git', 'node_modules', '.next', 'dist', 'build', '.turbo', '.cache', 'coverage', 'vendor']
const EXCLUDED_EXTENSIONS = ['pyc', 'pyo', 'pyd', 'exe', 'dll', 'so', 'dylib', 'class', 'jar', 'bin', 'pt', 'pth', 'onnx', 'safetensors', 'h5', 'pkl', 'map', 'min.js', 'min.css']

function isIgnoredEntry(entry: GithubBrowserEntry): boolean {
  const name = entry.name.toLowerCase()
  if (EXCLUDED_NAMES.includes(name)) return true
  const ext = name.split('.').pop()?.toLowerCase()
  if (entry.type === 'file' && ext && EXCLUDED_EXTENSIONS.includes(ext)) return true
  return false
}

function Tree({
  entries,
  depth,
  expanded,
  selectedPath,
  search,
  workspaceId,
  onToggle,
  onSelect,
}: {
  entries: GithubBrowserEntry[]
  depth: number
  expanded: string[]
  selectedPath: string | null
  search: string
  workspaceId: string
  onToggle: (path: string) => void
  onSelect: (path: string) => void
}) {
  const visible = entries
    .filter((entry) => !isIgnoredEntry(entry))
    .filter((entry) => !search || entry.path.toLowerCase().includes(search.toLowerCase()))

  if (visible.length === 0) {
    return (
      <div style={{ padding: '14px 8px', textAlign: 'center', fontSize: 11.5, color: 'var(--gd-muted)' }}>
        No matching files found.
      </div>
    )
  }

  return (
    <div style={{ display: 'grid', gap: 2 }}>
      {visible.map((entry) => (
        <TreeItem
          key={entry.path}
          entry={entry}
          depth={depth}
          expanded={expanded}
          selectedPath={selectedPath}
          search={search}
          workspaceId={workspaceId}
          onToggle={onToggle}
          onSelect={onSelect}
        />
      ))}
    </div>
  )
}

function TreeItem({
  entry,
  depth,
  expanded,
  selectedPath,
  search,
  workspaceId,
  onToggle,
  onSelect,
}: {
  entry: GithubBrowserEntry
  depth: number
  expanded: string[]
  selectedPath: string | null
  search: string
  workspaceId: string
  onToggle: (path: string) => void
  onSelect: (path: string) => void
}) {
  const open = expanded.includes(entry.path)
  const isSelected = selectedPath === entry.path
  const isFolder = entry.type === 'folder'
  const directory = useGithubDirectory(workspaceId, entry.path, isFolder && open)

  return (
    <>
      <button
        type="button"
        onClick={() => (isFolder ? onToggle(entry.path) : onSelect(entry.path))}
        data-selected={isSelected}
        className="gd-tree-row"
        style={{ paddingLeft: `${8 + depth * 13}px` }}
      >
        {isFolder ? (
          <span style={{ color: 'var(--gd-muted)', display: 'inline-flex' }}>
            {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
          </span>
        ) : (
          <span style={{ width: 13, flexShrink: 0 }} />
        )}

        {isFolder ? (
          open ? (
            <FolderOpen size={14} style={{ color: 'var(--gd-ochre)', flexShrink: 0 }} />
          ) : (
            <Folder size={14} style={{ color: 'var(--gd-ochre)', flexShrink: 0 }} />
          )
        ) : (
          iconFor(entry.name)
        )}

        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {entry.name}
        </span>
      </button>

      {isFolder && open && (
        <div>
          {directory.isLoading ? (
            <div style={{ paddingLeft: `${20 + depth * 13}px`, paddingBlock: 4, fontSize: 11, color: 'var(--gd-muted)', display: 'flex', alignItems: 'center', gap: 6 }}>
              <LoaderCircle size={11} className="animate-spin" style={{ color: 'var(--gd-teal)' }} />
              <span>Loading folder...</span>
            </div>
          ) : directory.isError ? (
            <div style={{ paddingLeft: `${20 + depth * 13}px`, paddingBlock: 4, fontSize: 11, color: 'var(--gd-coral)' }}>
              Unable to load folder.
            </div>
          ) : (
            <Tree
              entries={directory.data?.entries || []}
              depth={depth + 1}
              expanded={expanded}
              selectedPath={selectedPath}
              search={search}
              workspaceId={workspaceId}
              onToggle={onToggle}
              onSelect={onSelect}
            />
          )}
        </div>
      )}
    </>
  )
}

function apiErrorMessage(error: unknown, fallback: string) {
  if (error && typeof error === 'object' && 'response' in error) {
    return (
      (error as { response?: { data?: { detail?: string } } }).response?.data?.detail || fallback
    )
  }
  return fallback
}
