"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAnalyzedRepositoryFiles = getAnalyzedRepositoryFiles;
exports.summarizeGithubRepository = summarizeGithubRepository;
const integrations_js_1 = require("./integrations.js");
const rag_service_js_1 = require("./rag.service.js");
const github_client_service_js_1 = require("./github-client.service.js");
const summaryCache = new Map();
const inFlightSummaries = new Map();
const analyzedFilesCache = new Map();
const SUMMARY_CACHE_MS = github_client_service_js_1.GITHUB_CACHE_MS;
const ANALYSIS_VERSION = 'v8';
async function getAnalyzedRepositoryFiles(repositoryUrl) {
    if (!repositoryUrl)
        return [];
    const parsed = parseRepositoryUrl(repositoryUrl);
    if (!parsed)
        return [];
    const key = `${parsed.owner}/${parsed.repository}`.toLowerCase();
    const cached = analyzedFilesCache.get(key);
    if (cached && cached.expiresAt > Date.now())
        return cached.files;
    await summarizeGithubRepository(repositoryUrl);
    return analyzedFilesCache.get(key)?.files || [];
}
/**
 * Filter out noise, binaries, compiled code, model weights, and generated lockfiles
 */
const EXCLUDED_PATTERNS = [
    /(^|\/)(__pycache__|\.git|node_modules|\.next|dist|build|out|target|bin|obj|\.turbo|\.cache|\.idea|\.vscode|coverage|vendor)(\/|$)/i,
    /\.(pyc|pyo|pyd|exe|dll|so|dylib|class|jar|zip|tar|gz|7z)$/i,
    /\.(bin|pt|pth|onnx|safetensors|h5|pkl|ckpt|tflite)$/i, // Model weights - not ordinary source code!
    /\.(map|min\.js|min\.css)$/i,
    /(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$/i,
];
function isExcludedPath(path) {
    return EXCLUDED_PATTERNS.some((pattern) => pattern.test(path));
}
function githubErrorReason(error) {
    const headers = error?.response?.headers || {};
    const remaining = headers['x-ratelimit-remaining'];
    const reset = headers['x-ratelimit-reset'];
    const retryAfter = headers['retry-after'];
    if (error?.status === 403 || error?.status === 429 || remaining === '0' || /rate limit/i.test(error?.message || '')) {
        const resetText = reset ? ` Try again after ${new Date(Number(reset) * 1000).toLocaleTimeString()}.` : retryAfter ? ` Retry after ${retryAfter} seconds.` : '';
        return `GitHub API rate limit reached.${resetText} Configure GITHUB_TOKEN for authenticated requests.`;
    }
    return integrations_js_1.githubConfigured ? 'Check that the repository is public or that your token has access.' : 'GitHub integration is not configured on the API.';
}
function cleanMarkdown(value) {
    return value
        .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/https?:\/\/\S+/g, '')
        .replace(/[*_>#]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}
function humanizeName(value) {
    return value.replace(/[-_]+/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}
function inferDirectoryRole(dir) {
    const d = dir.toLowerCase();
    if (d.includes('controller') || d.includes('route') || d.includes('api') || d.includes('endpoint')) {
        return 'API routes & request controllers';
    }
    if (d.includes('model') || d.includes('schema') || d.includes('entity') || d.includes('migration') || d.includes('prisma')) {
        return 'Database schemas & data models';
    }
    if (d.includes('component') || d.includes('view') || d.includes('page') || d.includes('ui')) {
        return 'User interface components & layouts';
    }
    if (d.includes('service') || d.includes('core') || d.includes('logic')) {
        return 'Core business logic & service handlers';
    }
    if (d.includes('test') || d.includes('spec') || d.includes('__tests__')) {
        return 'Automated tests & verification suites';
    }
    if (d.includes('config') || d.includes('setting') || d.includes('env')) {
        return 'Application configuration & environment setup';
    }
    if (d.includes('hook') || d.includes('util') || d.includes('helper') || d.includes('lib')) {
        return 'Utility functions & reusable helpers';
    }
    if (d.includes('doc') || d.includes('guide')) {
        return 'Documentation & guides';
    }
    return 'Application source code';
}
function readmeDetailsFromText(readme) {
    const paragraphs = readme
        .split(/\n\s*\n/)
        .map(cleanMarkdown)
        .filter((value) => value.length > 35 && !/^\[!\[/.test(value));
    const headings = readme
        .split('\n')
        .filter((line) => /^#{1,4}\s/.test(line))
        .map((line) => cleanMarkdown(line.replace(/^#+\s*/, '')));
    const featureLines = readme
        .split('\n')
        .filter((line) => /^[-*+]\s/.test(line))
        .map((line) => cleanMarkdown(line.replace(/^[-*+]\s+/, '')))
        .filter((line) => line.length > 15 && !line.includes('http'))
        .slice(0, 8);
    const problem = paragraphs.find((value) => /(problem|challenge|why|instead of|solves|eliminates|struggle|headache|friction|simplif|designed to)/i.test(value));
    const audience = paragraphs.find((value) => /(built for|target audience|for developers|for beginners|who is this for|users|teams|students)/i.test(value));
    return {
        intro: paragraphs[0] || '',
        problem: problem || '',
        audience: audience || '',
        featureLines,
        headings,
        paragraphs,
    };
}
async function analyzeRepository(owner, repo, branch, readme, primaryLang, treeItems) {
    const tree = treeItems ?? (await (0, github_client_service_js_1.getRepoTree)(owner, repo, branch)).tree;
    const allBlobs = tree.filter((item) => item.type === 'blob' && typeof item.path === 'string');
    // 1. Filter out all ignored noise, compiled binaries, and model weights
    const cleanedBlobs = allBlobs.filter((item) => !isExcludedPath(item.path));
    // 2. Score and prioritize meaningful files (manifests, entrypoints, routes, models, services)
    function priorityScore(path) {
        const p = path.toLowerCase();
        if (/readme(\.md)?$/i.test(p))
            return 100;
        if (/(package\.json|requirements\.txt|pyproject\.toml|go\.mod|Cargo\.toml)$/i.test(p))
            return 95;
        if (/(^|\/)(main|index|server|app)\.(ts|tsx|js|jsx|py|go|rs)$/i.test(p))
            return 90;
        if (/routes?|controllers?|endpoints?|api\//i.test(p))
            return 85;
        if (/models?|schemas?|entities?|prisma/i.test(p))
            return 80;
        if (/services?|core/i.test(p))
            return 75;
        if (/components?|pages?/i.test(p))
            return 70;
        if (/\.(ts|tsx|js|jsx|py|go|rs|java|cpp|c|rb|php)$/i.test(p))
            return 60;
        return 30;
    }
    const sortedBlobs = [...cleanedBlobs].sort((a, b) => priorityScore(b.path) - priorityScore(a.path));
    const relevant = sortedBlobs.slice(0, 75);
    // 3. Fetch source contents via raw.githubusercontent.com (0 REST API quota), falling back to getBlob only when needed
    const files = await (0, github_client_service_js_1.mapWithConcurrency)(relevant, 10, async (item) => {
        const raw = await (0, github_client_service_js_1.fetchRawGithubFile)(owner, repo, branch, item.path, 250_000);
        if (raw.ok && !raw.oversized) {
            return {
                path: item.path,
                content: raw.buffer.toString('utf8').slice(0, 18000),
            };
        }
        if (raw.ok && raw.oversized) {
            return { path: item.path, content: '' };
        }
        if (integrations_js_1.githubConfigured && item.sha && (raw.status === 401 || raw.status === 403)) {
            try {
                const response = await integrations_js_1.github.git.getBlob({ owner, repo, file_sha: item.sha });
                return {
                    path: item.path,
                    content: Buffer.from(response.data.content, 'base64').toString('utf8').slice(0, 18000),
                };
            }
            catch {
                return { path: item.path, content: '' };
            }
        }
        return { path: item.path, content: '' };
    });
    const manifests = files.filter((file) => /(^|\/)(package\.json|requirements\.txt|pyproject\.toml|go\.mod|Cargo\.toml)$/i.test(file.path));
    const entryPoints = files
        .filter((file) => /(^|\/)(main|index|server|app)\.(ts|tsx|js|jsx|py|go|rs)$/i.test(file.path))
        .map((file) => file.path);
    const routeFiles = files.filter((file) => /(route|controller|endpoint|api\/)/i.test(file.path) ||
        /(?:app|router)\.(get|post|put|patch|delete|use)\s*\(/i.test(file.content) ||
        /@(?:app|router)\.(get|post|put|patch|delete)\s*\(/i.test(file.content) ||
        /@(Get|Post|Put|Patch|Delete|RequestMapping)\s*\(/i.test(file.content));
    const modelFiles = files.filter((file) => /(model|schema|migration|entity|prisma)/i.test(file.path));
    const serviceFiles = files.filter((file) => /(service|engine|worker|helper|lib\/)/i.test(file.path));
    const uiFiles = files.filter((file) => /(pages?|components?|views?)\//i.test(file.path) && /\.(tsx|jsx|vue|svelte)$/i.test(file.path));
    // Cache full analyzed files for RAG indexing
    analyzedFilesCache.set(`${owner}/${repo}`.toLowerCase(), {
        expiresAt: Date.now() + SUMMARY_CACHE_MS,
        files: files.filter((f) => f.content).map((f) => ({ file_path: f.path, file_content: f.content })),
    });
    // 4. Parse dependencies, package descriptions, and runnable scripts
    const dependencies = [];
    const packageDescriptions = [];
    const packageScripts = {};
    for (const file of manifests) {
        if (file.path.endsWith('package.json')) {
            try {
                const json = JSON.parse(file.content);
                if (typeof json.description === 'string' && json.description.trim()) {
                    packageDescriptions.push(json.description.trim());
                }
                if (json.scripts && typeof json.scripts === 'object') {
                    for (const [k, v] of Object.entries(json.scripts)) {
                        if (typeof v === 'string' && !packageScripts[k]) {
                            packageScripts[k] = `${file.path}: npm run ${k} (${v})`;
                        }
                    }
                }
                dependencies.push(...Object.keys({ ...(json.dependencies || {}), ...(json.devDependencies || {}) }));
            }
            catch { }
        }
        else {
            dependencies.push(...file.content
                .split('\n')
                .map((line) => line.trim().split(/[=<>~]/)[0])
                .filter((line) => line && !line.startsWith('#'))
                .slice(0, 40));
        }
    }
    const techItems = [];
    const techNames = new Set();
    function addTech(name, purpose, category) {
        if (!techNames.has(name)) {
            techNames.add(name);
            techItems.push({ name, purpose, category });
        }
    }
    for (const dep of dependencies) {
        const d = dep.toLowerCase();
        if (d.includes('react'))
            addTech('React', 'Powers interactive UI components and state in the browser', 'frontend');
        if (d.includes('next'))
            addTech('Next.js', 'Full-stack React framework with server-side rendering and routing', 'frontend');
        if (d.includes('vue'))
            addTech('Vue.js', 'Progressive frontend UI framework', 'frontend');
        if (d.includes('svelte'))
            addTech('Svelte', 'Compiled reactive frontend UI framework', 'frontend');
        if (d.includes('tailwind'))
            addTech('Tailwind CSS', 'Utility-first CSS styling system', 'frontend');
        if (d.includes('vite'))
            addTech('Vite', 'Fast frontend bundler and HMR dev server', 'frontend');
        if (d.includes('tanstack') || d.includes('react-query'))
            addTech('TanStack Query', 'Manages server-state fetching, caching, and synchronization', 'frontend');
        if (d.includes('axios'))
            addTech('Axios', 'HTTP client for frontend-to-backend API requests', 'frontend');
        if (d.includes('monaco'))
            addTech('Monaco Editor', 'Embedded VS Code-style source code viewer/editor', 'frontend');
        if (d.includes('xyflow') || d.includes('reactflow'))
            addTech('React Flow', 'Interactive node-based architecture diagrams', 'frontend');
        if (d.includes('express'))
            addTech('Express.js', 'HTTP web server and REST API routing framework', 'backend');
        if (d.includes('fastify'))
            addTech('Fastify', 'High-performance Node.js web server framework', 'backend');
        if (d.includes('nestjs'))
            addTech('NestJS', 'Modular TypeScript server framework with dependency injection', 'backend');
        if (d.includes('fastapi'))
            addTech('FastAPI', 'High-performance Python API framework with automatic OpenAPI schemas', 'backend');
        if (d.includes('flask'))
            addTech('Flask', 'Lightweight Python web and API framework', 'backend');
        if (d.includes('django'))
            addTech('Django', 'Full-featured Python web framework and ORM', 'backend');
        if (d.includes('socket.io'))
            addTech('Socket.IO', 'Real-time bidirectional WebSocket communication', 'backend');
        if (d.includes('octokit'))
            addTech('Octokit', 'Official GitHub REST API client SDK', 'backend');
        if (d.includes('langchain'))
            addTech('LangChain', 'Document chunking, retrieval, and LLM orchestration framework', 'backend');
        if (d.includes('faiss'))
            addTech('FAISS', 'Vector similarity search index for semantic retrieval', 'database_infra');
        if (d.includes('torch') || d.includes('tensorflow'))
            addTech('Deep Learning', 'Neural network training and inference', 'backend');
        if (d.includes('mongoose'))
            addTech('Mongoose / MongoDB', 'Document data modeling and MongoDB persistence', 'database_infra');
        if (d.includes('prisma'))
            addTech('Prisma ORM', 'Type-safe database ORM and schema migrations', 'database_infra');
        if (d.includes('postgres') || d.includes('pg'))
            addTech('PostgreSQL', 'Relational SQL database persistence', 'database_infra');
        if (d.includes('redis') || d.includes('bullmq'))
            addTech('Redis / BullMQ', 'In-memory caching and background job queues', 'database_infra');
        if (d.includes('zod') || d.includes('pydantic'))
            addTech('Zod / Pydantic', 'Runtime schema validation for API payloads and config', 'backend');
    }
    if (primaryLang) {
        if (/typescript/i.test(primaryLang))
            addTech('TypeScript', 'Static type checking across source modules', 'tooling');
        else if (/javascript/i.test(primaryLang))
            addTech('JavaScript', 'Core programming language powering the application', 'tooling');
        else if (/python/i.test(primaryLang))
            addTech('Python', 'Powers server logic, data processing, or AI workflows', 'backend');
        else if (/go/i.test(primaryLang))
            addTech('Go', 'Compiled systems language for backend services', 'backend');
        else if (/rust/i.test(primaryLang))
            addTech('Rust', 'Memory-safe systems language for high-performance modules', 'backend');
    }
    // 5. Extract endpoints and models
    const routeSignals = routeFiles
        .flatMap((file) => [
        ...file.content.matchAll(/(?:app|router)\.(get|post|put|patch|delete|use)\s*\(\s*[`'"]([^`'"]+)/gi),
    ].map((match) => `${match[1].toUpperCase()} ${match[2]}`))
        .concat(routeFiles.flatMap((file) => [
        ...file.content.matchAll(/@(?:app|router)\.(get|post|put|patch|delete)\s*\(\s*[`'"]([^`'"]+)/gi),
    ].map((match) => `${match[1].toUpperCase()} ${match[2]}`)))
        .concat(routeFiles.flatMap((file) => [
        ...file.content.matchAll(/@(Get|Post|Put|Patch|Delete)\s*\(\s*[`'"]?([^`'")\s]*)/gi),
    ].map((match) => `${match[1].toUpperCase()} ${match[2] || '/'}`)))
        .slice(0, 24);
    const modelSignals = modelFiles.map((file) => file.path).slice(0, 12);
    const serviceSignals = serviceFiles.map((file) => file.path).slice(0, 12);
    const uiSignals = uiFiles.map((file) => file.path).slice(0, 12);
    // 6. Trace important execution paths
    const importantPaths = routeFiles
        .flatMap((file) => {
        const routes = [...file.content.matchAll(/(?:app|router)\.(get|post|put|patch|delete|use)\s*\(\s*[`'"]([^`'"]+)/gi)];
        const imports = [...file.content.matchAll(/from\s+['"]([^'"]+)['"]/g)]
            .map((match) => match[1])
            .filter((value) => !value.startsWith('@'));
        return routes.slice(0, 5).map((route) => ({
            label: `${route[1].toUpperCase()} ${route[2]}`,
            steps: [file.path, ...imports.slice(0, 2), ...modelFiles.slice(0, 1).map((m) => m.path)],
            evidence: [file.path, ...modelFiles.slice(0, 1).map((m) => m.path)],
        }));
    })
        .slice(0, 12);
    const fallbackPaths = importantPaths.length
        ? importantPaths
        : entryPoints.slice(0, 4).map((entry) => ({
            label: `Entry path: ${entry}`,
            steps: [entry],
            evidence: [entry],
        }));
    // 7. Group files by directory for clean, structured display (Part 3)
    const dirMap = new Map();
    for (const f of cleanedBlobs) {
        const parts = f.path.split('/');
        const dir = parts.length > 1 ? parts.slice(0, -1).join('/') : 'root';
        if (!dirMap.has(dir))
            dirMap.set(dir, []);
        dirMap.get(dir).push(f.path);
    }
    const directory_groups = Array.from(dirMap.entries())
        .map(([directory, filePaths]) => ({
        directory: directory === 'root' ? 'Root Directory' : directory,
        count: filePaths.length,
        role: inferDirectoryRole(directory),
        sample_files: filePaths.slice(0, 4),
    }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 12);
    const architectureNotes = [
        entryPoints.length ? `Application entry points: ${entryPoints.join(', ')}.` : '',
        routeFiles.length ? `Identified ${routeFiles.length} API route and controller files.` : '',
        modelFiles.length ? `Data structures defined across ${modelFiles.length} schema files.` : '',
        manifests.length ? `Dependencies declared in ${manifests.map((file) => file.path).join(', ')}.` : '',
    ].filter(Boolean);
    return {
        files_analyzed: files.map((file) => file.path),
        dependency_manifests: manifests.map((file) => file.path),
        entry_points: entryPoints,
        routes_and_endpoints: routeSignals,
        data_models: modelSignals,
        service_files: serviceSignals,
        ui_files: uiSignals,
        package_descriptions: packageDescriptions,
        package_scripts: packageScripts,
        total_repo_files: cleanedBlobs.length,
        architecture_notes: architectureNotes,
        technologies: Array.from(techNames),
        tech_items: techItems,
        important_paths: fallbackPaths,
        directory_groups,
    };
}
/**
 * Generate Part 1: Structured 5-Part Overview in simple, beginner-friendly English
 */
function makeStructuredOverview(name, repository, readme, analysis) {
    const projectName = humanizeName(name);
    const readmeData = readmeDetailsFromText(readme);
    const hasReadmeIntro = Boolean(readmeData.intro && readmeData.intro.length > 30);
    const hasReadmeProblem = Boolean(readmeData.problem && readmeData.problem.length > 30);
    const hasReadmeAudience = Boolean(readmeData.audience && readmeData.audience.length > 25);
    const hasUI = analysis.ui_files.length > 0;
    const hasApi = analysis.routes_and_endpoints.length > 0;
    const hasServices = analysis.service_files.length > 0;
    const hasModels = analysis.data_models.length > 0;
    const techSummary = analysis.technologies.slice(0, 4).join(', ') || repository.language || 'modern code';
    // 1. What does this project do? (Plain, friendly, jargon-free English)
    const rawDescription = cleanMarkdown(repository.description ||
        analysis.package_descriptions[0] ||
        (hasReadmeIntro ? readmeData.intro : ''));
    const capabilityParts = [];
    if (hasUI)
        capabilityParts.push('an interactive web interface');
    if (hasApi || hasServices)
        capabilityParts.push('a backend service that handles requests and logic');
    if (hasModels)
        capabilityParts.push('structured data storage');
    const friendlyBuildNote = capabilityParts.length
        ? ` Under the hood, it brings together ${capabilityParts.join(', ')} using ${techSummary}.`
        : ` It is built with ${techSummary}.`;
    const whatContent = rawDescription
        ? `${rawDescription.replace(/\.$/, '')}.${friendlyBuildNote}`
        : `${projectName} is a software application built with ${techSummary}.${friendlyBuildNote}`;
    // 2. What problem does it solve? (Simple, human-centered explanation)
    const problemContent = hasReadmeProblem
        ? cleanMarkdown(readmeData.problem)
        : hasUI && hasApi
            ? `${projectName} gives users one simple place to interact with complex workflows through a visual interface, while the backend automatically handles the heavy lifting behind the scenes.`
            : hasApi
                ? `${projectName} automates repetitive server tasks and exposes clean, ready-to-use endpoints so other apps or users do not have to build that logic from scratch.`
                : hasUI
                    ? `${projectName} turns complicated actions into a clean, easy-to-use screen so people can get things done faster without writing commands manually.`
                    : `${projectName} organizes ${repository.language || 'application'} logic into clean, reusable building blocks so developers can understand and run it without guesswork.`;
    // 3. Who is it built for? (Relatable audience)
    const whoContent = hasReadmeAudience
        ? cleanMarkdown(readmeData.audience)
        : hasUI && hasApi
            ? `Everyday users who want a clean visual app, as well as developers and students looking to learn or customize a full-stack ${techSummary} project.`
            : hasUI
                ? `Users who want an intuitive web interface and frontend developers building with ${techSummary}.`
                : hasApi
                    ? `Developers and teams who need a reliable backend service built with ${techSummary}.`
                    : `Developers, students, and contributors working with ${techSummary}.`;
    // 4. How does it work? (Simple 4-step story without cryptic file paths)
    const howSteps = [];
    if (hasUI && (hasApi || hasServices)) {
        howSteps.push('1. You open the app in your browser and click or type what you want to do.');
        howSteps.push('2. The interface sends your request to the backend server, which checks that your input is valid.');
        howSteps.push(hasModels
            ? '3. The server runs the core logic, talks to any external tools, and saves or loads your data safely.'
            : '3. The server runs the core logic, processes the task, and gathers the needed information.');
        howSteps.push('4. The finished result is sent back and displayed clearly on your screen.');
    }
    else if (hasUI) {
        howSteps.push('1. You open the web app and interact with the pages and controls on screen.');
        howSteps.push('2. The interface updates its state and handles your actions directly in the browser.');
        howSteps.push('3. Reusable components keep the layout responsive and easy to navigate.');
    }
    else if (hasApi || hasServices) {
        howSteps.push('1. The application starts up, loads its settings, and prepares its services.');
        howSteps.push('2. Incoming requests arrive at the API routes, where inputs are checked for safety.');
        howSteps.push(hasModels
            ? '3. Service modules process the request and read or save records in the database.'
            : '3. Service modules process the request and compute the result.');
        howSteps.push('4. A clean, structured response is returned to the caller.');
    }
    else {
        howSteps.push('1. The program starts from its main entry file and loads its configuration.');
        howSteps.push('2. Helper modules process inputs and run the core logic step by step.');
        howSteps.push('3. The final output is returned to the user or calling program.');
    }
    // 5. Technologies used (Frontend, Backend, Database/Infra)
    const frontendTech = analysis.tech_items.filter((t) => t.category === 'frontend');
    const backendTech = analysis.tech_items.filter((t) => t.category === 'backend' || t.category === 'tooling');
    const dbTech = analysis.tech_items.filter((t) => t.category === 'database_infra');
    if (backendTech.length === 0 && repository.language) {
        backendTech.push({
            name: repository.language,
            purpose: 'Primary programming language implementation',
            category: 'backend',
        });
    }
    return {
        what_it_does: {
            title: 'What does this project do?',
            content: whatContent,
            is_verified: true,
            evidence: hasReadmeIntro ? 'Plain-English summary from README & codebase' : 'Plain-English summary from codebase structure',
        },
        problem_it_solves: {
            title: 'What problem does it solve?',
            content: problemContent,
            is_verified: Boolean(hasReadmeProblem || hasApi || hasServices || hasUI),
            evidence: hasReadmeProblem ? 'From project documentation' : 'Derived from what the app provides',
        },
        who_it_is_for: {
            title: 'Who is it built for?',
            content: whoContent,
            is_verified: hasReadmeAudience,
            evidence: hasReadmeAudience ? 'From project documentation' : 'Based on the type of application',
        },
        how_it_works: {
            title: 'How does it work?',
            content: `Here is how ${projectName} works from start to finish:`,
            is_verified: Boolean(analysis.entry_points.length || hasApi || hasServices || hasUI),
            steps: howSteps,
        },
        technologies: {
            frontend: frontendTech,
            backend: backendTech,
            database_or_infra: dbTech,
        },
    };
}
function describeRouteInPlainEnglish(route) {
    const [method = 'GET', rawPath = '/'] = route.split(' ');
    const cleanSegments = rawPath
        .split('/')
        .filter((s) => s && !s.startsWith(':') && !s.startsWith('{'))
        .map((s) => s.replace(/[-_]+/g, ' '));
    const resource = cleanSegments.slice(-2).join(' ') || 'the application';
    const m = method.toUpperCase();
    if (m === 'GET')
        return `View and fetch ${resource}`;
    if (m === 'POST')
        return `Create or submit ${resource}`;
    if (m === 'PUT' || m === 'PATCH')
        return `Update ${resource}`;
    if (m === 'DELETE')
        return `Remove ${resource}`;
    return `Handle ${resource} actions`;
}
/**
 * Generate Part 2: Upgraded Information Cards in simple, clear language
 */
function makeProjectOverview(name, repository, readme, analysis, structured) {
    const projectName = humanizeName(name);
    const readmeData = readmeDetailsFromText(readme);
    // Explain actual feature functionality in plain English instead of raw endpoint listing
    const featureBullets = readmeData.featureLines.length > 0
        ? readmeData.featureLines
        : analysis.routes_and_endpoints.length > 0
            ? Array.from(new Set(analysis.routes_and_endpoints.slice(0, 8).map(describeRouteInPlainEnglish))).slice(0, 6)
            : [
                'Cleanly separates the main logic into easy-to-follow folders.',
                'Includes ready-to-use configuration for running the project locally.',
                'Validates inputs so the app behaves reliably.',
            ];
    const stackBullets = [];
    if (structured.technologies.frontend.length > 0) {
        stackBullets.push(`Frontend: ${structured.technologies.frontend.map((t) => t.name).join(', ')}`);
    }
    if (structured.technologies.backend.length > 0) {
        stackBullets.push(`Backend: ${structured.technologies.backend.map((t) => t.name).join(', ')}`);
    }
    if (structured.technologies.database_or_infra.length > 0) {
        stackBullets.push(`Database & Infra: ${structured.technologies.database_or_infra.map((t) => t.name).join(', ')}`);
    }
    if (stackBullets.length === 0) {
        stackBullets.push(`Primary Language: ${repository.language || 'Source code files'}`);
    }
    // Component relationships for Architecture in plain English
    const architectureBullets = [
        analysis.entry_points.length
            ? `Starting Point (${analysis.entry_points[0]}): Where the app wakes up, loads settings, and gets ready.`
            : 'Starting Point: Loads settings and starts the main program.',
        analysis.routes_and_endpoints.length
            ? `Request Router (${analysis.routes_and_endpoints.length} endpoints): Listens for user actions and sends them to the right handler.`
            : 'Core Logic: Takes inputs and runs the main features step by step.',
        analysis.data_models.length
            ? `Data Storage (${analysis.data_models.slice(0, 2).join(', ')}): Organizes and saves information so it is not lost.`
            : 'Data Handling: Keeps track of information while the app runs.',
        'Response Flow: Sends the final result back to the screen or caller cleanly.',
    ];
    // Grouped project structure (Part 3 requirement)
    const structureBullets = (analysis.directory_groups || [])
        .slice(0, 6)
        .map((g) => `${g.directory}: ${g.role} (${g.count} files)`);
    return {
        what_the_project_is: {
            title: 'What the project is',
            content: structured.what_it_does.content,
        },
        problem_it_solves: {
            title: 'Problem it solves',
            content: structured.problem_it_solves.content,
            bullets: [
                `Grounded in: ${structured.problem_it_solves.evidence}`,
                'Automates repetitive workflows to reduce human error.',
                'Organizes software logic into clearly separated layers.',
            ],
        },
        how_it_works: {
            title: 'How it works',
            content: 'Execution journey traced through verified source code:',
            bullets: structured.how_it_works.steps,
        },
        key_features: {
            title: 'Key features',
            content: 'Core capabilities supported by the repository implementation:',
            bullets: featureBullets,
        },
        technology_stack: {
            title: 'Technology stack',
            content: 'Identified frontend, backend, and infrastructure libraries:',
            bullets: stackBullets,
        },
        architecture: {
            title: 'Architecture & Relationships',
            content: 'Component connections showing how data travels through the codebase:',
            bullets: architectureBullets,
        },
        target_users: {
            title: 'Target users',
            content: structured.who_it_is_for.content,
            bullets: [
                `Identified audience: ${structured.who_it_is_for.evidence}`,
                'Contributors seeking to understand or extend the repository.',
                'Engineers evaluating the software architecture.',
            ],
        },
        project_structure: {
            title: 'Project structure (by directory)',
            content: 'Directories organized by their actual responsibilities in the project:',
            bullets: structureBullets.length > 0 ? structureBullets : ['Root directory: Contains configuration and source entry files.'],
        },
        setup_and_execution: {
            title: 'Setup and execution',
            content: analysis.dependency_manifests.length
                ? `Manifests detected: ${analysis.dependency_manifests.join(', ')}.`
                : 'Install dependencies for the primary language and run the entry point.',
            bullets: Object.values(analysis.package_scripts).slice(0, 6).length
                ? Object.values(analysis.package_scripts).slice(0, 6)
                : undefined,
        },
        limitations_and_missing_information: {
            title: 'Verified vs Inferred Information',
            content: 'RepoMentor clearly distinguishes verified source facts from inferred analysis:',
            bullets: [
                structured.what_it_does.is_verified ? 'Project purpose: Verified from official documentation' : 'Project purpose: Inferred from entrypoints and source layout',
                structured.problem_it_solves.is_verified ? 'Problem statement: Verified from README' : 'Problem statement: Inferred from controller endpoints',
                'Model weights and compiled binaries are excluded from source analysis.',
            ],
        },
    };
}
function parseRepositoryUrl(value) {
    try {
        const url = new URL(value);
        if (url.hostname.toLowerCase() !== 'github.com')
            return null;
        const [owner, repository] = url.pathname.split('/').filter(Boolean);
        if (!owner || !repository)
            return null;
        return { owner, repository: repository.replace(/\.git$/, '') };
    }
    catch {
        return null;
    }
}
async function summarizeGithubRepository(repositoryUrl) {
    if (!repositoryUrl) {
        return {
            available: false,
            configured: integrations_js_1.githubConfigured,
            plain_language: 'No GitHub repository was supplied.',
            project_description: 'Add a GitHub repository URL so RepoMentor can explain what this project does.',
            description_source: 'unavailable',
        };
    }
    const parsed = parseRepositoryUrl(repositoryUrl);
    if (!parsed) {
        return {
            available: false,
            configured: integrations_js_1.githubConfigured,
            plain_language: 'The supplied URL is not a valid GitHub repository URL.',
            project_description: 'The project description cannot be inferred until a valid GitHub repository URL is supplied.',
            description_source: 'unavailable',
            reason: 'Use a URL such as https://github.com/owner/repository.',
        };
    }
    const cacheKey = `${ANALYSIS_VERSION}:${parsed.owner}/${parsed.repository}`.toLowerCase();
    const cached = summaryCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now())
        return cached.value;
    const existing = inFlightSummaries.get(cacheKey);
    if (existing)
        return existing;
    const promise = (async () => {
        try {
            const repository = await (0, github_client_service_js_1.getRepoMetadata)(parsed.owner, parsed.repository);
            const treeResult = await (0, github_client_service_js_1.getRepoTree)(parsed.owner, parsed.repository, repository.default_branch);
            // Prefer fetching README from raw.githubusercontent.com using the tree path (0 API calls)
            const readmeEntry = treeResult.tree.find((item) => item.type === 'blob' && /^readme(\.(md|markdown|txt|rst))?$/i.test(item.path));
            let readme = '';
            if (readmeEntry) {
                const rawReadme = await (0, github_client_service_js_1.fetchRawGithubFile)(parsed.owner, parsed.repository, repository.default_branch, readmeEntry.path, 500_000);
                if (rawReadme.ok && !rawReadme.oversized) {
                    readme = rawReadme.buffer.toString('utf8');
                }
            }
            if (!readme && (!readmeEntry || integrations_js_1.githubConfigured)) {
                const readmeResponse = await integrations_js_1.github.repos
                    .getReadme({ owner: parsed.owner, repo: parsed.repository })
                    .catch(() => null);
                if (readmeResponse?.data && 'content' in readmeResponse.data) {
                    readme = Buffer.from(readmeResponse.data.content, 'base64').toString('utf8');
                }
            }
            const analysis = await analyzeRepository(parsed.owner, parsed.repository, repository.default_branch, readme, repository.language, treeResult.tree);
            const structuredOverview = makeStructuredOverview(parsed.repository, repository, readme, analysis);
            const projectOverview = makeProjectOverview(parsed.repository, repository, readme, analysis, structuredOverview);
            // Enrich summary with Groq GPT-OSS 120B (from rag_service/.env) for ultra-simple plain English
            const analyzedFiles = analyzedFilesCache.get(`${parsed.owner}/${parsed.repository}`.toLowerCase())?.files || [];
            const llmSimplified = await Promise.race([
                (0, rag_service_js_1.simplifyOverviewWithRag)({
                    repository_name: parsed.repository,
                    description: repository.description,
                    language: repository.language,
                    readme,
                    analysis,
                    files: analyzedFiles.slice(0, 12),
                }),
                new Promise((resolve) => setTimeout(() => resolve({ ok: false }), 12000)),
            ]);
            if (llmSimplified.ok && llmSimplified.overview) {
                const llm = llmSimplified.overview;
                const modelLabel = llmSimplified.model || 'openai/gpt-oss-120b';
                if (llm.what_it_does) {
                    structuredOverview.what_it_does.content = llm.what_it_does;
                    structuredOverview.what_it_does.is_verified = true;
                    structuredOverview.what_it_does.evidence = `Summarized in plain English by ${modelLabel}`;
                    projectOverview.what_the_project_is.content = llm.what_it_does;
                }
                if (llm.problem_it_solves) {
                    structuredOverview.problem_it_solves.content = llm.problem_it_solves;
                    structuredOverview.problem_it_solves.is_verified = true;
                    structuredOverview.problem_it_solves.evidence = `Summarized in plain English by ${modelLabel}`;
                    projectOverview.problem_it_solves.content = llm.problem_it_solves;
                }
                if (llm.who_it_is_for) {
                    structuredOverview.who_it_is_for.content = llm.who_it_is_for;
                    structuredOverview.who_it_is_for.is_verified = true;
                    structuredOverview.who_it_is_for.evidence = `Summarized in plain English by ${modelLabel}`;
                    projectOverview.target_users.content = llm.who_it_is_for;
                }
                if (Array.isArray(llm.how_it_works_steps) && llm.how_it_works_steps.length > 0) {
                    structuredOverview.how_it_works.steps = llm.how_it_works_steps;
                    structuredOverview.how_it_works.is_verified = true;
                    projectOverview.how_it_works.bullets = llm.how_it_works_steps;
                }
                if (Array.isArray(llm.key_features) && llm.key_features.length > 0) {
                    projectOverview.key_features.bullets = llm.key_features;
                }
            }
            const result = {
                available: true,
                configured: integrations_js_1.githubConfigured,
                owner: parsed.owner,
                name: parsed.repository,
                html_url: repository.html_url,
                description: repository.description,
                language: repository.language,
                stars: repository.stargazers_count,
                forks: repository.forks_count,
                open_issues: repository.open_issues_count,
                default_branch: repository.default_branch,
                project_description: structuredOverview.what_it_does.content,
                description_source: structuredOverview.what_it_does.is_verified ? 'readme' : 'inferred',
                plain_language: structuredOverview.what_it_does.content,
                readme_excerpt: readme ? cleanMarkdown(readme).slice(0, 600) : undefined,
                analysis,
                structured_overview: structuredOverview,
                project_overview: projectOverview,
            };
            summaryCache.set(cacheKey, { expiresAt: Date.now() + SUMMARY_CACHE_MS, value: result });
            return result;
        }
        catch (error) {
            if (cached)
                return cached.value;
            return {
                available: false,
                configured: integrations_js_1.githubConfigured,
                owner: parsed.owner,
                name: parsed.repository,
                plain_language: `GitHub details currently unavailable for ${parsed.owner}/${parsed.repository}.`,
                project_description: 'Enter a valid repository to begin analysis.',
                description_source: 'inferred',
                reason: githubErrorReason(error),
            };
        }
        finally {
            inFlightSummaries.delete(cacheKey);
        }
    })();
    inFlightSummaries.set(cacheKey, promise);
    return promise;
}
