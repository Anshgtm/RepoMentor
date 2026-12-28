"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.checkRagHealth = checkRagHealth;
exports.queryRag = queryRag;
exports.summarizeRag = summarizeRag;
exports.loadWebsiteUrl = loadWebsiteUrl;
exports.simplifyOverviewWithRag = simplifyOverviewWithRag;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const node_child_process_1 = require("node:child_process");
const github_service_js_1 = require("./github.service.js");
const github_browser_service_js_1 = require("./github-browser.service.js");
const DEFAULT_LOCAL_RAG_URL = 'http://127.0.0.1:8001';
const GROQ_API_URL = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';
const FALLBACK_GROQ_MODEL = 'llama-3.3-70b-versatile';
function readEnvValue(filePath, key) {
    try {
        if (!node_fs_1.default.existsSync(filePath))
            return undefined;
        const lines = node_fs_1.default.readFileSync(filePath, 'utf8').split(/\r?\n/);
        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith('#'))
                continue;
            const eq = trimmed.indexOf('=');
            if (eq === -1)
                continue;
            const k = trimmed.slice(0, eq).trim();
            if (k !== key)
                continue;
            return trimmed
                .slice(eq + 1)
                .trim()
                .replace(/^["']|["']$/g, '');
        }
    }
    catch {
        // Ignore unreadable .env
    }
    return undefined;
}
function resolveGroqConfig() {
    const rootDir = findRepoRoot();
    const apiKey = process.env.GROQ_API_KEY?.trim() ||
        readEnvValue(node_path_1.default.join(rootDir, 'rag_service', '.env'), 'GROQ_API_KEY') ||
        readEnvValue(node_path_1.default.join(rootDir, 'backend', '.env'), 'GROQ_API_KEY');
    const model = process.env.GROQ_MODEL?.trim() ||
        readEnvValue(node_path_1.default.join(rootDir, 'rag_service', '.env'), 'GROQ_MODEL') ||
        DEFAULT_GROQ_MODEL;
    return { apiKey, model };
}
async function callGroqChat(prompt, systemPrompt, maxTokens = 2200) {
    const { apiKey, model } = resolveGroqConfig();
    if (!apiKey)
        return null;
    const modelsToTry = model === FALLBACK_GROQ_MODEL ? [model] : [model, FALLBACK_GROQ_MODEL];
    for (const candidateModel of modelsToTry) {
        try {
            const res = await fetch(GROQ_API_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${apiKey}`,
                },
                body: JSON.stringify({
                    model: candidateModel,
                    messages: [
                        ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
                        { role: 'user', content: prompt },
                    ],
                    temperature: 0.25,
                    max_tokens: maxTokens,
                }),
                signal: AbortSignal.timeout(18000),
            });
            if (!res.ok)
                continue;
            const data = (await res.json());
            const content = data?.choices?.[0]?.message?.content?.trim();
            if (content) {
                return { text: content, model: data.model || candidateModel };
            }
        }
        catch {
            // Try next Groq model
        }
    }
    return null;
}
function parseJsonFromLlm(raw) {
    try {
        const stripped = raw
            .trim()
            .replace(/^```(?:json)?\s*/i, '')
            .replace(/\s*```$/i, '');
        const match = stripped.match(/\{[\s\S]*\}/);
        if (!match)
            return null;
        return JSON.parse(match[0]);
    }
    catch {
        return null;
    }
}
function cleanPlainString(val) {
    return String(val ?? '')
        .replace(/^[\s*•\-]+/, '')
        .replace(/^(?:step\s*\d+\s*[:.)\-–—]*|\d+\s*[.)\-–—]+)\s*/i, '')
        .replace(/[*_`#]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}
function getRagServiceUrl() {
    return (process.env.RAG_SERVICE_URL || DEFAULT_LOCAL_RAG_URL).replace(/\/+$/, '');
}
function getRagTimeoutMs(remoteMs, localMs) {
    return process.env.RAG_SERVICE_URL || process.env.VERCEL ? remoteMs : localMs;
}
async function checkRagHealth() {
    const baseUrl = getRagServiceUrl();
    const urlConfigured = Boolean(process.env.RAG_SERVICE_URL);
    try {
        const res = await fetch(`${baseUrl}/health`, {
            method: 'GET',
            signal: AbortSignal.timeout(getRagTimeoutMs(10000, 1500)),
        });
        if (res.ok) {
            const details = (await res.json());
            return { reachable: true, url_configured: urlConfigured, details };
        }
        return {
            reachable: false,
            url_configured: urlConfigured,
            error: `HTTP ${res.status}`,
        };
    }
    catch (err) {
        return {
            reachable: false,
            url_configured: urlConfigured,
            error: err instanceof Error ? err.message : 'Unable to reach RAG service',
        };
    }
}
const groqGuideCache = new Map();
/**
 * Gather rich multi-source context (Code + GitHub API + README + AST + Manifests)
 */
async function compileRepositoryContext(workspace) {
    const files = [];
    // 1. Existing local source files if user saved any
    if (workspace.source_files?.length) {
        for (const f of workspace.source_files) {
            if (f.file_path && f.file_content) {
                files.push({ file_path: f.file_path, file_content: f.file_content });
            }
        }
    }
    let githubSummary = null;
    // 2. Query GitHub summary & full analyzed source files (cached, 0 extra REST calls after initial summary)
    if (workspace.github_repository_url) {
        try {
            const timeoutPromise = new Promise((_, reject) => setTimeout(() => reject(new Error('GitHub summary timeout')), 15000));
            githubSummary = (await Promise.race([
                (0, github_service_js_1.summarizeGithubRepository)(workspace.github_repository_url),
                timeoutPromise,
            ]));
        }
        catch {
            // Continue with best-effort analysis
        }
        try {
            const analyzedFiles = await (0, github_service_js_1.getAnalyzedRepositoryFiles)(workspace.github_repository_url);
            for (const af of analyzedFiles) {
                if (!files.some((f) => f.file_path === af.file_path)) {
                    files.push(af);
                }
            }
        }
        catch {
            // Fall back to fetching a few key files if needed
            const topTargets = ['package.json', 'README.md', 'server.ts', 'main.py'];
            await Promise.allSettled(topTargets.map(async (targetPath) => {
                if (files.some((f) => f.file_path === targetPath))
                    return;
                try {
                    const ghFile = await (0, github_browser_service_js_1.readGithubFile)(workspace.github_repository_url, targetPath);
                    if (ghFile?.content && ghFile.status === 'ready') {
                        files.push({ file_path: targetPath, file_content: ghFile.content });
                    }
                }
                catch { }
            }));
        }
    }
    // 3. If README excerpt exists in GitHub summary, ensure it is available as a document
    if (githubSummary?.readme_excerpt && !files.some((f) => f.file_path.toLowerCase().includes('readme'))) {
        files.push({
            file_path: 'README.md',
            file_content: `# ${workspace.repository_name}\n\n${githubSummary.project_description || ''}\n\n${githubSummary.readme_excerpt}`,
        });
    }
    // 4. Ingest generated guide if present
    if (workspace.guide) {
        files.push({
            file_path: 'CONTRIBUTOR_GUIDE.md',
            file_content: `# Contributor Guide for ${workspace.repository_name}\n\n${JSON.stringify(workspace.guide, null, 2)}`,
        });
    }
    // Cap total file payload size so serverless function body stays well below Vercel's 4.5 MB limit
    const MAX_TOTAL_BYTES = 2_800_000;
    const boundedFiles = [];
    let runningBytes = 0;
    for (const f of files) {
        const content = f.file_content.length > 180_000 ? f.file_content.slice(0, 180_000) : f.file_content;
        const entryBytes = Buffer.byteLength(f.file_path, 'utf8') + Buffer.byteLength(content, 'utf8');
        if (runningBytes + entryBytes > MAX_TOTAL_BYTES)
            continue;
        boundedFiles.push({ file_path: f.file_path, file_content: content });
        runningBytes += entryBytes;
    }
    return {
        repository_name: workspace.repository_name,
        github_repository_url: workspace.github_repository_url,
        github_summary: githubSummary,
        structured_overview: githubSummary?.structured_overview,
        project_overview: githubSummary?.project_overview,
        analysis: githubSummary?.analysis,
        readme: githubSummary?.readme_excerpt || '',
        files: boundedFiles,
    };
}
/**
 * Send query to Python RAG service with seamless fallback
 */
async function queryRag(workspace, query) {
    const context = await compileRepositoryContext(workspace);
    const payload = {
        ...context,
        query,
    };
    try {
        const res = await fetch(`${getRagServiceUrl()}/query`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(getRagTimeoutMs(25000, 1500)),
        });
        if (res.ok) {
            return (await res.json());
        }
        if (process.env.RAG_SERVICE_URL) {
            console.warn(`RAG service /query returned HTTP ${res.status}`);
        }
    }
    catch (err) {
        if (process.env.RAG_SERVICE_URL) {
            console.warn('RAG service /query request failed:', err instanceof Error ? err.message : err);
        }
    }
    // Try direct Groq LLM answer grounded in top-ranked repository files first
    const groqAnswer = await buildGroqQueryResponse(workspace, context, query);
    if (groqAnswer)
        return groqAnswer;
    try {
        return (await executePythonRagDirectly('query', payload));
    }
    catch {
        return buildNodeFallbackQueryResponse(workspace, context, query);
    }
}
/**
 * Send summarization request to Python RAG service or Groq LLM directly
 */
async function summarizeRag(workspace) {
    const context = await compileRepositoryContext(workspace);
    const payload = {
        ...context,
    };
    const groqGuide = await buildGroqGuideSummary(workspace, context);
    if (groqGuide) {
        return groqGuide;
    }
    try {
        const res = await fetch(`${getRagServiceUrl()}/summarize`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(getRagTimeoutMs(25000, 1500)),
        });
        if (res.ok) {
            return (await res.json());
        }
        if (process.env.RAG_SERVICE_URL) {
            console.warn(`RAG service /summarize returned HTTP ${res.status}`);
        }
    }
    catch (err) {
        if (process.env.RAG_SERVICE_URL) {
            console.warn('RAG service /summarize request failed:', err instanceof Error ? err.message : err);
        }
    }
    try {
        return (await executePythonRagDirectly('summarize', payload));
    }
    catch {
        return buildNodeFallbackSummaryResponse(workspace, context);
    }
}
/**
 * Load external documentation or website URL into LangChain vector store
 */
async function loadWebsiteUrl(url) {
    const payload = { url };
    try {
        const res = await fetch(`${getRagServiceUrl()}/load-url`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(getRagTimeoutMs(15000, 6000)),
        });
        if (res.ok) {
            return await res.json();
        }
        if (process.env.RAG_SERVICE_URL) {
            console.warn(`RAG service /load-url returned HTTP ${res.status}`);
        }
    }
    catch (err) {
        if (process.env.RAG_SERVICE_URL) {
            console.warn('RAG service /load-url request failed:', err instanceof Error ? err.message : err);
        }
        // Service not reachable via HTTP; invoke Python RAG engine directly
    }
    return executePythonRagDirectly('load_url', payload);
}
/**
 * Simplify repository overview using Python RAG + Groq GPT-OSS 120B when configured
 */
async function simplifyOverviewWithRag(payload) {
    const fileSnippets = (payload.files || [])
        .slice(0, 10)
        .map((f) => `- ${f.file_path}: ${f.file_content.slice(0, 400).replace(/\n/g, ' ')}`)
        .join('\n');
    const analysis = (payload.analysis || {});
    const overviewPrompt = `Explain the GitHub repository "${payload.repository_name}" in the SIMPLEST possible plain English so a complete beginner can understand it immediately.
Avoid technical jargon, raw HTTP method strings, or complex wording.

Repository metadata:
- Description: ${payload.description || ''}
- Primary language: ${payload.language || ''}
- Technologies: ${(analysis.technologies || []).join(', ')}
- Entry points: ${(analysis.entry_points || []).join(', ')}
- Routes count: ${(analysis.routes_and_endpoints || []).length}
- Data models: ${(analysis.data_models || []).join(', ')}

README excerpt:
${(payload.readme || '').slice(0, 3000)}

Key source file excerpts:
${fileSnippets}

Return ONLY valid JSON with these exact keys (no markdown fences, no asterisks, no backticks, no step prefixes like "Step 1:" or "1.", just clean plain-English sentences):
{
  "what_it_does": "2 simple, friendly sentences explaining what this project does for a user.",
  "problem_it_solves": "1-2 simple sentences explaining what problem it solves.",
  "who_it_is_for": "1-2 simple sentences explaining who benefits from this project.",
  "how_it_works_steps": [
    "Plain English sentence for the first step",
    "Plain English sentence for the second step",
    "Plain English sentence for the third step",
    "Plain English sentence for the fourth step"
  ],
  "key_features": [
    "Simple feature 1",
    "Simple feature 2",
    "Simple feature 3",
    "Simple feature 4"
  ]
}`;
    const directGroq = await callGroqChat(overviewPrompt, 'You are RepoMentor. Output ONLY valid JSON. Use the simplest, clearest everyday English with zero jargon or markdown symbols.', 1400);
    if (directGroq) {
        const parsed = parseJsonFromLlm(directGroq.text);
        if (parsed && parsed.what_it_does) {
            return {
                ok: true,
                model: directGroq.model,
                overview: {
                    what_it_does: cleanPlainString(parsed.what_it_does),
                    problem_it_solves: parsed.problem_it_solves ? cleanPlainString(parsed.problem_it_solves) : undefined,
                    who_it_is_for: parsed.who_it_is_for ? cleanPlainString(parsed.who_it_is_for) : undefined,
                    how_it_works_steps: Array.isArray(parsed.how_it_works_steps)
                        ? parsed.how_it_works_steps.map(cleanPlainString).filter(Boolean)
                        : undefined,
                    key_features: Array.isArray(parsed.key_features)
                        ? parsed.key_features.map(cleanPlainString).filter(Boolean)
                        : undefined,
                },
            };
        }
    }
    try {
        const res = await fetch(`${getRagServiceUrl()}/simplify-overview`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(getRagTimeoutMs(10000, 1500)),
        });
        if (res.ok)
            return (await res.json());
        if (process.env.RAG_SERVICE_URL) {
            console.warn(`RAG service /simplify-overview returned HTTP ${res.status}`);
        }
    }
    catch (err) {
        if (process.env.RAG_SERVICE_URL) {
            console.warn('RAG service /simplify-overview request failed:', err instanceof Error ? err.message : err);
        }
    }
    try {
        return (await executePythonRagDirectly('simplify_overview', payload));
    }
    catch {
        return { ok: false };
    }
}
/**
 * Resolve root repository folder containing 'rag_service'
 */
