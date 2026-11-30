import fs from 'node:fs'
import path from 'node:path'
import { spawn } from 'node:child_process'
import type { SourceFile, WorkspaceRecord } from '../types/workspace.js'
import { getAnalyzedRepositoryFiles, summarizeGithubRepository } from './github.service.js'
import { readGithubFile } from './github-browser.service.js'

const DEFAULT_LOCAL_RAG_URL = 'http://127.0.0.1:8001'

function getRagServiceUrl(): string {
  return (process.env.RAG_SERVICE_URL || DEFAULT_LOCAL_RAG_URL).replace(/\/+$/, '')
}

function getRagTimeoutMs(remoteMs: number, localMs: number): number {
  return process.env.RAG_SERVICE_URL || process.env.VERCEL ? remoteMs : localMs
}

export async function checkRagHealth(): Promise<{
  reachable: boolean
  url_configured: boolean
  details?: Record<string, unknown>
  error?: string
}> {
  const baseUrl = getRagServiceUrl()
  const urlConfigured = Boolean(process.env.RAG_SERVICE_URL)
  try {
    const res = await fetch(`${baseUrl}/health`, {
      method: 'GET',
      signal: AbortSignal.timeout(getRagTimeoutMs(10000, 1500)),
    })
    if (res.ok) {
      const details = (await res.json()) as Record<string, unknown>
      return { reachable: true, url_configured: urlConfigured, details }
    }
    return {
      reachable: false,
      url_configured: urlConfigured,
      error: `HTTP ${res.status}`,
    }
  } catch (err) {
    return {
      reachable: false,
      url_configured: urlConfigured,
      error: err instanceof Error ? err.message : 'Unable to reach RAG service',
    }
  }
}

export interface RagResponse {
  answer: string
  simplest_explanation: string
  sources: Array<{
    file_path: string
    start_line: number
    end_line: number
    relevance_score: number
    preview: string
  }>
  model_mode: string
  query?: string
}

export interface RagSummaryResponse {
  title: string
  headline: string
  problem_it_solves?: string
  target_audience?: string
  tech_stack: string[]
  entry_points: string[]
  core_parts: Array<{
    name: string
    explanation: string
  }>
  how_data_flows: string[]
  total_files_indexed: number
  free_guarantee: string
}

/**
 * Gather rich multi-source context (Code + GitHub API + README + AST + Manifests)
 */
