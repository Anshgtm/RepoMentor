"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.GITHUB_CACHE_MS = void 0;
exports.getRepoMetadata = getRepoMetadata;
exports.getRepoTree = getRepoTree;
exports.fetchRawGithubFile = fetchRawGithubFile;
exports.mapWithConcurrency = mapWithConcurrency;
const env_js_1 = require("../config/env.js");
const integrations_js_1 = require("./integrations.js");
exports.GITHUB_CACHE_MS = 30 * 60 * 1000;
const repoMetaCache = new Map();
const inFlightMeta = new Map();
const repoTreeCache = new Map();
const inFlightTrees = new Map();
async function getRepoMetadata(owner, repo) {
    const key = `${owner}/${repo}`.toLowerCase();
    const cached = repoMetaCache.get(key);
    if (cached && cached.expiresAt > Date.now())
        return cached.value;
    const existing = inFlightMeta.get(key);
    if (existing)
        return existing;
    const promise = (async () => {
        try {
            const { data } = await integrations_js_1.github.repos.get({ owner, repo });
            const meta = {
                owner,
                repo,
                default_branch: data.default_branch,
                html_url: data.html_url,
                description: data.description,
                language: data.language,
                stargazers_count: data.stargazers_count,
                forks_count: data.forks_count,
                open_issues_count: data.open_issues_count,
            };
            repoMetaCache.set(key, { expiresAt: Date.now() + exports.GITHUB_CACHE_MS, value: meta });
            return meta;
        }
        catch (error) {
            if (cached && (0, integrations_js_1.githubRateLimitResponse)(error)) {
                return cached.value;
            }
            throw error;
        }
        finally {
            inFlightMeta.delete(key);
        }
    })();
    inFlightMeta.set(key, promise);
    return promise;
}
async function getRepoTree(owner, repo, branch) {
    const key = `${owner}/${repo}:${branch}`.toLowerCase();
    const cached = repoTreeCache.get(key);
    if (cached && cached.expiresAt > Date.now())
        return cached.value;
    const existing = inFlightTrees.get(key);
    if (existing)
        return existing;
    const promise = (async () => {
        try {
            const response = await integrations_js_1.github.git.getTree({ owner, repo, tree_sha: branch, recursive: '1' });
            const result = {
                tree: Array.isArray(response.data?.tree) ? response.data.tree : [],
                truncated: Boolean(response.data?.truncated),
            };
            repoTreeCache.set(key, { expiresAt: Date.now() + exports.GITHUB_CACHE_MS, value: result });
            return result;
        }
        catch (error) {
            if (cached && (0, integrations_js_1.githubRateLimitResponse)(error)) {
                return cached.value;
            }
            throw error;
        }
        finally {
            inFlightTrees.delete(key);
        }
    })();
    inFlightTrees.set(key, promise);
    return promise;
}
/**
 * Fetch file contents from raw.githubusercontent.com, which does not count
 * against the GitHub REST API rate limit.
 */
async function fetchRawGithubFile(owner, repo, branch, filePath, maxBytes) {
    const encodedPath = filePath
        .split('/')
        .filter(Boolean)
        .map((segment) => encodeURIComponent(segment))
        .join('/');
    const url = `https://raw.githubusercontent.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/${encodeURIComponent(branch)}/${encodedPath}`;
    const headers = {
        'User-Agent': 'RepoMentor',
    };
    if (integrations_js_1.githubConfigured && env_js_1.env.githubToken) {
        headers.Authorization = `Bearer ${env_js_1.env.githubToken}`;
    }
    try {
        const response = await fetch(url, {
            headers,
            signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) {
            return { ok: false, status: response.status };
        }
        const contentLength = Number(response.headers.get('content-length') || 0);
        if (maxBytes && contentLength > maxBytes) {
            return { ok: true, oversized: true, size: contentLength };
        }
        const arrayBuffer = await response.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        if (maxBytes && buffer.length > maxBytes) {
            return { ok: true, oversized: true, size: buffer.length };
        }
        return { ok: true, buffer, size: buffer.length };
    }
    catch {
        return { ok: false, status: 0 };
    }
}
async function mapWithConcurrency(items, limit, worker) {
    const results = new Array(items.length);
    let index = 0;
    async function runWorker() {
        while (index < items.length) {
            const current = index++;
            results[current] = await worker(items[current]);
        }
    }
    const workers = Array.from({ length: Math.min(limit, items.length) }, () => runWorker());
    await Promise.all(workers);
    return results;
}