function findRepoRoot() {
    const candidates = [
        process.cwd(),
        node_path_1.default.resolve(process.cwd(), '..'),
        node_path_1.default.resolve(__dirname, '../../..'),
        node_path_1.default.resolve(__dirname, '../../../..'),
    ];
    for (const candidate of candidates) {
        if (node_fs_1.default.existsSync(node_path_1.default.join(candidate, 'rag_service', 'rag_engine.py'))) {
            return candidate;
        }
    }
    return process.cwd();
}
/**
 * Direct Python subprocess execution ensuring 100% reliable intelligence output
 */
function executePythonRagDirectly(action, payload) {
    return new Promise((resolve, reject) => {
        const rootDir = findRepoRoot();
        const enginePath = node_path_1.default.join(rootDir, 'rag_service', 'rag_engine.py');
        const py = (0, node_child_process_1.spawn)('python', [enginePath], {
            cwd: rootDir,
            stdio: ['pipe', 'pipe', 'pipe'],
        });
        let stdout = '';
        let stderr = '';
        py.stdout.on('data', (d) => {
            stdout += d.toString();
        });
        py.stderr.on('data', (d) => {
            stderr += d.toString();
        });
        py.on('close', (code) => {
            if (code === 0 && stdout.trim()) {
                try {
                    resolve(JSON.parse(stdout.trim()));
                }
                catch {
                    reject(new Error(`Failed to parse Python RAG output: ${stdout}`));
                }
            }
            else {
                reject(new Error(`Python RAG execution failed (code ${code}): ${stderr || stdout}`));
            }
        });
        py.stdin.write(JSON.stringify({ action, payload }));
        py.stdin.end();
    });
}
async function buildGroqQueryResponse(workspace, context, query) {
    const { apiKey } = resolveGroqConfig();
    if (!apiKey)
        return null;
    const terms = query
        .toLowerCase()
        .split(/[^a-z0-9_]+/)
        .filter((t) => t.length > 2);
    const ranked = context.files
        .map((file) => {
        const hay = `${file.file_path}\n${file.file_content}`.toLowerCase();
        const pathHits = terms.reduce((acc, term) => acc + (file.file_path.toLowerCase().includes(term) ? 2 : 0), 0);
        const contentHits = terms.reduce((acc, term) => acc + (hay.includes(term) ? 1 : 0), 0);
        return { file, score: pathHits + contentHits };
    })
        .sort((a, b) => b.score - a.score);
    const topFiles = ranked.slice(0, 5).map((r) => r.file);
    const snippets = topFiles
        .map((f) => `[${f.file_path}]:\n${f.file_content.slice(0, 2200)}`)
        .join('\n\n');
    const sources = topFiles.slice(0, 4).map((file, idx) => {
        const lines = file.file_content.split('\n');
        return {
            file_path: file.file_path,
            start_line: 1,
            end_line: Math.min(lines.length, 40),
            relevance_score: Math.max(1, ranked[idx]?.score || 1),
            preview: lines.slice(0, 10).join('\n'),
        };
    });
    const prompt = `User Question: ${query}
Repository: ${workspace.repository_name}
Description: ${context.github_summary?.description || ''}
Relevant Code & Docs:
${snippets}

Answer ONLY what the user asked using clear, plain English grounded in the repository files above.`;
    const res = await callGroqChat(prompt, 'You are RepoMentor, a clear coding mentor. Answer accurately in plain English grounded strictly in the repository context provided.', 1600);
    if (!res)
        return null;
    return {
        answer: res.text,
        simplest_explanation: '',
        sources,
        model_mode: 'teacher_llm_rag',
        query,
    };
}
async function buildGroqGuideSummary(workspace, context) {
    const cacheKey = `${workspace.id}:${workspace.github_repository_url || ''}:${context.files.length}`;
    const cached = groqGuideCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
        return cached.value;
    }
    const summary = context.github_summary;
    const analysis = (context.analysis || summary?.analysis || {});
    const techList = Array.isArray(analysis.technologies) ? analysis.technologies : [];
    const entryPoints = Array.isArray(analysis.entry_points) ? analysis.entry_points : [];
    const routes = Array.isArray(analysis.routes_and_endpoints) ? analysis.routes_and_endpoints : [];
    const manifests = Array.isArray(analysis.dependency_manifests) ? analysis.dependency_manifests : [];
    const dirGroups = Array.isArray(analysis.directory_groups) ? analysis.directory_groups : [];
    const fileList = context.files.map((f) => f.file_path).slice(0, 60);
    const keyExcerpts = context.files
        .filter((f) => /readme|package\.json|requirements\.txt|pyproject\.toml|docker-compose|main\.|app\.|server\.|index\./i.test(f.file_path))
        .slice(0, 8)
        .map((f) => `--- ${f.file_path} ---\n${f.file_content.slice(0, 1200)}`)
        .join('\n\n');
    const prompt = `Create a complete, beginner-friendly guided repository walkthrough for "${workspace.repository_name}".
Use clear everyday English grounded strictly in the real repository files below. Never invent files, commands, or libraries.

Repository URL: ${workspace.github_repository_url || 'Local repository'}
GitHub Description: ${summary?.description || ''}
Primary Language: ${summary?.language || workspace.language || ''}
Detected Technologies: ${techList.join(', ')}
Entry Points: ${entryPoints.join(', ')}
Dependency Manifests: ${manifests.join(', ')}
Directory Groups: ${dirGroups.map((g) => `${g.directory}/ (${g.count} files): ${g.role}`).join(' | ')}
Sample Indexed Files: ${fileList.join(', ')}
README & Config Excerpts:
${(context.readme || '').slice(0, 2200)}
${keyExcerpts}

Return ONLY valid JSON (no markdown fences) with these exact keys:
{
  "what_is_this_project": "2 clear, beginner-friendly sentences explaining what this project builds and does.",
  "problem_it_solves": "1-2 simple sentences explaining the problem it solves.",
  "who_is_it_for": "1-2 simple sentences describing who should use or study it.",
  "technologies_used": [
    { "name": "Tech name", "reason": "Why it is used in this repo in 1 short sentence" }
  ],
  "main_features": [
    "Concise capability 1",
    "Concise capability 2",
    "Concise capability 3",
    "Concise capability 4"
  ],
  "folder_explanations": [
    { "path": "actual folder or file path", "responsibility": "What lives here and what it does in plain English" }
  ],
  "how_parts_work_together": [
    { "step": 1, "title": "Short stage title", "explanation": "Plain-English explanation citing real modules" }
  ],
  "how_to_run_locally": [
    { "step": 1, "command": "actual command from repo", "explanation": "What this step does" }
  ]
}`;
    const groqRes = await callGroqChat(prompt, 'You are RepoMentor. Produce strictly valid JSON using only facts grounded in the provided repository structure, manifests, and code. No markdown asterisks or raw backticks inside values.', 2600);
    if (!groqRes)
        return null;
    const parsed = parseJsonFromLlm(groqRes.text);
    if (!parsed || !parsed.what_is_this_project)
        return null;
    const cleanedTech = Array.isArray(parsed.technologies_used)
        ? parsed.technologies_used
            .filter((t) => t?.name)
            .map((t) => ({ name: cleanPlainString(t.name), reason: cleanPlainString(t.reason) }))
        : techList.map((name) => ({ name, reason: 'Detected in repository dependencies.' }));
    const cleanedParts = Array.isArray(parsed.how_parts_work_together)
        ? parsed.how_parts_work_together.map((p, idx) => ({
            step: Number(p?.step) || idx + 1,
            title: cleanPlainString(p?.title || `Stage ${idx + 1}`),
            explanation: cleanPlainString(p?.explanation || ''),
        }))
        : [];
    const result = {
        title: `Beginner Guide to ${workspace.repository_name}`,
        headline: cleanPlainString(parsed.what_is_this_project),
        what_is_this_project: cleanPlainString(parsed.what_is_this_project),
        problem_it_solves: cleanPlainString(parsed.problem_it_solves),
        who_is_it_for: cleanPlainString(parsed.who_is_it_for),
        target_audience: cleanPlainString(parsed.who_is_it_for),
        technologies_used: cleanedTech,
        main_features: Array.isArray(parsed.main_features)
            ? parsed.main_features.map(cleanPlainString).filter(Boolean)
            : [],
        folder_explanations: Array.isArray(parsed.folder_explanations)
            ? parsed.folder_explanations
                .filter((f) => f?.path)
                .map((f) => ({ path: String(f.path).trim(), responsibility: cleanPlainString(f.responsibility) }))
            : [],
        how_parts_work_together: cleanedParts,
        how_to_run_locally: Array.isArray(parsed.how_to_run_locally)
            ? parsed.how_to_run_locally
                .filter((s) => s?.command || s?.explanation)
                .map((s, idx) => ({
                step: Number(s?.step) || idx + 1,
                command: String(s?.command || '').trim(),
                explanation: cleanPlainString(s?.explanation || ''),
            }))
            : [],
        tech_stack: cleanedTech.map((t) => t.name),
        entry_points: entryPoints,
        core_parts: [
            ...(entryPoints.length
                ? [{ name: 'Entry Points', explanation: `Starts in ${entryPoints.slice(0, 3).join(', ')}.` }]
                : []),
            ...(routes.length
                ? [{ name: 'API Routes', explanation: `Exposes ${routes.length} detected route handlers.` }]
                : []),
            {
                name: 'Indexed Source Files',
                explanation: `${context.files.length} source files analyzed in ${workspace.repository_name}.`,
            },
        ],
        how_data_flows: cleanedParts.map((p) => p.explanation),
        total_files_indexed: context.files.length,
        free_guarantee: `Synthesized by RepoMentor via Groq (${groqRes.model}) grounded in repository files.`,
    };
    groqGuideCache.set(cacheKey, { expiresAt: Date.now() + 10 * 60 * 1000, value: result });
    return result;
}
function buildNodeFallbackQueryResponse(workspace, context, query) {
    const terms = query
        .toLowerCase()
        .split(/[^a-z0-9_]+/)
        .filter((t) => t.length > 2);
    const ranked = context.files
        .map((file) => {
        const hay = `${file.file_path}\n${file.file_content}`.toLowerCase();
        const hits = terms.reduce((acc, term) => acc + (hay.includes(term) ? 1 : 0), 0);
        return { file, hits };
    })
        .sort((a, b) => b.hits - a.hits);
    const topMatches = ranked.filter((r) => r.hits > 0).slice(0, 3);
    const sources = topMatches.map(({ file, hits }) => {
        const lines = file.file_content.split('\n');
        return {
            file_path: file.file_path,
            start_line: 1,
            end_line: Math.min(lines.length, 40),
            relevance_score: hits,
            preview: lines.slice(0, 12).join('\n'),
        };
    });
    const overview = (context.project_overview || context.github_summary?.project_overview);
    const analysis = (context.analysis || context.github_summary?.analysis);
    let answer = '';
    if (topMatches.length > 0) {
        const primary = topMatches[0].file;
        const snippetLines = primary.file_content
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean)
            .slice(0, 6)
            .join('\n');
        answer = `In **${workspace.repository_name}**, the most relevant implementation for your question is in \`${primary.file_path}\`${topMatches.length > 1
            ? ` (alongside ${topMatches
                .slice(1)
                .map((m) => `\`${m.file.file_path}\``)
                .join(', ')})`
            : ''}.\n\n\`\`\`\n${snippetLines}\n\`\`\``;
    }
    else if (overview?.what_the_project_is?.content) {
        answer = `${overview.what_the_project_is.content}${analysis?.entry_points?.length
            ? `\n\nMain entry points: ${analysis.entry_points.map((e) => `\`${e}\``).join(', ')}.`
            : ''}`;
    }
    else {
        answer = `${workspace.repository_name} has ${context.files.length} indexed source files available for inspection.`;
    }
    return {
        answer,
        simplest_explanation: '',
        sources,
        model_mode: 'teacher_local_rag',
        query,
    };
}
function buildNodeFallbackSummaryResponse(workspace, context) {
    const summary = context.github_summary;
    const analysis = (context.analysis || summary?.analysis || {});
    const overview = (context.project_overview || summary?.project_overview || {});
    const techStack = Array.isArray(analysis.technologies) ? analysis.technologies : [];
    const entryPoints = Array.isArray(analysis.entry_points) ? analysis.entry_points : [];
    const routes = Array.isArray(analysis.routes_and_endpoints)
        ? analysis.routes_and_endpoints
        : [];
    return {
        title: `Beginner Guide to ${workspace.repository_name}`,
        headline: overview?.what_the_project_is?.content ||
            summary?.project_description ||
            `${workspace.repository_name} repository overview.`,
        problem_it_solves: overview?.problem_it_solves?.content,
        target_audience: overview?.target_users?.content,
        tech_stack: techStack,
        entry_points: entryPoints,
        core_parts: [
            ...(entryPoints.length
                ? [{ name: 'Entry Points', explanation: `Starts in ${entryPoints.slice(0, 3).join(', ')}.` }]
                : []),
            ...(routes.length
                ? [{ name: 'API Routes', explanation: `Exposes ${routes.length} detected route handlers.` }]
                : []),
            {
                name: 'Indexed Source Files',
                explanation: `${context.files.length} source files analyzed in ${workspace.repository_name}.`,
            },
        ],
        how_data_flows: Array.isArray(summary?.structured_overview?.how_it_works?.steps)
            ? summary.structured_overview.how_it_works.steps
            : ['User requests enter the application entry point and pass through core modules.'],
        total_files_indexed: context.files.length,
        free_guarantee: 'Grounded in static repository analysis.',
    };
}
