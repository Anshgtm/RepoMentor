import { randomUUID } from 'node:crypto'
import { Workspace } from '../models/Workspace.js'
import { isDatabaseReady } from './database.js'
import { readJsonStore, writeJsonStore } from './persistence.service.js'
import {
  accountMatchesOwner,
  getAccountHistory,
  type AccountIdentity,
} from './account-history.service.js'
import type { SourceFile, WorkspaceRecord } from '../types/workspace.js'

const WORKSPACE_STORE = 'workspaces.json'

export const memoryWorkspaces: WorkspaceRecord[] = readJsonStore<WorkspaceRecord[]>(
  WORKSPACE_STORE,
  []
)

function persistMemoryWorkspaces() {
  writeJsonStore(WORKSPACE_STORE, memoryWorkspaces)
}

export function serializeWorkspace(item: any) {
  const sampleFiles = item.source_files || []
  let detectedLanguage: string | null = item.language || null

  if (!detectedLanguage && sampleFiles.length > 0) {
    const extCounts: Record<string, number> = {}
    for (const f of sampleFiles) {
      const ext = f.file_path ? f.file_path.split('.').pop()?.toLowerCase() : ''
      if (ext && ext.length <= 5) extCounts[ext] = (extCounts[ext] || 0) + 1
    }
    const topExt = Object.entries(extCounts).sort((a, b) => b[1] - a[1])[0]?.[0]
    const extMap: Record<string, string> = {
      ts: 'TypeScript',
      tsx: 'TypeScript',
      js: 'JavaScript',
      jsx: 'JavaScript',
      py: 'Python',
      go: 'Go',
      rs: 'Rust',
      java: 'Java',
      cpp: 'C++',
      c: 'C',
      rb: 'Ruby',
      php: 'PHP',
    }
    if (topExt && extMap[topExt]) {
      detectedLanguage = extMap[topExt]
    }
  }

  if (!detectedLanguage && item.guide?.project_overview?.technology_stack?.bullets?.length) {
    const techs = item.guide.project_overview.technology_stack.bullets.join(' ').toLowerCase()
    if (techs.includes('typescript')) detectedLanguage = 'TypeScript'
    else if (techs.includes('javascript') || techs.includes('node')) detectedLanguage = 'JavaScript'
    else if (techs.includes('python')) detectedLanguage = 'Python'
    else if (techs.includes('rust')) detectedLanguage = 'Rust'
    else if (techs.includes('go')) detectedLanguage = 'Go'
  }

  return {
    id: String(item._id || item.id),
    repository_name: item.repository_name,
    github_repository_url: item.github_repository_url,
    state: item.state,
    source_file_count: item.source_file_count || item.source_files?.length || 0,
    guide_generated_at: item.guide?.generated_at,
    updated_at: item.last_accessed_at || item.updatedAt || item.guide?.generated_at || item.createdAt,
    created_at: item.createdAt,
    language: detectedLanguage,
  }
}

export async function listWorkspaces(identity?: AccountIdentity | null): Promise<any[]> {
  const all = isDatabaseReady()
    ? await Workspace.find().sort({ updatedAt: -1 }).lean()
    : memoryWorkspaces

  if (identity) {
    const historyIds = new Set(getAccountHistory(identity).entries.map((e) => e.workspace_id))
    return all
      .filter((item: any) => {
        const id = String(item._id || item.id)
        return (
          historyIds.has(id) ||
          accountMatchesOwner(item.owner_key, item.owner_aliases, identity)
        )
      })
      .sort((a: any, b: any) => {
        const ta = new Date(a.last_accessed_at || a.updatedAt || a.createdAt || 0).getTime()
        const tb = new Date(b.last_accessed_at || b.updatedAt || b.createdAt || 0).getTime()
        return tb - ta
      })
  }

  return all.filter((item: any) => !item.owner_key)
}

export async function findWorkspace(id: string, mutable = false): Promise<any> {
  return isDatabaseReady()
    ? mutable
      ? Workspace.findById(id)
      : Workspace.findById(id).lean()
    : memoryWorkspaces.find((item) => item.id === id)
}

export function normalizeGithubUrl(url?: string | null): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url.trim())
    if (parsed.hostname.toLowerCase() !== 'github.com') return url.trim().toLowerCase()
    const [owner, repo] = parsed.pathname.split('/').filter(Boolean)
    if (!owner || !repo) return url.trim().toLowerCase()
    return `https://github.com/${owner.toLowerCase()}/${repo.replace(/\.git$/i, '').toLowerCase()}`
  } catch {
    return url.trim().toLowerCase()
  }
}

