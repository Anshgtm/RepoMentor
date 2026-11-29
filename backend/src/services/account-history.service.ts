import type { Request } from 'express'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { readJsonStore, writeJsonStore } from './persistence.service.js'

export type HistoryActionType =
  | 'created'
  | 'opened'
  | 'overview'
  | 'code_explorer'
  | 'assistant'
  | 'guide'

export interface AccountIdentity {
  accountKey: string
  aliases: string[]
  email?: string
  username?: string
}

export interface ActivityEvent {
  action: HistoryActionType
  detail?: string
  at: string
}

export interface AccountHistoryEntry {
  workspace_id: string
  repository_name: string
  github_repository_url?: string | null
  language?: string | null
  state: string
  source_file_count: number
  last_action: HistoryActionType
  last_detail?: string
  first_accessed_at: string
  last_accessed_at: string
  access_count: number
  actions: ActivityEvent[]
}

export interface AccountHistoryRecord {
  account_key: string
  aliases: string[]
  notes: string
  pinned_workspace_ids: string[]
  entries: AccountHistoryEntry[]
  updated_at: string
}

const STORE_FILE = 'account_history.json'

function loadAllAccounts(): AccountHistoryRecord[] {
  return readJsonStore<AccountHistoryRecord[]>(STORE_FILE, [])
}

function saveAllAccounts(records: AccountHistoryRecord[]) {
  writeJsonStore(STORE_FILE, records)
}

export function extractAccountIdentity(req: Request): AccountIdentity | null {
  const authHeader = req.headers.authorization
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null

  const token = authHeader.slice(7).trim()
  if (!token) return null

  try {
    const decoded = jwt.verify(token, env.jwtSecret) as Record<string, unknown>
    const email = typeof decoded.email === 'string' ? decoded.email.trim().toLowerCase() : ''
    const rawUser =
      (typeof decoded.username === 'string' && decoded.username) ||
      (typeof decoded.github_username === 'string' && decoded.github_username) ||
      ''
    const username = rawUser.trim().toLowerCase()
    const sub = typeof decoded.sub === 'string' ? decoded.sub.trim() : ''

    const aliases = Array.from(
      new Set([
        username ? `gh:${username}` : '',
        email ? `email:${email}` : '',
        sub ? `sub:${sub}` : '',
      ].filter(Boolean))
    )

    if (aliases.length === 0) return null

    const accountKey = username
      ? `gh:${username}`
      : email
      ? `email:${email}`
      : `sub:${sub}`

    return {
      accountKey,
      aliases,
      email: email || undefined,
      username: username || undefined,
    }
  } catch {
    return null
  }
}

function findOrCreateAccountRecord(
  records: AccountHistoryRecord[],
  identity: AccountIdentity
): AccountHistoryRecord {
  let record = records.find(
    (r) =>
      r.account_key === identity.accountKey ||
      r.aliases.some((alias) => identity.aliases.includes(alias))
  )

  if (!record) {
    record = {
      account_key: identity.accountKey,
      aliases: [...identity.aliases],
      notes: '',
      pinned_workspace_ids: [],
      entries: [],
      updated_at: new Date().toISOString(),
    }
    records.unshift(record)
  } else {
    record.aliases = Array.from(new Set([...record.aliases, ...identity.aliases]))
  }

  return record
}

export function accountMatchesOwner(
  ownerKey: string | undefined,
  ownerAliases: string[] | undefined,
  identity: AccountIdentity | null
): boolean {
  if (!identity) return !ownerKey
  if (!ownerKey) return false
  if (ownerKey === identity.accountKey || identity.aliases.includes(ownerKey)) return true
  if (ownerAliases?.some((a) => identity.aliases.includes(a))) return true
  return false
}

