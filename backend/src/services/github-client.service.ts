import { env } from '../config/env.js'
import { github, githubConfigured, githubRateLimitResponse } from './integrations.js'

export const GITHUB_CACHE_MS = 30 * 60 * 1000

export type RepoMetadata = {
  owner: string
  repo: string
  default_branch: string
  html_url: string
  description: string | null
  language: string | null
  stargazers_count: number
  forks_count: number
  open_issues_count: number
}

export type RepoTreeItem = {
  path: string
  type: 'blob' | 'tree' | string
  sha?: string
  size?: number
}

export type RepoTreeResult = {
  tree: RepoTreeItem[]
  truncated: boolean
}

type CacheEntry<T> = { expiresAt: number; value: T }

const repoMetaCache = new Map<string, CacheEntry<RepoMetadata>>()
const inFlightMeta = new Map<string, Promise<RepoMetadata>>()

const repoTreeCache = new Map<string, CacheEntry<RepoTreeResult>>()
const inFlightTrees = new Map<string, Promise<RepoTreeResult>>()

export async function getRepoMetadata(owner: string, repo: string): Promise<RepoMetadata> {
  const key = `${owner}/${repo}`.toLowerCase()
  const cached = repoMetaCache.get(key)
  if (cached && cached.expiresAt > Date.now()) return cached.value

  const existing = inFlightMeta.get(key)
  if (existing) return existing

  const promise = (async () => {
    try {
      const { data } = await github.repos.get({ owner, repo })
      const meta: RepoMetadata = {
        owner,
        repo,
        default_branch: data.default_branch,
        html_url: data.html_url,
        description: data.description,
        language: data.language,
        stargazers_count: data.stargazers_count,
        forks_count: data.forks_count,
        open_issues_count: data.open_issues_count,
      }
      repoMetaCache.set(key, { expiresAt: Date.now() + GITHUB_CACHE_MS, value: meta })
      return meta
    } catch (error) {
      if (cached && githubRateLimitResponse(error)) {
        return cached.value
      }
      throw error
    } finally {
      inFlightMeta.delete(key)
    }
  })()

  inFlightMeta.set(key, promise)
  return promise
}

export async function getRepoTree(owner: string, repo: string, branch: string): Promise<RepoTreeResult> {
  const key = `${owner}/${repo}:${branch}`.toLowerCase()
  const cached = repoTreeCache.get(key)
  if (cached && cached.expiresAt > Date.now()) return cached.value

  const existing = inFlightTrees.get(key)
  if (existing) return existing

  const promise = (async () => {
    try {
      const response: any = await github.git.getTree({ owner, repo, tree_sha: branch, recursive: '1' })
      const result: RepoTreeResult = {
        tree: Array.isArray(response.data?.tree) ? response.data.tree : [],
        truncated: Boolean(response.data?.truncated),
      }
      repoTreeCache.set(key, { expiresAt: Date.now() + GITHUB_CACHE_MS, value: result })
      return result
    } catch (error) {
      if (cached && githubRateLimitResponse(error)) {
        return cached.value
      }
      throw error
    } finally {
      inFlightTrees.delete(key)
    }
  })()

  inFlightTrees.set(key, promise)
  return promise
}

export type RawFetchResult =
  | { ok: true; buffer: Buffer; size: number; oversized?: false }
  | { ok: true; oversized: true; size: number }
  | { ok: false; status: number }

/**
 * Fetch file contents from raw.githubusercontent.com, which does not count
 * against the GitHub REST API rate limit.
 */
export async function fetchRawGithubFile(
  owner: string,
  repo: string,
  branch: string,
  filePath: string,
  maxBytes?: number
): Promise<RawFetchResult> {
  const encodedPath = filePath
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/')
  const url = `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(branch)}/${encodedPath}`

  const headers: Record<string, string> = {
    'User-Agent': 'RepoMentor',
  }
  if (githubConfigured && env.githubToken) {
    headers.Authorization = `Bearer ${env.githubToken}`
  }

  try {
    const response = await fetch(url, {
      headers,
      signal: AbortSignal.timeout(10_000),
    })
    if (!response.ok) {
      return { ok: false, status: response.status }
    }

    const contentLength = Number(response.headers.get('content-length') || 0)
    if (maxBytes && contentLength > maxBytes) {
      return { ok: true, oversized: true, size: contentLength }
    }

    const arrayBuffer = await response.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)
    if (maxBytes && buffer.length > maxBytes) {
      return { ok: true, oversized: true, size: buffer.length }
    }

    return { ok: true, buffer, size: buffer.length }
  } catch {
    return { ok: false, status: 0 }
  }
}

export async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length)
  let index = 0

  async function runWorker() {
    while (index < items.length) {
      const current = index++
      results[current] = await worker(items[current])
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => runWorker())
  await Promise.all(workers)
  return results
}
