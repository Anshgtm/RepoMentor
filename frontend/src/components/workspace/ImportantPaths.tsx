import { useState } from 'react'
import { ArrowRight, LoaderCircle, Search, SlidersHorizontal } from 'lucide-react'
import type { GithubSummary } from '../../types/api'

function methodKey(method: string) {
  const m = method.toUpperCase()
  if (m.includes('GET')) return 'GET'
  if (m.includes('POST')) return 'POST'
  if (m.includes('PUT')) return 'PUT'
  if (m.includes('PATCH')) return 'PATCH'
  if (m.includes('DELETE')) return 'DELETE'
  return 'OTHER'
}

export function ImportantPaths({
  analysis,
  loading = false,
  error,
}: {
  analysis?: GithubSummary['analysis']
  loading?: boolean
  error?: unknown
}) {
  const [depth, setDepth] = useState(3)
  const [filter, setFilter] = useState('')
  const [methodFilter, setMethodFilter] = useState<string>('ALL')

  const paths = analysis?.important_paths || []
  const filteredPaths = paths.filter((p) => {
    const [method] = p.label.split(' ')
    const matchesMethod = methodFilter === 'ALL' || method.toUpperCase() === methodFilter
    const matchesText =
      !filter ||
      p.label.toLowerCase().includes(filter.toLowerCase()) ||
      p.steps.some((s) => s.toLowerCase().includes(filter.toLowerCase()))
    return matchesMethod && matchesText
  })

  const methodCounts = {
    ALL: paths.length,
    GET: paths.filter((p) => p.label.toUpperCase().startsWith('GET')).length,
    POST: paths.filter((p) => p.label.toUpperCase().startsWith('POST')).length,
    PUT: paths.filter((p) => p.label.toUpperCase().startsWith('PUT')).length,
    DELETE: paths.filter((p) => p.label.toUpperCase().startsWith('DELETE')).length,
  }

  const errorMessage =
    error && typeof error === 'object' && 'response' in error
      ? ((error as { response?: { data?: { detail?: string } } }).response?.data?.detail ||
          'Repository analysis is unavailable.')
      : 'Repository analysis is unavailable.'

  return (
    <div className="gd-routes-shell">
      <div className="gd-routes-header">
        <div>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 6 }}>
            <span className="gd-status" data-state="teal">
              <i aria-hidden="true" />
              Execution Topology
            </span>
            <span style={{ fontSize: 11.5, color: 'var(--gd-muted)' }}>
              {paths.length} detected call journeys
            </span>
          </div>
          <h2 style={{ fontSize: 18, fontWeight: 820, letterSpacing: '-.025em', color: 'var(--gd-ink)' }}>
            Request-to-Database Execution Paths
          </h2>
          <p style={{ fontSize: 12, color: 'var(--gd-muted)', marginTop: 4, maxWidth: '64ch', lineHeight: 1.5 }}>
            Follows each API endpoint from incoming HTTP requests through middleware, controllers, and into database persistence models.
          </p>
        </div>

        <label className="gd-filter" style={{ background: 'var(--gd-raised)', borderColor: 'var(--gd-rim)' }}>
          <SlidersHorizontal size={13} style={{ color: 'var(--gd-teal)' }} />
          <span style={{ fontSize: 11.5, color: 'var(--gd-muted)' }}>Trace Depth:</span>
          <select
            value={depth}
            onChange={(e) => setDepth(Number(e.target.value))}
            style={{ color: 'var(--gd-ink)', fontWeight: 720, cursor: 'pointer' }}
          >
            <option value={2}>2 Layers (Route → Controller)</option>
            <option value={3}>3 Layers (Route → Middleware → Service)</option>
            <option value={4}>4 Layers (Full Call Pipeline → DB)</option>
          </select>
        </label>
      </div>

      <div className="gd-routes-controls">
        <div className="gd-routes-tabs">
          {(['ALL', 'GET', 'POST', 'PUT', 'DELETE'] as const).map((method) => {
            const count = methodCounts[method]
            if (count === 0 && method !== 'ALL') return null
            const isActive = methodFilter === method
            return (
              <button
                key={method}
                type="button"
                data-active={isActive}
                className="gd-routes-tab"
                onClick={() => setMethodFilter(method)}
              >
                <span>{method}</span>
                <span className="gd-count-badge" style={isActive ? { background: 'rgb(255 255 255 / 22%)', borderColor: 'transparent', color: 'inherit' } : undefined}>
                  {count}
                </span>
              </button>
            )
          })}
        </div>

        <label className="gd-search" style={{ minInlineSize: 220, background: 'var(--gd-raised)' }}>
          <Search />
          <input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Search endpoints by path or file..."
            style={{ width: 190 }}
          />
        </label>
      </div>

      {loading ? (
        <div style={{ padding: '44px 12px', textAlign: 'center', fontSize: 12, color: 'var(--gd-muted)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <LoaderCircle className="animate-spin" size={20} style={{ color: 'var(--gd-teal)' }} />
          <span>Scanning route handlers, service layers, and database models...</span>
        </div>
      ) : error ? (
        <div style={{ padding: '24px 16px', textAlign: 'center', fontSize: 12, color: 'var(--gd-coral)', background: 'color-mix(in srgb, var(--gd-coral) 10%, var(--gd-inner))', border: '1px solid color-mix(in srgb, var(--gd-coral) 25%, transparent)', borderRadius: 12 }}>
          {errorMessage}
        </div>
      ) : filteredPaths.length ? (
        <div style={{ display: 'grid', gap: 10 }}>
          {filteredPaths.slice(0, depth * 6).map((path, idx) => {
            const [method, ...endpointParts] = path.label.split(' ')
            const endpoint = endpointParts.join(' ') || method

            return (
              <div className="gd-routes-card" key={`${path.label}-${idx}`}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9, minInlineSize: 0 }}>
                    <span className="gd-method-pill" data-method={methodKey(method)}>
                      {method}
                    </span>
                    <span style={{ fontSize: 13.5, fontWeight: 780, color: 'var(--gd-ink)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {endpoint}
                    </span>
                  </div>
                  <span className="gd-repo-pill" style={{ fontSize: 10.5 }}>
                    {Math.min(path.steps.length, depth)} Execution Layers
                  </span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 7 }}>
                  {path.steps.slice(0, depth).map((step, stepIdx) => (
                    <span key={`${step}-${stepIdx}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <span className="gd-route-step-chip">
                        <span className="gd-route-step-idx">{stepIdx + 1}</span>
                        <span>{step}</span>
                      </span>
                      {stepIdx < Math.min(path.steps.length, depth) - 1 && (
                        <ArrowRight size={13} style={{ color: 'var(--gd-muted)', flexShrink: 0 }} />
                      )}
                    </span>
                  ))}
                </div>

                {path.evidence.length > 0 && (
                  <div style={{ fontSize: 11, color: 'var(--gd-muted)', paddingTop: 9, borderTop: '1px solid var(--gd-line)', display: 'flex', alignItems: 'center', gap: 6, overflow: 'hidden' }}>
                    <strong style={{ fontSize: 10, textTransform: 'uppercase', letterSpacing: '.05em', flexShrink: 0 }}>
                      Source Evidence:
                    </strong>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--gd-ink)' }}>
                      {path.evidence.join(' · ')}
                    </span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <div style={{ padding: '36px 12px', textAlign: 'center', fontSize: 12, color: 'var(--gd-muted)' }}>
          No matching request-to-module sequences found.
        </div>
      )}
    </div>
  )
}