async function compileRepositoryContext(workspace: WorkspaceRecord) {
  const files: Array<{ file_path: string; file_content: string }> = []

  // 1. Existing local source files if user saved any
  if (workspace.source_files?.length) {
    for (const f of workspace.source_files) {
      if (f.file_path && f.file_content) {
        files.push({ file_path: f.file_path, file_content: f.file_content })
      }
    }
  }

  let githubSummary: any = null

  // 2. Query GitHub summary & full analyzed source files (cached, 0 extra REST calls after initial summary)
  if (workspace.github_repository_url) {
    try {
      const timeoutPromise = new Promise<null>((_, reject) =>
        setTimeout(() => reject(new Error('GitHub summary timeout')), 15000)
      )
      githubSummary = (await Promise.race([
        summarizeGithubRepository(workspace.github_repository_url),
        timeoutPromise,
      ])) as any
    } catch {
      // Continue with best-effort analysis
    }

    try {
      const analyzedFiles = await getAnalyzedRepositoryFiles(workspace.github_repository_url)
      for (const af of analyzedFiles) {
        if (!files.some((f) => f.file_path === af.file_path)) {
          files.push(af)
        }
      }
    } catch {
      // Fall back to fetching a few key files if needed
      const topTargets = ['package.json', 'README.md', 'server.ts', 'main.py']
      await Promise.allSettled(
        topTargets.map(async (targetPath) => {
          if (files.some((f) => f.file_path === targetPath)) return
          try {
            const ghFile = await readGithubFile(workspace.github_repository_url!, targetPath)
            if (ghFile?.content && ghFile.status === 'ready') {
              files.push({ file_path: targetPath, file_content: ghFile.content })
            }
          } catch {}
        })
      )
    }
  }

  // 3. If README excerpt exists in GitHub summary, ensure it is available as a document
  if (githubSummary?.readme_excerpt && !files.some((f) => f.file_path.toLowerCase().includes('readme'))) {
    files.push({
      file_path: 'README.md',
      file_content: `# ${workspace.repository_name}\n\n${githubSummary.project_description || ''}\n\n${githubSummary.readme_excerpt}`,
    })
  }

  // 4. Ingest generated guide if present
  if (workspace.guide) {
    files.push({
      file_path: 'CONTRIBUTOR_GUIDE.md',
      file_content: `# Contributor Guide for ${workspace.repository_name}\n\n${JSON.stringify(workspace.guide, null, 2)}`,
    })
  }

  // Cap total file payload size so serverless function body stays well below Vercel's 4.5 MB limit
  const MAX_TOTAL_BYTES = 2_800_000
  const boundedFiles: Array<{ file_path: string; file_content: string }> = []
  let runningBytes = 0
  for (const f of files) {
    const content = f.file_content.length > 180_000 ? f.file_content.slice(0, 180_000) : f.file_content
    const entryBytes = Buffer.byteLength(f.file_path, 'utf8') + Buffer.byteLength(content, 'utf8')
    if (runningBytes + entryBytes > MAX_TOTAL_BYTES) continue
    boundedFiles.push({ file_path: f.file_path, file_content: content })
    runningBytes += entryBytes
  }

  return {
    repository_name: workspace.repository_name,
    github_repository_url: workspace.github_repository_url,
    github_summary: githubSummary,
    structured_overview: githubSummary?.structured_overview,
    project_overview: githubSummary?.project_overview,
    analysis: githubSummary?.analysis,
    readme: githubSummary?.readme_excerpt || '',
    files: boundedFiles,
  }
}

/**
 * Send query to Python RAG service with seamless fallback
 */
export async function queryRag(
  workspace: WorkspaceRecord,
  query: string
): Promise<RagResponse> {
  const context = await compileRepositoryContext(workspace)
  const payload = {
    ...context,
    query,
  }

  try {
    const res = await fetch(`${getRagServiceUrl()}/query`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(getRagTimeoutMs(25000, 2500)),
    })

    if (res.ok) {
      return (await res.json()) as RagResponse
    }
    if (process.env.RAG_SERVICE_URL) {
      console.warn(`RAG service /query returned HTTP ${res.status}`)
    }
  } catch (err) {
    if (process.env.RAG_SERVICE_URL) {
      console.warn('RAG service /query request failed:', err instanceof Error ? err.message : err)
    }
    // Service not reachable via HTTP; invoke Python RAG engine directly
  }

  try {
    return (await executePythonRagDirectly('query', payload)) as Promise<RagResponse>
  } catch {
    return buildNodeFallbackQueryResponse(workspace, context, query)
  }
}

/**
 * Send summarization request to Python RAG service with seamless fallback
 */
