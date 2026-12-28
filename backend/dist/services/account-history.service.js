"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.extractAccountIdentity = extractAccountIdentity;
exports.accountMatchesOwner = accountMatchesOwner;
exports.recordRepositoryAccess = recordRepositoryAccess;
exports.getAccountHistory = getAccountHistory;
exports.updateAccountPreferences = updateAccountPreferences;
exports.removeAccountHistoryEntry = removeAccountHistoryEntry;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_js_1 = require("../config/env.js");
const persistence_service_js_1 = require("./persistence.service.js");
const STORE_FILE = 'account_history.json';
function loadAllAccounts() {
    return (0, persistence_service_js_1.readJsonStore)(STORE_FILE, []);
}
function saveAllAccounts(records) {
    (0, persistence_service_js_1.writeJsonStore)(STORE_FILE, records);
}
function extractAccountIdentity(req) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer '))
        return null;
    const token = authHeader.slice(7).trim();
    if (!token)
        return null;
    try {
        const decoded = jsonwebtoken_1.default.verify(token, env_js_1.env.jwtSecret);
        const email = typeof decoded.email === 'string' ? decoded.email.trim().toLowerCase() : '';
        const rawUser = (typeof decoded.username === 'string' && decoded.username) ||
            (typeof decoded.github_username === 'string' && decoded.github_username) ||
            '';
        const username = rawUser.trim().toLowerCase();
        const sub = typeof decoded.sub === 'string' ? decoded.sub.trim() : '';
        const aliases = Array.from(new Set([
            username ? `gh:${username}` : '',
            email ? `email:${email}` : '',
            sub ? `sub:${sub}` : '',
        ].filter(Boolean)));
        if (aliases.length === 0)
            return null;
        const accountKey = username
            ? `gh:${username}`
            : email
                ? `email:${email}`
                : `sub:${sub}`;
        return {
            accountKey,
            aliases,
            email: email || undefined,
            username: username || undefined,
        };
    }
    catch {
        return null;
    }
}
function findOrCreateAccountRecord(records, identity) {
    let record = records.find((r) => r.account_key === identity.accountKey ||
        r.aliases.some((alias) => identity.aliases.includes(alias)));
    if (!record) {
        record = {
            account_key: identity.accountKey,
            aliases: [...identity.aliases],
            notes: '',
            pinned_workspace_ids: [],
            entries: [],
            updated_at: new Date().toISOString(),
        };
        records.unshift(record);
    }
    else {
        record.aliases = Array.from(new Set([...record.aliases, ...identity.aliases]));
    }
    return record;
}
function accountMatchesOwner(ownerKey, ownerAliases, identity) {
    if (!identity)
        return !ownerKey;
    if (!ownerKey)
        return false;
    if (ownerKey === identity.accountKey || identity.aliases.includes(ownerKey))
        return true;
    if (ownerAliases?.some((a) => identity.aliases.includes(a)))
        return true;
    return false;
}
function recordRepositoryAccess(params) {
    const { identity, workspace, action, detail } = params;
    if (!identity)
        return;
    const records = loadAllAccounts();
    const record = findOrCreateAccountRecord(records, identity);
    const now = new Date().toISOString();
    let entry = record.entries.find((e) => e.workspace_id === workspace.id);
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
        };
        record.entries.unshift(entry);
    }
    else {
        entry.repository_name = workspace.repository_name || entry.repository_name;
        if (workspace.github_repository_url !== undefined) {
            entry.github_repository_url = workspace.github_repository_url;
        }
        if (workspace.language) {
            entry.language = workspace.language;
        }
        if (workspace.state) {
            entry.state = workspace.state;
        }
        if (typeof workspace.source_file_count === 'number' && workspace.source_file_count > 0) {
            entry.source_file_count = workspace.source_file_count;
        }
        const lastEvent = entry.actions[0];
        const withinTwoMinutes = lastEvent && Date.now() - new Date(lastEvent.at).getTime() < 2 * 60 * 1000;
        const isDuplicateBurst = withinTwoMinutes &&
            lastEvent?.action === action &&
            (lastEvent?.detail || '') === (detail || '');
        if (!isDuplicateBurst) {
            entry.access_count = (entry.access_count || 0) + 1;
            entry.actions = [{ action, detail, at: now }, ...(entry.actions || [])].slice(0, 20);
        }
        entry.last_action = action;
        if (detail)
            entry.last_detail = detail;
        entry.last_accessed_at = now;
    }
    record.entries.sort((a, b) => new Date(b.last_accessed_at).getTime() - new Date(a.last_accessed_at).getTime());
    record.updated_at = now;
    saveAllAccounts(records);
}
function getAccountHistory(identity) {
    const records = loadAllAccounts();
    const existing = records.find((r) => r.account_key === identity.accountKey ||
        r.aliases.some((alias) => identity.aliases.includes(alias)));
    if (existing) {
        return {
            ...existing,
            entries: [...existing.entries].sort((a, b) => new Date(b.last_accessed_at).getTime() - new Date(a.last_accessed_at).getTime()),
        };
    }
    return {
        account_key: identity.accountKey,
        aliases: identity.aliases,
        notes: '',
        pinned_workspace_ids: [],
        entries: [],
        updated_at: new Date().toISOString(),
    };
}
function updateAccountPreferences(identity, updates) {
    const records = loadAllAccounts();
    const record = findOrCreateAccountRecord(records, identity);
    if (typeof updates.notes === 'string') {
        record.notes = updates.notes;
    }
    if (Array.isArray(updates.pinned_workspace_ids)) {
        record.pinned_workspace_ids = Array.from(new Set(updates.pinned_workspace_ids.map(String)));
    }
    record.updated_at = new Date().toISOString();
    saveAllAccounts(records);
    return record;
}
function removeAccountHistoryEntry(identity, workspaceId) {
    const records = loadAllAccounts();
    const record = findOrCreateAccountRecord(records, identity);
    record.entries = record.entries.filter((e) => e.workspace_id !== workspaceId);
    record.pinned_workspace_ids = record.pinned_workspace_ids.filter((id) => id !== workspaceId);
    record.updated_at = new Date().toISOString();
    saveAllAccounts(records);
    return record;
}
