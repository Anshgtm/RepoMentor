import { Router } from 'express'
import { identitySchema, sourceSchema } from '../validation/schemas.js'
import { buildGuide } from '../services/guide.service.js'
import { loadWebsiteUrl, queryRag, summarizeRag } from '../services/rag.service.js'
import {
  createWorkspace,
  deleteWorkspace,
  findWorkspace,
  listWorkspaces,
  saveGuide,
  saveSource,
  serializeWorkspace,
  touchWorkspaceMetadata,
} from '../services/workspace.service.js'
import {
  extractAccountIdentity,
  getAccountHistory,
  recordRepositoryAccess,
  removeAccountHistoryEntry,
  updateAccountPreferences,
} from '../services/account-history.service.js'
import type { SourceFile } from '../types/workspace.js'
import { summarizeGithubRepository } from '../services/github.service.js'
import { listGithubDirectory, readGithubFile } from '../services/github-browser.service.js'
import { githubRateLimitResponse } from '../services/integrations.js'

export function workspaceRoutes(emit: (event: string, payload: unknown) => void) {
  const router = Router()

  router.get('/account/history', async (req, res) => {
    const identity = extractAccountIdentity(req)
    if (!identity) {
      return res.status(401).json({ detail: 'Sign in required to access workspace history.' })
    }

    const record = getAccountHistory(identity)
    const ownedWorkspaces = await listWorkspaces(identity)
    const existingIds = new Set(record.entries.map((e) => e.workspace_id))

    const mergedEntries = [...record.entries]
    for (const ws of ownedWorkspaces) {
      const serialized = serializeWorkspace(ws)
      if (!existingIds.has(serialized.id)) {
        mergedEntries.push({
          workspace_id: serialized.id,
          repository_name: serialized.repository_name,
          github_repository_url: serialized.github_repository_url,
          language: serialized.language,
          state: serialized.state,
          source_file_count: serialized.source_file_count,
          last_action: 'opened',
          first_accessed_at: serialized.created_at || new Date().toISOString(),
          last_accessed_at: serialized.updated_at || new Date().toISOString(),
          access_count: 1,
          actions: [
            {
              action: 'opened',
              at: serialized.updated_at || new Date().toISOString(),
            },
          ],
        })
      }
    }

    mergedEntries.sort(
      (a, b) => new Date(b.last_accessed_at).getTime() - new Date(a.last_accessed_at).getTime()
    )

    res.json({
      account_key: record.account_key,
      notes: record.notes,
      pinned_workspace_ids: record.pinned_workspace_ids,
      history: mergedEntries,
    })
  })

  router.put('/account/preferences', (req, res) => {
    const identity = extractAccountIdentity(req)
    if (!identity) {
      return res.status(401).json({ detail: 'Sign in required to save workspace preferences.' })
    }
    const { notes, pinned_workspace_ids } = req.body || {}
    const updated = updateAccountPreferences(identity, { notes, pinned_workspace_ids })
    res.json({
      notes: updated.notes,
      pinned_workspace_ids: updated.pinned_workspace_ids,
      updated_at: updated.updated_at,
    })
  })

  router.delete('/account/history/:workspaceId', (req, res) => {
    const identity = extractAccountIdentity(req)
    if (!identity) {
      return res.status(401).json({ detail: 'Sign in required to modify workspace history.' })
    }
    const updated = removeAccountHistoryEntry(identity, req.params.workspaceId)
    res.json({
      ok: true,
      history: updated.entries,
      pinned_workspace_ids: updated.pinned_workspace_ids,
    })
  })

  router.get('/', async (req, res) => {
    const identity = extractAccountIdentity(req)
    res.json({ workspaces: (await listWorkspaces(identity)).map(serializeWorkspace) })
  })

  router.post('/', async (req, res) => {
    const parsed = identitySchema.safeParse(req.body)
    if (!parsed.success) return res.status(422).json({ detail: parsed.error.issues[0].message })

    const identity = extractAccountIdentity(req)
    const created = await createWorkspace(parsed.data, identity)
    const serialized = serializeWorkspace(created)

    recordRepositoryAccess({
      identity,
      workspace: serialized,
      action: 'created',
      detail: serialized.github_repository_url || 'Created workspace',
    })

    res.status(201).json(serialized)
  })

  router.get('/:id', async (req, res) => {
    const item = await findWorkspace(req.params.id)
    if (!item) return res.status(404).json({ detail: 'Workspace not found.' })

    const identity = extractAccountIdentity(req)
    const serialized = serializeWorkspace(item)
    if (identity) {
      await touchWorkspaceMetadata(serialized.id, { ownerIdentity: identity })
      recordRepositoryAccess({
        identity,
        workspace: serialized,
        action: 'opened',
      })
    }

    res.json(serialized)
  })

  router.delete('/:id', async (req, res) => {
    const identity = extractAccountIdentity(req)
    const removed = await deleteWorkspace(req.params.id)
    if (!removed) return res.status(404).json({ detail: 'Workspace not found.' })
    if (identity) {
      removeAccountHistoryEntry(identity, req.params.id)
    }
    emit('workspace.deleted', { id: req.params.id })
    res.json({ ok: true, id: req.params.id })
  })

  router.get('/:id/github-summary', async (req, res) => {
    const item = await findWorkspace(req.params.id)
    if (!item) return res.status(404).json({ detail: 'Workspace not found.' })

    const summary = await summarizeGithubRepository(item.github_repository_url)
    const identity = extractAccountIdentity(req)
    const detectedCount = summary?.analysis?.files_analyzed?.length || item.source_file_count || 0
    const detectedLang = summary?.language || item.language || null

    const updated = await touchWorkspaceMetadata(String(item._id || item.id), {
      language: detectedLang,
      source_file_count: detectedCount,
      ownerIdentity: identity,
    })

    if (identity) {
      const serialized = serializeWorkspace(updated || item)
      recordRepositoryAccess({
        identity,
        workspace: {
          ...serialized,
          language: detectedLang || serialized.language,
          source_file_count: detectedCount || serialized.source_file_count,
        },
        action: 'overview',
        detail: `${detectedCount} files analyzed`,
      })
    }

    res.json(summary)
  })

  router.get('/:id/github-directory', async (req, res) => {
    try {
      const item = await findWorkspace(req.params.id)
      if (!item) return res.status(404).json({ detail: 'Workspace not found.' })
      if (!item.github_repository_url) return res.status(409).json({ detail: 'A GitHub repository URL is required.' })
      const dirPath = typeof req.query.path === 'string' ? req.query.path : ''
      const result = await listGithubDirectory(item.github_repository_url, dirPath)

      const identity = extractAccountIdentity(req)
      if (identity) {
        recordRepositoryAccess({
          identity,
          workspace: serializeWorkspace(item),
          action: 'code_explorer',
          detail: dirPath ? `Browsed /${dirPath}` : 'Browsed repository root',
        })
      }

      res.json(result)
    } catch (error) {
      const detail = githubRateLimitResponse(error)
      res.status(detail ? 429 : 400).json({ detail: detail || (error instanceof Error ? error.message : 'Unable to load the GitHub directory.') })
    }
  })

  router.get('/:id/github-file', async (req, res) => {
    try {
      const item = await findWorkspace(req.params.id)
      if (!item) return res.status(404).json({ detail: 'Workspace not found.' })
      if (!item.github_repository_url) return res.status(409).json({ detail: 'A GitHub repository URL is required.' })
      const path = typeof req.query.path === 'string' ? req.query.path : ''
      if (!path) return res.status(422).json({ detail: 'A file path is required.' })
      const fileData = await readGithubFile(item.github_repository_url, path)

      const identity = extractAccountIdentity(req)
      if (identity) {
        recordRepositoryAccess({
          identity,
          workspace: serializeWorkspace(item),
          action: 'code_explorer',
          detail: `Viewed ${path}`,
        })
      }

      res.json(fileData)
    } catch (error) {
      const detail = githubRateLimitResponse(error)
      res.status(detail ? 429 : 400).json({ detail: detail || (error instanceof Error ? error.message : 'Unable to read the GitHub file.') })
    }
  })

  router.put('/:id/source-snapshot', async (req, res) => {
    const parsed = sourceSchema.safeParse(req.body)
    if (!parsed.success) return res.status(422).json({ detail: parsed.error.issues[0].message })
    const item = await findWorkspace(req.params.id, true)
    if (!item) return res.status(404).json({ detail: 'Workspace not found.' })
    await saveSource(item, parsed.data.files as SourceFile[])
    const result = serializeWorkspace(item)
    emit('workspace.updated', result)
    res.json(result)
  })

  router.post('/:id/guide', async (req, res) => {
    const item = await findWorkspace(req.params.id, true)
    if (!item) return res.status(404).json({ detail: 'Workspace not found.' })
    if (!item.source_files?.length) return res.status(409).json({ detail: 'Source material is required before generating a guide.' })
    await saveGuide(item, buildGuide(item))
    const serialized = serializeWorkspace(item)

    const identity = extractAccountIdentity(req)
    if (identity) {
      recordRepositoryAccess({
        identity,
        workspace: serialized,
        action: 'guide',
        detail: 'Generated contributor guide',
      })
    }

    emit('guide.generated', { id: req.params.id })
    res.status(201).json(serialized)
  })

  router.get('/:id/guide', async (req, res) => {
    const item = await findWorkspace(req.params.id)
    if (!item?.guide) return res.status(404).json({ detail: 'Current guide not found.' })
    res.json({
      repository: serializeWorkspace(item),
      source_snapshot: { file_count: item.source_file_count, accepted_at: item.updatedAt || new Date().toISOString() },
      guide: item.guide,
    })
  })

  router.post('/:id/rag/ask', async (req, res) => {
    try {
      let item = await findWorkspace(req.params.id, true)
      if (!item) {
        const repoName =
          typeof req.body?.repository_name === 'string' ? req.body.repository_name.trim() : ''
        const repoUrl =
          typeof req.body?.github_repository_url === 'string'
            ? req.body.github_repository_url.trim()
            : ''
        if (repoName || repoUrl) {
          item = await createWorkspace(
            {
              repository_name: repoName || 'Repository',
              github_repository_url: repoUrl || undefined,
            },
            extractAccountIdentity(req),
            req.params.id
          )
        }
      }
      if (!item) return res.status(404).json({ detail: 'Workspace not found.' })
      const query = typeof req.body?.query === 'string' ? req.body.query : ''
      if (!query.trim()) return res.status(422).json({ detail: 'A question or query is required.' })
      const answer = await queryRag(item, query.trim())

      const identity = extractAccountIdentity(req)
      if (identity) {
        recordRepositoryAccess({
          identity,
          workspace: serializeWorkspace(item),
          action: 'assistant',
          detail: query.trim().slice(0, 80),
        })
      }

      res.json(answer)
    } catch (error) {
      res.status(500).json({ detail: error instanceof Error ? error.message : 'RAG query failed.' })
    }
  })

  router.get('/:id/rag/summary', async (req, res) => {
    try {
      let item = await findWorkspace(req.params.id, true)
      if (!item) {
        const repoName =
          typeof req.query?.repository_name === 'string' ? req.query.repository_name.trim() : ''
        const repoUrl =
          typeof req.query?.github_repository_url === 'string'
            ? req.query.github_repository_url.trim()
            : ''
        if (repoName || repoUrl) {
          item = await createWorkspace(
            {
              repository_name: repoName || 'Repository',
              github_repository_url: repoUrl || undefined,
            },
            extractAccountIdentity(req),
            req.params.id
          )
        }
      }
      if (!item) return res.status(404).json({ detail: 'Workspace not found.' })
      const summary = await summarizeRag(item)

      const identity = extractAccountIdentity(req)
      if (identity) {
        recordRepositoryAccess({
          identity,
          workspace: serializeWorkspace(item),
          action: 'guide',
          detail: 'Generated 8-part beginner guide',
        })
      }

      res.json(summary)
    } catch (error) {
      res.status(500).json({ detail: error instanceof Error ? error.message : 'RAG summarization failed.' })
    }
  })

  router.post('/:id/rag/load-url', async (req, res) => {
    try {
      const url = typeof req.body?.url === 'string' ? req.body.url.trim() : ''
      if (!url) return res.status(422).json({ detail: 'A valid website URL is required.' })
      const result = await loadWebsiteUrl(url)
      res.json(result)
    } catch (error) {
      res.status(500).json({ detail: error instanceof Error ? error.message : 'Loading website URL failed.' })
    }
  })

  return router
}
