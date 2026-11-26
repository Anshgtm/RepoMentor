import { github, githubConfigured, githubRateLimitResponse } from './integrations.js'
import {
  GITHUB_CACHE_MS,
  fetchRawGithubFile,
  getRepoMetadata,
  getRepoTree,
} from './github-client.service.js'

export type GithubBrowserEntry = { name: string; path: string; type: 'folder' | 'file'; size?: number; html_url?: string }
export type GithubDirectory = { path: string; branch: string; entries: GithubBrowserEntry[] }
export type GithubFile = { path: string; branch: string; content: string; html_url?: string; size?: number; status: 'ready' | 'binary' | 'oversized'; message?: string }

const directoryCache = new Map<string, { expiresAt: number; value: GithubDirectory }>()
const inFlightDirectories = new Map<string, Promise<GithubDirectory>>()
const fileCache = new Map<string, { expiresAt: number; value: GithubFile }>()
const inFlightFiles = new Map<string, Promise<GithubFile>>()
const CACHE_MS = GITHUB_CACHE_MS
const MAX_PREVIEW_BYTES = 500_000

export function parseGithubRepositoryUrl(value: string) {
  const url = new URL(value)
  if (url.hostname.toLowerCase() !== 'github.com') throw new Error('Only github.com repository URLs are supported.')
  const [owner, repository] = url.pathname.split('/').filter(Boolean)
  if (!owner || !repository) throw new Error('The GitHub repository URL is incomplete.')
  return { owner, repository: repository.replace(/\.git$/, '') }
}

function encodeGithubPath(filePath: string) {
  return filePath.split('/').filter(Boolean).map(encodeURIComponent).join('/')
}

export async function listGithubDirectory(repositoryUrl: string, path = ''): Promise<GithubDirectory> {
  const { owner, repository } = parseGithubRepositoryUrl(repositoryUrl)
  const normalizedPath = path.replace(/^\/+|\/+$/g, '')
  const cacheKey = `${owner}/${repository}:${normalizedPath}`.toLowerCase()
  const cached = directoryCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) return cached.value

  const existing = inFlightDirectories.get(cacheKey)
  if (existing) return existing

  const promise = (async (): Promise<GithubDirectory> => {
    try {
      const meta = await getRepoMetadata(owner, repository)
      const branch = meta.default_branch
      const treeResult = await getRepoTree(owner, repository, branch)

      let entries: GithubBrowserEntry[]
      if (!treeResult.truncated) {
        const prefix = normalizedPath ? `${normalizedPath}/` : ''
        entries = treeResult.tree
          .filter((item) => {
            if (!item.path.startsWith(prefix)) return false
            const remainder = item.path.slice(prefix.length)
            return Boolean(remainder) && !remainder.includes('/')
          })
          .map((item): GithubBrowserEntry => {
            const isDir = item.type === 'tree'
            const name = item.path.slice(prefix.length)
            const html_url = `https://github.com/${owner}/${repository}/${isDir ? 'tree' : 'blob'}/${encodeURIComponent(branch)}/${encodeGithubPath(item.path)}`
            return {
              name,
              path: item.path,
              type: isDir ? 'folder' : 'file',
              size: item.size,
              html_url,
            }
          })
          .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'folder' ? -1 : 1))
      } else {
        const response = await github.repos.getContent({ owner, repo: repository, path: normalizedPath, ref: branch })
        const items = Array.isArray(response.data) ? response.data : [response.data]
        entries = items
          .map((item: any): GithubBrowserEntry => ({
            name: item.name,
            path: item.path,
            type: item.type === 'dir' ? 'folder' : 'file',
            size: item.size,
            html_url: item.html_url,
          }))
          .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === 'folder' ? -1 : 1))
      }

      const value: GithubDirectory = { path: normalizedPath, branch, entries }
      directoryCache.set(cacheKey, { expiresAt: Date.now() + CACHE_MS, value })
      return value
    } catch (error) {
      if (cached && githubRateLimitResponse(error)) return cached.value
      throw error
    } finally {
      inFlightDirectories.delete(cacheKey)
    }
  })()

  inFlightDirectories.set(cacheKey, promise)
  return promise
}

