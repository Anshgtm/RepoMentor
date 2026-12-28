"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.workspaceRoutes = workspaceRoutes;
const express_1 = require("express");
const schemas_js_1 = require("../validation/schemas.js");
const guide_service_js_1 = require("../services/guide.service.js");
const rag_service_js_1 = require("../services/rag.service.js");
const workspace_service_js_1 = require("../services/workspace.service.js");
const account_history_service_js_1 = require("../services/account-history.service.js");
const github_service_js_1 = require("../services/github.service.js");
const github_browser_service_js_1 = require("../services/github-browser.service.js");
const integrations_js_1 = require("../services/integrations.js");
function workspaceRoutes(emit) {
    const router = (0, express_1.Router)();
    router.get('/account/history', async (req, res) => {
        const identity = (0, account_history_service_js_1.extractAccountIdentity)(req);
        if (!identity) {
            return res.status(401).json({ detail: 'Sign in required to access workspace history.' });
        }
        const record = (0, account_history_service_js_1.getAccountHistory)(identity);
        const ownedWorkspaces = await (0, workspace_service_js_1.listWorkspaces)(identity);
        const existingIds = new Set(record.entries.map((e) => e.workspace_id));
        const mergedEntries = [...record.entries];
        for (const ws of ownedWorkspaces) {
            const serialized = (0, workspace_service_js_1.serializeWorkspace)(ws);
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
                });
            }
        }
        mergedEntries.sort((a, b) => new Date(b.last_accessed_at).getTime() - new Date(a.last_accessed_at).getTime());
        res.json({
            account_key: record.account_key,
            notes: record.notes,
            pinned_workspace_ids: record.pinned_workspace_ids,
            history: mergedEntries,
        });
    });
    router.put('/account/preferences', (req, res) => {
        const identity = (0, account_history_service_js_1.extractAccountIdentity)(req);
        if (!identity) {
            return res.status(401).json({ detail: 'Sign in required to save workspace preferences.' });
        }
        const { notes, pinned_workspace_ids } = req.body || {};
        const updated = (0, account_history_service_js_1.updateAccountPreferences)(identity, { notes, pinned_workspace_ids });
        res.json({
            notes: updated.notes,
            pinned_workspace_ids: updated.pinned_workspace_ids,
            updated_at: updated.updated_at,
        });
    });
    router.delete('/account/history/:workspaceId', (req, res) => {
        const identity = (0, account_history_service_js_1.extractAccountIdentity)(req);
        if (!identity) {
            return res.status(401).json({ detail: 'Sign in required to modify workspace history.' });
        }
        const updated = (0, account_history_service_js_1.removeAccountHistoryEntry)(identity, req.params.workspaceId);
        res.json({
            ok: true,
            history: updated.entries,
            pinned_workspace_ids: updated.pinned_workspace_ids,
        });
    });
    router.get('/', async (req, res) => {
        const identity = (0, account_history_service_js_1.extractAccountIdentity)(req);
        res.json({ workspaces: (await (0, workspace_service_js_1.listWorkspaces)(identity)).map(workspace_service_js_1.serializeWorkspace) });
    });
    router.post('/', async (req, res) => {
        const parsed = schemas_js_1.identitySchema.safeParse(req.body);
        if (!parsed.success)
            return res.status(422).json({ detail: parsed.error.issues[0].message });
        const identity = (0, account_history_service_js_1.extractAccountIdentity)(req);
        const created = await (0, workspace_service_js_1.createWorkspace)(parsed.data, identity);
        const serialized = (0, workspace_service_js_1.serializeWorkspace)(created);
        (0, account_history_service_js_1.recordRepositoryAccess)({
            identity,
            workspace: serialized,
            action: 'created',
            detail: serialized.github_repository_url || 'Created workspace',
        });
        res.status(201).json(serialized);
    });
    router.get('/:id', async (req, res) => {
        const item = await (0, workspace_service_js_1.findWorkspace)(req.params.id);
        if (!item)
            return res.status(404).json({ detail: 'Workspace not found.' });
        const identity = (0, account_history_service_js_1.extractAccountIdentity)(req);
        const serialized = (0, workspace_service_js_1.serializeWorkspace)(item);
        if (identity) {
            await (0, workspace_service_js_1.touchWorkspaceMetadata)(serialized.id, { ownerIdentity: identity });
            (0, account_history_service_js_1.recordRepositoryAccess)({
                identity,
                workspace: serialized,
                action: 'opened',
            });
        }
        res.json(serialized);
    });
    router.delete('/:id', async (req, res) => {
        const identity = (0, account_history_service_js_1.extractAccountIdentity)(req);
        const removed = await (0, workspace_service_js_1.deleteWorkspace)(req.params.id);
        if (!removed)
            return res.status(404).json({ detail: 'Workspace not found.' });
        if (identity) {
            (0, account_history_service_js_1.removeAccountHistoryEntry)(identity, req.params.id);
        }
        emit('workspace.deleted', { id: req.params.id });
        res.json({ ok: true, id: req.params.id });
    });
    router.get('/:id/github-summary', async (req, res) => {
        const item = await (0, workspace_service_js_1.findWorkspace)(req.params.id);
        if (!item)
            return res.status(404).json({ detail: 'Workspace not found.' });
        const summary = await (0, github_service_js_1.summarizeGithubRepository)(item.github_repository_url);
        const identity = (0, account_history_service_js_1.extractAccountIdentity)(req);
        const detectedCount = summary?.analysis?.files_analyzed?.length || item.source_file_count || 0;
        const detectedLang = summary?.language || item.language || null;
        const updated = await (0, workspace_service_js_1.touchWorkspaceMetadata)(String(item._id || item.id), {
            language: detectedLang,
            source_file_count: detectedCount,
            ownerIdentity: identity,
        });
        if (identity) {
            const serialized = (0, workspace_service_js_1.serializeWorkspace)(updated || item);
            (0, account_history_service_js_1.recordRepositoryAccess)({
                identity,
                workspace: {
                    ...serialized,
                    language: detectedLang || serialized.language,
                    source_file_count: detectedCount || serialized.source_file_count,
                },
                action: 'overview',
                detail: `${detectedCount} files analyzed`,
            });
        }
        res.json(summary);
    });
    router.get('/:id/github-directory', async (req, res) => {
        try {
            const item = await (0, workspace_service_js_1.findWorkspace)(req.params.id);
            if (!item)
                return res.status(404).json({ detail: 'Workspace not found.' });
            if (!item.github_repository_url)
                return res.status(409).json({ detail: 'A GitHub repository URL is required.' });
            const dirPath = typeof req.query.path === 'string' ? req.query.path : '';
            const result = await (0, github_browser_service_js_1.listGithubDirectory)(item.github_repository_url, dirPath);
            const identity = (0, account_history_service_js_1.extractAccountIdentity)(req);
            if (identity) {
                (0, account_history_service_js_1.recordRepositoryAccess)({
                    identity,
                    workspace: (0, workspace_service_js_1.serializeWorkspace)(item),
                    action: 'code_explorer',
                    detail: dirPath ? `Browsed /${dirPath}` : 'Browsed repository root',
                });
            }
            res.json(result);
        }
        catch (error) {
            const detail = (0, integrations_js_1.githubRateLimitResponse)(error);
            res.status(detail ? 429 : 400).json({ detail: detail || (error instanceof Error ? error.message : 'Unable to load the GitHub directory.') });
        }
    });
    router.get('/:id/github-file', async (req, res) => {
        try {
            const item = await (0, workspace_service_js_1.findWorkspace)(req.params.id);
            if (!item)
                return res.status(404).json({ detail: 'Workspace not found.' });
            if (!item.github_repository_url)
                return res.status(409).json({ detail: 'A GitHub repository URL is required.' });
            const path = typeof req.query.path === 'string' ? req.query.path : '';
            if (!path)
                return res.status(422).json({ detail: 'A file path is required.' });
            const fileData = await (0, github_browser_service_js_1.readGithubFile)(item.github_repository_url, path);
            const identity = (0, account_history_service_js_1.extractAccountIdentity)(req);
            if (identity) {
                (0, account_history_service_js_1.recordRepositoryAccess)({
                    identity,
                    workspace: (0, workspace_service_js_1.serializeWorkspace)(item),
                    action: 'code_explorer',
                    detail: `Viewed ${path}`,
                });
            }
            res.json(fileData);
        }
        catch (error) {
            const detail = (0, integrations_js_1.githubRateLimitResponse)(error);
            res.status(detail ? 429 : 400).json({ detail: detail || (error instanceof Error ? error.message : 'Unable to read the GitHub file.') });
        }
    });
    router.put('/:id/source-snapshot', async (req, res) => {
        const parsed = schemas_js_1.sourceSchema.safeParse(req.body);
        if (!parsed.success)
            return res.status(422).json({ detail: parsed.error.issues[0].message });
        const item = await (0, workspace_service_js_1.findWorkspace)(req.params.id, true);
        if (!item)
            return res.status(404).json({ detail: 'Workspace not found.' });
        await (0, workspace_service_js_1.saveSource)(item, parsed.data.files);
        const result = (0, workspace_service_js_1.serializeWorkspace)(item);
        emit('workspace.updated', result);
        res.json(result);
    });
    router.post('/:id/guide', async (req, res) => {
        const item = await (0, workspace_service_js_1.findWorkspace)(req.params.id, true);
        if (!item)
            return res.status(404).json({ detail: 'Workspace not found.' });
        if (!item.source_files?.length)
            return res.status(409).json({ detail: 'Source material is required before generating a guide.' });
        await (0, workspace_service_js_1.saveGuide)(item, (0, guide_service_js_1.buildGuide)(item));
        const serialized = (0, workspace_service_js_1.serializeWorkspace)(item);
        const identity = (0, account_history_service_js_1.extractAccountIdentity)(req);
        if (identity) {
            (0, account_history_service_js_1.recordRepositoryAccess)({
                identity,
                workspace: serialized,
                action: 'guide',
                detail: 'Generated contributor guide',
            });
        }
        emit('guide.generated', { id: req.params.id });
        res.status(201).json(serialized);
    });
    router.get('/:id/guide', async (req, res) => {
        const item = await (0, workspace_service_js_1.findWorkspace)(req.params.id);
        if (!item?.guide)
            return res.status(404).json({ detail: 'Current guide not found.' });
        res.json({
            repository: (0, workspace_service_js_1.serializeWorkspace)(item),
            source_snapshot: { file_count: item.source_file_count, accepted_at: item.updatedAt || new Date().toISOString() },
            guide: item.guide,
        });
    });
    router.post('/:id/rag/ask', async (req, res) => {
        try {
            let item = await (0, workspace_service_js_1.findWorkspace)(req.params.id, true);
            if (!item) {
                const repoName = typeof req.body?.repository_name === 'string' ? req.body.repository_name.trim() : '';
                const repoUrl = typeof req.body?.github_repository_url === 'string'
                    ? req.body.github_repository_url.trim()
                    : '';
                if (repoName || repoUrl) {
                    item = await (0, workspace_service_js_1.createWorkspace)({
                        repository_name: repoName || 'Repository',
                        github_repository_url: repoUrl || undefined,
                    }, (0, account_history_service_js_1.extractAccountIdentity)(req), req.params.id);
                }
            }
            if (!item)
                return res.status(404).json({ detail: 'Workspace not found.' });
            const query = typeof req.body?.query === 'string' ? req.body.query : '';
            if (!query.trim())
                return res.status(422).json({ detail: 'A question or query is required.' });
            const answer = await (0, rag_service_js_1.queryRag)(item, query.trim());
            const identity = (0, account_history_service_js_1.extractAccountIdentity)(req);
            if (identity) {
                (0, account_history_service_js_1.recordRepositoryAccess)({
                    identity,
                    workspace: (0, workspace_service_js_1.serializeWorkspace)(item),
                    action: 'assistant',
                    detail: query.trim().slice(0, 80),
                });
            }
            res.json(answer);
        }
        catch (error) {
            res.status(500).json({ detail: error instanceof Error ? error.message : 'RAG query failed.' });
        }
    });
    router.get('/:id/rag/summary', async (req, res) => {
        try {
            let item = await (0, workspace_service_js_1.findWorkspace)(req.params.id, true);
            if (!item) {
                const repoName = typeof req.query?.repository_name === 'string' ? req.query.repository_name.trim() : '';
                const repoUrl = typeof req.query?.github_repository_url === 'string'
                    ? req.query.github_repository_url.trim()
                    : '';
                if (repoName || repoUrl) {
                    item = await (0, workspace_service_js_1.createWorkspace)({
                        repository_name: repoName || 'Repository',
                        github_repository_url: repoUrl || undefined,
                    }, (0, account_history_service_js_1.extractAccountIdentity)(req), req.params.id);
                }
            }
            if (!item)
                return res.status(404).json({ detail: 'Workspace not found.' });
            const summary = await (0, rag_service_js_1.summarizeRag)(item);
            const identity = (0, account_history_service_js_1.extractAccountIdentity)(req);
            if (identity) {
                (0, account_history_service_js_1.recordRepositoryAccess)({
                    identity,
                    workspace: (0, workspace_service_js_1.serializeWorkspace)(item),
                    action: 'guide',
                    detail: 'Generated 8-part beginner guide',
                });
            }
            res.json(summary);
        }
        catch (error) {
            res.status(500).json({ detail: error instanceof Error ? error.message : 'RAG summarization failed.' });
        }
    });
    router.post('/:id/rag/load-url', async (req, res) => {
        try {
            const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
            if (!url)
                return res.status(422).json({ detail: 'A valid website URL is required.' });
            const result = await (0, rag_service_js_1.loadWebsiteUrl)(url);
            res.json(result);
        }
        catch (error) {
            res.status(500).json({ detail: error instanceof Error ? error.message : 'Loading website URL failed.' });
        }
    });
    return router;
}