export function recordRepositoryAccess(params: {
  identity: AccountIdentity | null
  workspace: {
    id: string
    repository_name: string
    github_repository_url?: string | null
    language?: string | null
    state: string
    source_file_count?: number
  }
  action: HistoryActionType
  detail?: string
}) {
  const { identity, workspace, action, detail } = params
  if (!identity) return

  const records = loadAllAccounts()
  const record = findOrCreateAccountRecord(records, identity)
  const now = new Date().toISOString()

  let entry = record.entries.find((e) => e.workspace_id === workspace.id)
  if (!entry) {
    entry = {
      workspace_id: workspace.id,
      repository_name: workspace.repository_name,
      github_repository_url: workspace.github_repository_url ?? null,
      language: workspace.language ?? null,
      state: workspace.state,
      source_file_count: workspace.source_file_count || 0,
      last_action: action,
      last_detail: detail,
      first_accessed_at: now,
      last_accessed_at: now,
      access_count: 1,
      actions: [{ action, detail, at: now }],
    }
    record.entries.unshift(entry)
  } else {
    entry.repository_name = workspace.repository_name || entry.repository_name
    if (workspace.github_repository_url !== undefined) {
      entry.github_repository_url = workspace.github_repository_url
    }
    if (workspace.language) {
      entry.language = workspace.language
    }
    if (workspace.state) {
      entry.state = workspace.state
    }
    if (typeof workspace.source_file_count === 'number' && workspace.source_file_count > 0) {
      entry.source_file_count = workspace.source_file_count
    }

    const lastEvent = entry.actions[0]
    const withinTwoMinutes =
      lastEvent && Date.now() - new Date(lastEvent.at).getTime() < 2 * 60 * 1000
    const isDuplicateBurst =
      withinTwoMinutes &&
      lastEvent?.action === action &&
      (lastEvent?.detail || '') === (detail || '')

    if (!isDuplicateBurst) {
      entry.access_count = (entry.access_count || 0) + 1
      entry.actions = [{ action, detail, at: now }, ...(entry.actions || [])].slice(0, 20)
    }
    entry.last_action = action
    if (detail) entry.last_detail = detail
    entry.last_accessed_at = now
  }

  record.entries.sort(
    (a, b) => new Date(b.last_accessed_at).getTime() - new Date(a.last_accessed_at).getTime()
  )
  record.updated_at = now
  saveAllAccounts(records)
}

export function getAccountHistory(identity: AccountIdentity): AccountHistoryRecord {
  const records = loadAllAccounts()
  const existing = records.find(
    (r) =>
      r.account_key === identity.accountKey ||
      r.aliases.some((alias) => identity.aliases.includes(alias))
  )

  if (existing) {
    return {
      ...existing,
      entries: [...existing.entries].sort(
        (a, b) => new Date(b.last_accessed_at).getTime() - new Date(a.last_accessed_at).getTime()
      ),
    }
  }

  return {
    account_key: identity.accountKey,
    aliases: identity.aliases,
    notes: '',
    pinned_workspace_ids: [],
    entries: [],
    updated_at: new Date().toISOString(),
  }
}

export function updateAccountPreferences(
  identity: AccountIdentity,
  updates: { notes?: string; pinned_workspace_ids?: string[] }
): AccountHistoryRecord {
  const records = loadAllAccounts()
  const record = findOrCreateAccountRecord(records, identity)

  if (typeof updates.notes === 'string') {
    record.notes = updates.notes
  }
  if (Array.isArray(updates.pinned_workspace_ids)) {
    record.pinned_workspace_ids = Array.from(new Set(updates.pinned_workspace_ids.map(String)))
  }
  record.updated_at = new Date().toISOString()
  saveAllAccounts(records)
  return record
}

export function removeAccountHistoryEntry(
  identity: AccountIdentity,
  workspaceId: string
): AccountHistoryRecord {
  const records = loadAllAccounts()
  const record = findOrCreateAccountRecord(records, identity)
  record.entries = record.entries.filter((e) => e.workspace_id !== workspaceId)
  record.pinned_workspace_ids = record.pinned_workspace_ids.filter((id) => id !== workspaceId)
  record.updated_at = new Date().toISOString()
  saveAllAccounts(records)
  return record
}