export async function readGithubFile(repositoryUrl: string, path: string): Promise<GithubFile> {
  const { owner, repository } = parseGithubRepositoryUrl(repositoryUrl)
  const normalizedPath = path.replace(/^\/+/, '')
  const cacheKey = `${owner}/${repository}:${normalizedPath}`.toLowerCase()
  const cached = fileCache.get(cacheKey)
  if (cached && cached.expiresAt > Date.now()) return cached.value

  const existing = inFlightFiles.get(cacheKey)
  if (existing) return existing

  const promise = (async (): Promise<GithubFile> => {
    try {
      const meta = await getRepoMetadata(owner, repository)
      const branch = meta.default_branch
      const htmlUrl = `https://github.com/${owner}/${repository}/blob/${encodeURIComponent(branch)}/${encodeGithubPath(normalizedPath)}`

      // Prefer raw.githubusercontent.com (0 REST API quota)
      const raw = await fetchRawGithubFile(owner, repository, branch, normalizedPath, MAX_PREVIEW_BYTES)
      if (raw.ok) {
        if (raw.oversized) {
          const value: GithubFile = {
            path: normalizedPath,
            branch,
            content: '',
            html_url: htmlUrl,
            size: raw.size,
            status: 'oversized',
            message: 'This file is larger than the 500 KB preview limit. Open it on GitHub to inspect the full source.',
          }
          fileCache.set(cacheKey, { expiresAt: Date.now() + CACHE_MS, value })
          return value
        }
        if (raw.buffer.includes(0)) {
          const value: GithubFile = {
            path: normalizedPath,
            branch,
            content: '',
            html_url: htmlUrl,
            size: raw.size,
            status: 'binary',
            message: 'This appears to be a binary file and cannot be displayed as source code.',
          }
          fileCache.set(cacheKey, { expiresAt: Date.now() + CACHE_MS, value })
          return value
        }
        const value: GithubFile = {
          path: normalizedPath,
          branch,
          content: raw.buffer.toString('utf8'),
          html_url: htmlUrl,
          size: raw.size,
          status: 'ready',
        }
        fileCache.set(cacheKey, { expiresAt: Date.now() + CACHE_MS, value })
        return value
      }

      // Fall back to GitHub REST API only if raw fetch failed for an authenticated/private repo or non-404 edge case
      if (!githubConfigured && raw.status === 404) {
        throw new Error('The selected file was not found in the repository.')
      }

      const response: any = await github.repos.getContent({ owner, repo: repository, path: normalizedPath, ref: branch })
      if (Array.isArray(response.data) || response.data.type !== 'file') throw new Error('The selected path is not a file.')
      if (response.data.encoding !== 'base64') throw new Error('GitHub returned an unsupported file encoding.')
      const size = response.data.size || 0
      if (size > MAX_PREVIEW_BYTES) {
        return {
          path: response.data.path,
          branch,
          content: '',
          html_url: response.data.html_url,
          size,
          status: 'oversized' as const,
          message: 'This file is larger than the 500 KB preview limit. Open it on GitHub to inspect the full source.',
        }
      }
      const content = Buffer.from(response.data.content, 'base64')
      if (content.includes(0)) {
        return {
          path: response.data.path,
          branch,
          content: '',
          html_url: response.data.html_url,
          size,
          status: 'binary' as const,
          message: 'This appears to be a binary file and cannot be displayed as source code.',
        }
      }
      const value = {
        path: response.data.path,
        branch,
        content: content.toString('utf8'),
        html_url: response.data.html_url,
        size,
        status: 'ready' as const,
      }
      fileCache.set(cacheKey, { expiresAt: Date.now() + CACHE_MS, value })
      return value
    } catch (error) {
      if (cached && githubRateLimitResponse(error)) return cached.value
      throw error
    } finally {
      inFlightFiles.delete(cacheKey)
    }
  })()

  inFlightFiles.set(cacheKey, promise)
  return promise
}
