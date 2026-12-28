import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { FileCode2, FolderGit2, Info, LoaderCircle, Plus } from 'lucide-react'
import { api } from '../lib/api'

const SUPPORTED_STACK = [
  'TypeScript',
  'Python',
  'React',
  'FastAPI',
  'Next.js',
  'Node.js',
  'Express',
  'Go',
  'PostgreSQL',
  'FAISS RAG',
]

function normalizeRepoUrl(raw: string): string {
  const trimmed = raw.trim()
  if (!trimmed) return ''
  if (/^https?:\/\//i.test(trimmed)) return trimmed
  return `https://${trimmed}`
}

function inferRepoName(rawUrl: string): string {
  const cleaned = rawUrl
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '')
    .replace(/\.git$/i, '')
  const parts = cleaned.split('/').filter(Boolean)
  if (parts.length >= 2) return parts[parts.length - 1]
  return parts[0] || ''
}

export function NewWorkspacePage() {
  const navigate = useNavigate()
  const location = useLocation()
  const client = useQueryClient()
  const initialUrl = (location.state as { initialUrl?: string })?.initialUrl || ''

  const [urlInput, setUrlInput] = useState(initialUrl.replace(/^https?:\/\//i, ''))
  const [name, setName] = useState('')
  const [showCustomName, setShowCustomName] = useState(false)

  useEffect(() => {
    if (initialUrl && !name) {
      const inferred = inferRepoName(initialUrl)
      if (inferred) setName(inferred)
    }
  }, [initialUrl, name])

  const normalizedUrl = normalizeRepoUrl(urlInput)
  const effectiveName = name.trim() || inferRepoName(urlInput)

  const mutation = useMutation({
    mutationFn: () =>
      api.post('/repository-workspaces', {
        repository_name: effectiveName,
        github_repository_url: normalizedUrl || null,
      }),
    onSuccess: async ({ data }) => {
      await client.invalidateQueries({ queryKey: ['workspaces'] })
      navigate(`/my-workspace?repo=${data.id}`)
    },
  })

  const canSubmit = Boolean(effectiveName) && !mutation.isPending

  const errorMessage =
    mutation.error && 'response' in mutation.error
      ? (mutation.error.response as { data?: { detail?: string } })?.data?.detail ||
        'The workspace request was rejected.'
      : 'The backend service could not be reached. Ensure the API server is active on port 8000.'

  return (
    <div className="rm-onboard-shell">
      {/* Left White Onboarding Column */}
      <div className="rm-onboard-left">
        <div className="rm-onboard-inner">
          <Link to="/" className="rm-onboard-brand" aria-label="RepoMentor homepage">
            <img
              src="/repomentor-logo.png"
              alt="RepoMentor"
              style={{ display: 'block', height: '30px', width: 'auto', objectFit: 'contain' }}
            />
          </Link>

          <h1 className="rm-onboard-heading">Welcome to RepoMentor</h1>
          <p className="rm-onboard-sub">
            I&apos;ll read your repository and shape your architecture map, reading guide, and RAG
            assistant from it.
          </p>

          <p className="rm-onboard-prompt">What&apos;s your repository?</p>

          <div className="rm-onboard-card-wrap">
            <form
              className="rm-onboard-card"
              onSubmit={(e) => {
                e.preventDefault()
                if (!canSubmit) return
                mutation.mutate()
              }}
            >
              <label htmlFor="repo-url-input" className="rm-onboard-label">
                Your GitHub repository <span>(recommended)</span>
              </label>

              <div className="rm-onboard-url-group">
                <span className="rm-onboard-prefix">https://</span>
                <input
                  id="repo-url-input"
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value.replace(/^https?:\/\//i, ''))}
                  placeholder="github.com/owner/repository"
                  className="rm-onboard-input"
                  autoComplete="off"
                  spellCheck={false}
                />
              </div>

              <p className="rm-onboard-hint">
                <Info size={13} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>
                  We&apos;ll statically inspect files across the repository without running any code
                  to build your guide.
                </span>
              </p>

              <span className="rm-onboard-other-label">Other sources</span>
              <button
                type="button"
                className="rm-onboard-other-btn"
                onClick={() => setShowCustomName((prev) => !prev)}
              >
                <FolderGit2 size={14} />
                <FileCode2 size={14} />
                <span>
                  {showCustomName ? 'Hide workspace name' : 'Custom name or blank workspace'}
                </span>
                <Plus size={13} style={{ opacity: 0.7 }} />
              </button>

              {showCustomName && (
                <div className="rm-onboard-name-box">
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. task-manager or express-backend"
                    className="rm-onboard-name-input"
                    aria-label="Workspace name"
                  />
                </div>
              )}

              {mutation.isError && (
                <div className="rm-onboard-error" role="alert">
                  {errorMessage}
                </div>
              )}

              <div className="rm-onboard-actions">
                <button type="submit" className="rm-onboard-submit" disabled={!canSubmit}>
                  {mutation.isPending ? (
                    <>
                      <LoaderCircle size={14} className="animate-spin" />
                      <span>Building guide...</span>
                    </>
                  ) : (
                    <span>Analyze repository</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>

        <footer className="rm-onboard-footer">
          <span>© 2026 RepoMentor</span>
          <div className="rm-onboard-footer-links">
            <Link to="/terms">Terms</Link>
            <Link to="/privacy">Privacy</Link>
          </div>
        </footer>
      </div>

      {/* Right Royal Blue Showcase Column */}
      <aside className="rm-onboard-right" aria-label="RepoMentor overview">
        <div className="rm-onboard-quote-wrap">
          <div className="rm-onboard-quote-card">
            <p className="rm-onboard-quote-brand">RepoMentor</p>
            <p className="rm-onboard-quote-text">
              &ldquo;RepoMentor turns unfamiliar GitHub repositories into clear reading guides,
              dependency maps, and grounded answers in minutes — without executing a single line of
              untrusted code.&rdquo;
            </p>
            <p className="rm-onboard-quote-author">
              <strong>Static AST Engine</strong>, Zero-execution analysis
            </p>
          </div>
        </div>

        <div className="rm-onboard-stack-grid" aria-label="Supported languages and frameworks">
          {SUPPORTED_STACK.map((item) => (
            <div key={item} className="rm-onboard-stack-cell">
              {item}
            </div>
          ))}
        </div>
      </aside>
    </div>
  )
}
