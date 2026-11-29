import { Queue } from 'bullmq'
import { env } from '../config/env.js'

async function githubRequest<T = any>(apiPath: string): Promise<{ data: T }> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github.v3+json',
    'User-Agent': 'RepoMentor-Architecture-Scanner',
  }
  if (env.githubToken) {
    headers.Authorization = `Bearer ${env.githubToken}`
  }

  const response = await fetch(`https://api.github.com${apiPath}`, {
    headers,
    signal: AbortSignal.timeout(15_000),
  })

  if (!response.ok) {
    const headerMap: Record<string, string> = {}
    response.headers.forEach((value, key) => {
      headerMap[key.toLowerCase()] = value
    })
    let message = `GitHub API request failed (${response.status})`
    try {
      const errBody = (await response.json()) as { message?: string }
      if (errBody?.message) message = errBody.message
    } catch {
      // Ignore non-JSON error body
    }
    const err: any = new Error(message)
    err.status = response.status
    err.response = { headers: headerMap }
    throw err
  }

  const data = (await response.json()) as T
  return { data }
}

function encodePathSegments(filePath: string) {
  return filePath
    .split('/')
    .filter(Boolean)
    .map((s) => encodeURIComponent(s))
    .join('/')
}

export const github = {
  repos: {
    get: ({ owner, repo }: { owner: string; repo: string }) =>
      githubRequest(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`),
    getContent: ({
      owner,
      repo,
      path,
      ref,
    }: {
      owner: string
      repo: string
      path: string
      ref?: string
    }) => {
      const encoded = encodePathSegments(path)
      const suffix = ref ? `?ref=${encodeURIComponent(ref)}` : ''
      return githubRequest(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents${encoded ? `/${encoded}` : ''}${suffix}`
      )
    },
    getReadme: ({ owner, repo }: { owner: string; repo: string }) =>
      githubRequest(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/readme`),
  },
  git: {
    getTree: ({
      owner,
      repo,
      tree_sha,
      recursive,
    }: {
      owner: string
      repo: string
      tree_sha: string
      recursive?: string
    }) => {
      const qs = recursive ? `?recursive=${encodeURIComponent(recursive)}` : ''
      return githubRequest(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(tree_sha)}${qs}`
      )
    },
    getBlob: ({
      owner,
      repo,
      file_sha,
    }: {
      owner: string
      repo: string
      file_sha: string
    }) =>
      githubRequest(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/blobs/${encodeURIComponent(file_sha)}`
      ),
  },
}

export const githubConfigured = Boolean(env.githubToken)
export const jobQueue = env.redisUrl
  ? new Queue('repository-guide-jobs', { connection: { url: env.redisUrl } })
  : null

export function validateGithubConfiguration() {
  if (!env.githubToken) {
    console.warn(
      'GitHub integration is not configured. Set GITHUB_TOKEN in backend/.env to enable authenticated repository access.'
    )
    return false
  }
  return true
}

export function githubRateLimitResponse(error: any) {
  const headers = error?.response?.headers || {}
  const remaining = headers['x-ratelimit-remaining']
  const reset = headers['x-ratelimit-reset']
  const retryAfter = headers['retry-after']
  const limited =
    error?.status === 403 ||
    error?.status === 429 ||
    remaining === '0' ||
    /rate limit/i.test(error?.message || '')
  if (!limited) return null
  const resetText = reset
    ? ` Try again after ${new Date(Number(reset) * 1000).toLocaleTimeString()}.`
    : retryAfter
    ? ` Retry after ${retryAfter} seconds.`
    : ''
  return `GitHub API rate limit reached.${resetText} Configure GITHUB_TOKEN for authenticated requests.`
}
