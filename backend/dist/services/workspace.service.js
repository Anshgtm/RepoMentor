"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.memoryWorkspaces = void 0;
exports.serializeWorkspace = serializeWorkspace;
exports.listWorkspaces = listWorkspaces;
exports.findWorkspace = findWorkspace;
exports.normalizeGithubUrl = normalizeGithubUrl;
exports.createWorkspace = createWorkspace;
exports.deleteWorkspace = deleteWorkspace;
exports.saveSource = saveSource;
exports.saveGuide = saveGuide;
exports.touchWorkspaceMetadata = touchWorkspaceMetadata;
const node_crypto_1 = require("node:crypto");
const Workspace_js_1 = require("../models/Workspace.js");
const database_js_1 = require("./database.js");
const persistence_service_js_1 = require("./persistence.service.js");
const account_history_service_js_1 = require("./account-history.service.js");
const WORKSPACE_STORE = 'workspaces.json';
exports.memoryWorkspaces = (0, persistence_service_js_1.readJsonStore)(WORKSPACE_STORE, []);
function persistMemoryWorkspaces() {
    (0, persistence_service_js_1.writeJsonStore)(WORKSPACE_STORE, exports.memoryWorkspaces);
}
function serializeWorkspace(item) {
    const sampleFiles = item.source_files || [];
    let detectedLanguage = item.language || null;
    if (!detectedLanguage && sampleFiles.length > 0) {
        const extCounts = {};
        for (const f of sampleFiles) {
            const ext = f.file_path ? f.file_path.split('.').pop()?.toLowerCase() : '';
            if (ext && ext.length <= 5)
                extCounts[ext] = (extCounts[ext] || 0) + 1;
        }
        const topExt = Object.entries(extCounts).sort((a, b) => b[1] - a[1])[0]?.[0];
        const extMap = {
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
        };
        if (topExt && extMap[topExt]) {
            detectedLanguage = extMap[topExt];
        }
    }
    if (!detectedLanguage && item.guide?.project_overview?.technology_stack?.bullets?.length) {
        const techs = item.guide.project_overview.technology_stack.bullets.join(' ').toLowerCase();
        if (techs.includes('typescript'))
            detectedLanguage = 'TypeScript';
        else if (techs.includes('javascript') || techs.includes('node'))
            detectedLanguage = 'JavaScript';
        else if (techs.includes('python'))
            detectedLanguage = 'Python';
        else if (techs.includes('rust'))
            detectedLanguage = 'Rust';
        else if (techs.includes('go'))
            detectedLanguage = 'Go';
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
    };
}
async function listWorkspaces(identity) {
    const all = (0, database_js_1.isDatabaseReady)()
        ? await Workspace_js_1.Workspace.find().sort({ updatedAt: -1 }).lean()
        : exports.memoryWorkspaces;
    if (identity) {
        const historyIds = new Set((0, account_history_service_js_1.getAccountHistory)(identity).entries.map((e) => e.workspace_id));
        return all
            .filter((item) => {
            const id = String(item._id || item.id);
            return (historyIds.has(id) ||
                (0, account_history_service_js_1.accountMatchesOwner)(item.owner_key, item.owner_aliases, identity));
        })
            .sort((a, b) => {
            const ta = new Date(a.last_accessed_at || a.updatedAt || a.createdAt || 0).getTime();
            const tb = new Date(b.last_accessed_at || b.updatedAt || b.createdAt || 0).getTime();
            return tb - ta;
        });
    }
    return all.filter((item) => !item.owner_key);
}
async function findWorkspace(id, mutable = false) {
    return (0, database_js_1.isDatabaseReady)()
        ? mutable
            ? Workspace_js_1.Workspace.findById(id)
            : Workspace_js_1.Workspace.findById(id).lean()
        : exports.memoryWorkspaces.find((item) => item.id === id);
}
function normalizeGithubUrl(url) {
    if (!url)
        return null;
    try {
        const parsed = new URL(url.trim());
        if (parsed.hostname.toLowerCase() !== 'github.com')
            return url.trim().toLowerCase();
        const [owner, repo] = parsed.pathname.split('/').filter(Boolean);
        if (!owner || !repo)
            return url.trim().toLowerCase();
        return `https://github.com/${owner.toLowerCase()}/${repo.replace(/\.git$/i, '').toLowerCase()}`;
    }
    catch {
        return url.trim().toLowerCase();
    }
}
async function createWorkspace(data, identity, preferredId) {
    const normalizedUrl = normalizeGithubUrl(data.github_repository_url);
    const now = new Date().toISOString();
    if (!(0, database_js_1.isDatabaseReady)() && preferredId) {
        const existingById = exports.memoryWorkspaces.find((item) => item.id === preferredId);
        if (existingById)
            return existingById;
    }
    if (normalizedUrl) {
        if ((0, database_js_1.isDatabaseReady)()) {
            const existing = await Workspace_js_1.Workspace.find({ github_repository_url: { $ne: null } }).sort({ updatedAt: -1 });
            const match = existing.find((item) => normalizeGithubUrl(item.github_repository_url) === normalizedUrl &&
                (0, account_history_service_js_1.accountMatchesOwner)(item.owner_key, item.owner_aliases, identity || null));
            if (match) {
                match.last_accessed_at = new Date();
                match.access_count = (match.access_count || 0) + 1;
                await match.save();
                return match;
            }
        }
        else {
            const match = exports.memoryWorkspaces.find((item) => normalizeGithubUrl(item.github_repository_url) === normalizedUrl &&
                (0, account_history_service_js_1.accountMatchesOwner)(item.owner_key, item.owner_aliases, identity || null));
            if (match) {
                match.last_accessed_at = now;
                match.updatedAt = now;
                match.access_count = (match.access_count || 0) + 1;
                persistMemoryWorkspaces();
                return match;
            }
        }
    }
    if ((0, database_js_1.isDatabaseReady)()) {
        return Workspace_js_1.Workspace.create({
            ...data,
            owner_key: identity?.accountKey,
            owner_aliases: identity?.aliases || [],
            last_accessed_at: new Date(),
            access_count: 1,
        });
    }
    const workspace = {
        id: preferredId || (0, node_crypto_1.randomUUID)(),
        ...data,
        state: 'draft',
        source_file_count: 0,
        owner_key: identity?.accountKey,
        owner_aliases: identity?.aliases,
        last_accessed_at: now,
        access_count: 1,
        createdAt: now,
        updatedAt: now,
    };
    exports.memoryWorkspaces.unshift(workspace);
    persistMemoryWorkspaces();
    return workspace;
}
async function deleteWorkspace(id) {
    if ((0, database_js_1.isDatabaseReady)()) {
        const deleted = await Workspace_js_1.Workspace.findByIdAndDelete(id);
        return Boolean(deleted);
    }
    const idx = exports.memoryWorkspaces.findIndex((item) => item.id === id);
    if (idx === -1)
        return false;
    exports.memoryWorkspaces.splice(idx, 1);
    persistMemoryWorkspaces();
    return true;
}
async function saveSource(workspace, files) {
    workspace.source_files = files;
    workspace.source_file_count = files.length;
    workspace.state = 'source_ready';
    workspace.updatedAt = new Date().toISOString();
    if ((0, database_js_1.isDatabaseReady)())
        await workspace.save();
    else
        persistMemoryWorkspaces();
}
async function saveGuide(workspace, guide) {
    workspace.guide = guide;
    workspace.state = 'guide_generated';
    workspace.updatedAt = new Date().toISOString();
    if ((0, database_js_1.isDatabaseReady)())
        await workspace.save();
    else
        persistMemoryWorkspaces();
}
async function touchWorkspaceMetadata(workspaceId, updates) {
    const item = await findWorkspace(workspaceId, true);
    if (!item)
        return null;
    const now = new Date().toISOString();
    let changed = false;
    if (updates.language && !item.language) {
        item.language = updates.language;
        changed = true;
    }
    if (typeof updates.source_file_count === 'number' &&
        updates.source_file_count > 0 &&
        (!item.source_file_count || updates.source_file_count > item.source_file_count)) {
        item.source_file_count = updates.source_file_count;
        changed = true;
    }
    if (updates.ownerIdentity && !item.owner_key) {
        item.owner_key = updates.ownerIdentity.accountKey;
        item.owner_aliases = updates.ownerIdentity.aliases;
        changed = true;
    }
    item.last_accessed_at = (0, database_js_1.isDatabaseReady)() ? new Date() : now;
    if (!(0, database_js_1.isDatabaseReady)())
        item.updatedAt = now;
    if ((0, database_js_1.isDatabaseReady)()) {
        if (changed || item.last_accessed_at)
            await item.save();
    }
    else {
        persistMemoryWorkspaces();
    }
    return item;
}