export async function summarizeRag(
  workspace: WorkspaceRecord
): Promise<RagSummaryResponse> {
  const context = await compileRepositoryContext(workspace)
  const payload = {
    ...context,
  }

  try {
    const res = await fetch(`${getRagServiceUrl()}/summarize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(getRagTimeoutMs(25000, 2500)),
    })

    if (res.ok) {
      return (await res.json()) as RagSummaryResponse
    }
    if (process.env.RAG_SERVICE_URL) {
      console.warn(`RAG service /summarize returned HTTP ${res.status}`)
    }
  } catch (err) {
    if (process.env.RAG_SERVICE_URL) {
      console.warn('RAG service /summarize request failed:', err instanceof Error ? err.message : err)
    }
    // Service not reachable via HTTP; invoke Python RAG engine directly
  }

  try {
    return (await executePythonRagDirectly('summarize', payload)) as Promise<RagSummaryResponse>
  } catch {
    return buildNodeFallbackSummaryResponse(workspace, context)
  }
}

/**
 * Load external documentation or website URL into LangChain vector store
 */
export async function loadWebsiteUrl(url: string): Promise<any> {
  const payload = { url }

  try {
    const res = await fetch(`${getRagServiceUrl()}/load-url`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(getRagTimeoutMs(15000, 6000)),
    })

    if (res.ok) {
      return await res.json()
    }
    if (process.env.RAG_SERVICE_URL) {
      console.warn(`RAG service /load-url returned HTTP ${res.status}`)
    }
  } catch (err) {
    if (process.env.RAG_SERVICE_URL) {
      console.warn('RAG service /load-url request failed:', err instanceof Error ? err.message : err)
    }
    // Service not reachable via HTTP; invoke Python RAG engine directly
  }

  return executePythonRagDirectly('load_url', payload)
}

/**
 * Simplify repository overview using Python RAG + Groq GPT-OSS 120B when configured
 */
export async function simplifyOverviewWithRag(payload: {
  repository_name: string
  description?: string | null
  language?: string | null
  readme?: string
  analysis?: unknown
  files?: Array<{ file_path: string; file_content: string }>
}): Promise<{
  ok: boolean
  model?: string
  overview?: {
    what_it_does?: string
    problem_it_solves?: string
    who_it_is_for?: string
    how_it_works_steps?: string[]
    key_features?: string[]
  }
}> {
  try {
    const res = await fetch(`${getRagServiceUrl()}/simplify-overview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(getRagTimeoutMs(10000, 4000)),
    })
    if (res.ok) return (await res.json()) as any
    if (process.env.RAG_SERVICE_URL) {
      console.warn(`RAG service /simplify-overview returned HTTP ${res.status}`)
    }
  } catch (err) {
    if (process.env.RAG_SERVICE_URL) {
      console.warn('RAG service /simplify-overview request failed:', err instanceof Error ? err.message : err)
    }
    // Fall back to direct Python execution
  }

  try {
    return (await executePythonRagDirectly('simplify_overview', payload)) as any
  } catch {
    return { ok: false }
  }
}

/**
 * Resolve root repository folder containing 'rag_service'
 */
function findRepoRoot(): string {
  const candidates = [
    process.cwd(),
    path.resolve(process.cwd(), '..'),
    path.resolve(__dirname, '../../..'),
    path.resolve(__dirname, '../../../..'),
  ]

  for (const candidate of candidates) {
    if (fs.existsSync(path.join(candidate, 'rag_service', 'rag_engine.py'))) {
      return candidate
    }
  }

  return process.cwd()
}

/**
 * Direct Python subprocess execution ensuring 100% reliable intelligence output
 */
function executePythonRagDirectly(
  action: 'query' | 'summarize' | 'load_url' | 'simplify_overview',
  payload: unknown
): Promise<any> {
  return new Promise((resolve, reject) => {
    const rootDir = findRepoRoot()
    const enginePath = path.join(rootDir, 'rag_service', 'rag_engine.py')

    const py = spawn('python', [enginePath], {
      cwd: rootDir,
      stdio: ['pipe', 'pipe', 'pipe'],
    })

    let stdout = ''
    let stderr = ''

    py.stdout.on('data', (d) => {
      stdout += d.toString()
    })
    py.stderr.on('data', (d) => {
      stderr += d.toString()
    })

    py.on('close', (code) => {
      if (code === 0 && stdout.trim()) {
        try {
          resolve(JSON.parse(stdout.trim()))
        } catch {
          reject(new Error(`Failed to parse Python RAG output: ${stdout}`))
        }
      } else {
        reject(new Error(`Python RAG execution failed (code ${code}): ${stderr || stdout}`))
      }
    })

    py.stdin.write(JSON.stringify({ action, payload }))
    py.stdin.end()
  })
}

