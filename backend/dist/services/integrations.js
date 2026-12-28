"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.jobQueue = exports.githubConfigured = exports.github = void 0;
exports.validateGithubConfiguration = validateGithubConfiguration;
exports.githubRateLimitResponse = githubRateLimitResponse;
const bullmq_1 = require("bullmq");
const env_js_1 = require("../config/env.js");
async function githubRequest(apiPath) {
    const headers = {
        Accept: 'application/vnd.github.v3+json',
        'User-Agent': 'RepoMentor-Architecture-Scanner',
    };
    if (env_js_1.env.githubToken) {
        headers.Authorization = `Bearer ${env_js_1.env.githubToken}`;
    }
    const response = await fetch(`https://api.github.com${apiPath}`, {
        headers,
        signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
        const headerMap = {};
        response.headers.forEach((value, key) => {
            headerMap[key.toLowerCase()] = value;
        });
        let message = `GitHub API request failed (${response.status})`;
        try {
            const errBody = (await response.json());
            if (errBody?.message)
                message = errBody.message;
        }
        catch {
            // Ignore non-JSON error body
        }
        const err = new Error(message);
        err.status = response.status;
        err.response = { headers: headerMap };
        throw err;
    }
    const data = (await response.json());
    return { data };
}
function encodePathSegments(filePath) {
    return filePath
        .split('/')
        .filter(Boolean)
        .map((s) => encodeURIComponent(s))
        .join('/');
}
exports.github = {
    repos: {
        get: ({ owner, repo }) => githubRequest(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`),
        getContent: ({ owner, repo, path, ref, }) => {
            const encoded = encodePathSegments(path);
            const suffix = ref ? `?ref=${encodeURIComponent(ref)}` : '';
            return githubRequest(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents${encoded ? `/${encoded}` : ''}${suffix}`);
        },
        getReadme: ({ owner, repo }) => githubRequest(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/readme`),
    },
    git: {
        getTree: ({ owner, repo, tree_sha, recursive, }) => {
            const qs = recursive ? `?recursive=${encodeURIComponent(recursive)}` : '';
            return githubRequest(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(tree_sha)}${qs}`);
        },
        getBlob: ({ owner, repo, file_sha, }) => githubRequest(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/blobs/${encodeURIComponent(file_sha)}`),
    },
};
exports.githubConfigured = Boolean(env_js_1.env.githubToken);
exports.jobQueue = env_js_1.env.redisUrl
    ? new bullmq_1.Queue('repository-guide-jobs', { connection: { url: env_js_1.env.redisUrl } })
    : null;
function validateGithubConfiguration() {
    if (!env_js_1.env.githubToken) {
        console.warn('GitHub integration is not configured. Set GITHUB_TOKEN in backend/.env to enable authenticated repository access.');
        return false;
    }
    return true;
}
function githubRateLimitResponse(error) {
    const headers = error?.response?.headers || {};
    const remaining = headers['x-ratelimit-remaining'];
    const reset = headers['x-ratelimit-reset'];
    const retryAfter = headers['retry-after'];
    const limited = error?.status === 403 ||
        error?.status === 429 ||
        remaining === '0' ||
        /rate limit/i.test(error?.message || '');
    if (!limited)
        return null;
    const resetText = reset
        ? ` Try again after ${new Date(Number(reset) * 1000).toLocaleTimeString()}.`
        : retryAfter
            ? ` Retry after ${retryAfter} seconds.`
            : '';
    return `GitHub API rate limit reached.${resetText} Configure GITHUB_TOKEN for authenticated requests.`;
}
