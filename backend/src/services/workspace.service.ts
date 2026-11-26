import { randomUUID } from 'node:crypto'
import { Workspace } from '../models/Workspace.js'
import { isDatabaseReady } from './database.js'
import type { SourceFile, WorkspaceRecord } from '../types/workspace.js'

export const memoryWorkspaces: WorkspaceRecord[] = []

export function serializeWorkspace(item: any) {
  const sampleFiles = item.source_files || []
  let detectedLanguage: string | null = null

  if (sampleFiles.length > 0) {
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
    updated_at: item.updatedAt || item.guide?.generated_at || item.createdAt,
    created_at: item.createdAt,
    language: detectedLanguage,
  }
}

export async function listWorkspaces(): Promise<any[]> {
  return isDatabaseReady() ? Workspace.find().sort({ createdAt: -1 }).lean() : memoryWorkspaces
}

export async function findWorkspace(id: string, mutable = false): Promise<any> {
  return isDatabaseReady()
    ? mutable ? Workspace.findById(id) : Workspace.findById(id).lean()
    : memoryWorkspaces.find(item => item.id === id)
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

export async function createWorkspace(data: Pick<WorkspaceRecord, 'repository_name' | 'github_repository_url'>): Promise<any> {
  const normalizedUrl = normalizeGithubUrl(data.github_repository_url)

  if (normalizedUrl) {
    if (isDatabaseReady()) {
      const existing = await Workspace.find({ github_repository_url: { $ne: null } }).sort({ updatedAt: -1 })
      const match = existing.find((item) => normalizeGithubUrl(item.github_repository_url) === normalizedUrl)
      if (match) return match
    } else {
      const match = memoryWorkspaces.find((item) => normalizeGithubUrl(item.github_repository_url) === normalizedUrl)
      if (match) return match
    }
  }

  if (isDatabaseReady()) return Workspace.create(data)
  const workspace: WorkspaceRecord = { id: randomUUID(), ...data, state: 'draft', source_file_count: 0 }
  memoryWorkspaces.unshift(workspace)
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
  return true
}

export async function saveSource(workspace: any, files: SourceFile[]) {
  workspace.source_files = files
  workspace.source_file_count = files.length
  workspace.state = 'source_ready'
  if (isDatabaseReady()) await workspace.save()
}

export async function saveGuide(workspace: any, guide: WorkspaceRecord['guide']) {
  workspace.guide = guide
  workspace.state = 'guide_generated'
  if (isDatabaseReady()) await workspace.save()
}