function buildNodeFallbackQueryResponse(
  workspace: WorkspaceRecord,
  context: Awaited<ReturnType<typeof compileRepositoryContext>>,
  query: string
): RagResponse {
  const terms = query
    .toLowerCase()
    .split(/[^a-z0-9_]+/)
    .filter((t) => t.length > 2)

  const ranked = context.files
    .map((file) => {
      const hay = `${file.file_path}\n${file.file_content}`.toLowerCase()
      const hits = terms.reduce((acc, term) => acc + (hay.includes(term) ? 1 : 0), 0)
      return { file, hits }
    })
    .sort((a, b) => b.hits - a.hits)

  const topMatches = ranked.filter((r) => r.hits > 0).slice(0, 3)
  const sources = topMatches.map(({ file, hits }) => {
    const lines = file.file_content.split('\n')
    return {
      file_path: file.file_path,
      start_line: 1,
      end_line: Math.min(lines.length, 40),
      relevance_score: hits,
      preview: lines.slice(0, 12).join('\n'),
    }
  })

  const overview = (context.project_overview || context.github_summary?.project_overview) as any
  const analysis = (context.analysis || context.github_summary?.analysis) as any

  let answer = ''
  if (topMatches.length > 0) {
    const primary = topMatches[0].file
    const snippetLines = primary.file_content
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 6)
      .join('\n')
    answer = `In **${workspace.repository_name}**, the most relevant implementation for your question is in \`${primary.file_path}\`${
      topMatches.length > 1
        ? ` (alongside ${topMatches
            .slice(1)
            .map((m) => `\`${m.file.file_path}\``)
            .join(', ')})`
        : ''
    }.\n\n\`\`\`\n${snippetLines}\n\`\`\``
  } else if (overview?.what_the_project_is?.content) {
    answer = `${overview.what_the_project_is.content}${
      analysis?.entry_points?.length
        ? `\n\nMain entry points: ${analysis.entry_points.map((e: string) => `\`${e}\``).join(', ')}.`
        : ''
    }`
  } else {
    answer = `${workspace.repository_name} has ${context.files.length} indexed source files available for inspection.`
  }

  return {
    answer,
    simplest_explanation: '',
    sources,
    model_mode: 'teacher_local_rag',
    query,
  }
}

function buildNodeFallbackSummaryResponse(
  workspace: WorkspaceRecord,
  context: Awaited<ReturnType<typeof compileRepositoryContext>>
): RagSummaryResponse {
  const summary = context.github_summary
  const analysis = (context.analysis || summary?.analysis || {}) as any
  const overview = (context.project_overview || summary?.project_overview || {}) as any

  const techStack: string[] = Array.isArray(analysis.technologies) ? analysis.technologies : []
  const entryPoints: string[] = Array.isArray(analysis.entry_points) ? analysis.entry_points : []
  const routes: string[] = Array.isArray(analysis.routes_and_endpoints)
    ? analysis.routes_and_endpoints
    : []

  return {
    title: `Beginner Guide to ${workspace.repository_name}`,
    headline:
      overview?.what_the_project_is?.content ||
      summary?.project_description ||
      `${workspace.repository_name} repository overview.`,
    problem_it_solves: overview?.problem_it_solves?.content,
    target_audience: overview?.target_users?.content,
    tech_stack: techStack,
    entry_points: entryPoints,
    core_parts: [
      ...(entryPoints.length
        ? [{ name: 'Entry Points', explanation: `Starts in ${entryPoints.slice(0, 3).join(', ')}.` }]
        : []),
      ...(routes.length
        ? [{ name: 'API Routes', explanation: `Exposes ${routes.length} detected route handlers.` }]
        : []),
      {
        name: 'Indexed Source Files',
        explanation: `${context.files.length} source files analyzed in ${workspace.repository_name}.`,
      },
    ],
    how_data_flows: Array.isArray(summary?.structured_overview?.how_it_works?.steps)
      ? summary.structured_overview.how_it_works.steps
      : ['User requests enter the application entry point and pass through core modules.'],
    total_files_indexed: context.files.length,
    free_guarantee: 'Grounded in static repository analysis.',
  }
}