export async function createWorkspace(
  data: Pick<WorkspaceRecord, 'repository_name' | 'github_repository_url'>,
  identity?: AccountIdentity | null,
  preferredId?: string
): Promise<any> {
  const normalizedUrl = normalizeGithubUrl(data.github_repository_url)
  const now = new Date().toISOString()

  if (!isDatabaseReady() && preferredId) {
    const existingById = memoryWorkspaces.find((item) => item.id === preferredId)
    if (existingById) return existingById
  }

  if (normalizedUrl) {
    if (isDatabaseReady()) {
      const existing = await Workspace.find({ github_repository_url: { $ne: null } }).sort({ updatedAt: -1 })
      const match = existing.find(
        (item: any) =>
          normalizeGithubUrl(item.github_repository_url) === normalizedUrl &&
          accountMatchesOwner(item.owner_key, item.owner_aliases, identity || null)
      )
      if (match) {
        match.last_accessed_at = new Date()
        match.access_count = (match.access_count || 0) + 1
        await match.save()
        return match
      }
    } else {
      const match = memoryWorkspaces.find(
        (item) =>
          normalizeGithubUrl(item.github_repository_url) === normalizedUrl &&
          accountMatchesOwner(item.owner_key, item.owner_aliases, identity || null)
      )
      if (match) {
        match.last_accessed_at = now
        match.updatedAt = now
        match.access_count = (match.access_count || 0) + 1
        persistMemoryWorkspaces()
        return match
      }
    }
  }

  if (isDatabaseReady()) {
    return Workspace.create({
      ...data,
      owner_key: identity?.accountKey,
      owner_aliases: identity?.aliases || [],
      last_accessed_at: new Date(),
      access_count: 1,
    })
  }

  const workspace: WorkspaceRecord = {
    id: preferredId || randomUUID(),
    ...data,
    state: 'draft',
    source_file_count: 0,
    owner_key: identity?.accountKey,
    owner_aliases: identity?.aliases,
    last_accessed_at: now,
    access_count: 1,
    createdAt: now,
    updatedAt: now,
  }
  memoryWorkspaces.unshift(workspace)
  persistMemoryWorkspaces()
  return workspace
}

export async function deleteWorkspace(id: string): Promise<boolean> {
  if (isDatabaseReady()) {
    const deleted = await Workspace.findByIdAndDelete(id)
    return Boolean(deleted)
  }
  const idx = memoryWorkspaces.findIndex((item) => item.id === id)
  if (idx === -1) return false
  memoryWorkspaces.splice(idx, 1)
  persistMemoryWorkspaces()
  return true
}

export async function saveSource(workspace: any, files: SourceFile[]) {
  workspace.source_files = files
  workspace.source_file_count = files.length
  workspace.state = 'source_ready'
  workspace.updatedAt = new Date().toISOString()
  if (isDatabaseReady()) await workspace.save()
  else persistMemoryWorkspaces()
}

export async function saveGuide(workspace: any, guide: WorkspaceRecord['guide']) {
  workspace.guide = guide
  workspace.state = 'guide_generated'
  workspace.updatedAt = new Date().toISOString()
  if (isDatabaseReady()) await workspace.save()
  else persistMemoryWorkspaces()
}

export async function touchWorkspaceMetadata(
  workspaceId: string,
  updates: {
    language?: string | null
    source_file_count?: number
    ownerIdentity?: AccountIdentity | null
  }
) {
  const item = await findWorkspace(workspaceId, true)
  if (!item) return null

  const now = new Date().toISOString()
  let changed = false

  if (updates.language && !item.language) {
    item.language = updates.language
    changed = true
  }
  if (
    typeof updates.source_file_count === 'number' &&
    updates.source_file_count > 0 &&
    (!item.source_file_count || updates.source_file_count > item.source_file_count)
  ) {
    item.source_file_count = updates.source_file_count
    changed = true
  }
  if (updates.ownerIdentity && !item.owner_key) {
    item.owner_key = updates.ownerIdentity.accountKey
    item.owner_aliases = updates.ownerIdentity.aliases
    changed = true
  }

  item.last_accessed_at = isDatabaseReady() ? new Date() : now
  if (!isDatabaseReady()) item.updatedAt = now

  if (isDatabaseReady()) {
    if (changed || item.last_accessed_at) await item.save()
  } else {
    persistMemoryWorkspaces()
  }

  return item
}
