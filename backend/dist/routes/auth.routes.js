"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRoutes = authRoutes;
const express_1 = require("express");
const node_crypto_1 = require("node:crypto");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const User_js_1 = require("../models/User.js");
const env_js_1 = require("../config/env.js");
const schemas_js_1 = require("../validation/schemas.js");
const database_js_1 = require("../services/database.js");
const persistence_service_js_1 = require("../services/persistence.service.js");
const USERS_STORE = 'users.json';
const memoryUsers = (0, persistence_service_js_1.readJsonStore)(USERS_STORE, []);
function persistMemoryUsers() {
    (0, persistence_service_js_1.writeJsonStore)(USERS_STORE, memoryUsers);
}
function resolveFrontendUrl(req) {
    if (env_js_1.env.clientOrigin && env_js_1.env.clientOrigin !== '*') {
        return env_js_1.env.clientOrigin.replace(/\/+$/, '');
    }
    const forwardedProto = req.headers['x-forwarded-proto']?.split(',')[0]?.trim();
    const forwardedHost = req.headers['x-forwarded-host']?.split(',')[0]?.trim();
    const host = forwardedHost || req.get('host');
    if (host) {
        const proto = forwardedProto || (host.startsWith('localhost') || host.startsWith('127.0.0.1') ? 'http' : 'https');
        if (!process.env.VERCEL && host.endsWith(':8000')) {
            return `${proto}://${host.replace(/:8000$/, ':5000')}`;
        }
        return `${proto}://${host}`;
    }
    return 'http://localhost:5000';
}
async function resolveGithubEmail(accessToken, username, profileEmail) {
    if (profileEmail)
        return profileEmail;
    if (accessToken) {
        try {
            const emailRes = await fetch('https://api.github.com/user/emails', {
                headers: {
                    Authorization: `Bearer ${accessToken}`,
                    Accept: 'application/vnd.github.v3+json',
                    'User-Agent': 'RepoMentor-Architecture-Scanner',
                },
            });
            if (emailRes.ok) {
                const emails = (await emailRes.json());
                const primary = emails.find((e) => e.primary && e.verified) || emails.find((e) => e.verified) || emails[0];
                if (primary?.email)
                    return primary.email;
            }
        }
        catch {
            // Fallback to noreply address below
        }
    }
    return `${username.toLowerCase()}@users.noreply.github.com`;
}
async function upsertGithubUser(params) {
    const { email, github_id, username, name, avatar_url } = params;
    if ((0, database_js_1.isDatabaseReady)()) {
        let user = await User_js_1.User.findOne({ $or: [{ github_id }, { email }, { github_username: username }] });
        if (!user) {
            user = await User_js_1.User.create({
                email,
                password_hash: 'github_oauth_user',
                github_id,
                github_username: username,
                name,
                avatar_url,
            });
        }
        else {
            user.github_id = github_id;
            user.github_username = username;
            user.name = name;
            user.avatar_url = avatar_url;
            await user.save();
        }
        return user;
    }
    let user = memoryUsers.find((item) => item.github_id === github_id || item.email === email || item.github_username === username);
    if (!user) {
        user = {
            id: (0, node_crypto_1.randomUUID)(),
            email,
            password_hash: 'github_oauth_user',
            github_id,
            github_username: username,
            name,
            avatar_url,
        };
        memoryUsers.push(user);
    }
    else {
        user.github_id = github_id;
        user.github_username = username;
        user.name = name;
        user.avatar_url = avatar_url;
    }
    persistMemoryUsers();
    return user;
}
function signGithubJwt(params) {
    return jsonwebtoken_1.default.sign({
        sub: params.userId,
        email: params.email,
        username: params.username,
        github_username: params.username,
        name: params.name,
        avatar_url: params.avatar_url,
        github_id: params.github_id,
    }, env_js_1.env.jwtSecret, { expiresIn: '7d' });
}
function authRoutes() {
    const router = (0, express_1.Router)();
    // 1. GitHub OAuth Status & Authorize URL
    router.get('/github/config', (req, res) => {
        const isConfigured = Boolean(env_js_1.env.githubClientId && env_js_1.env.githubClientSecret);
        const clientId = env_js_1.env.githubClientId || '';
        const redirectUri = process.env.GITHUB_REDIRECT_URI?.trim() || `${resolveFrontendUrl(req)}/api/auth/github/callback`;
        const params = new URLSearchParams({
            client_id: clientId,
            redirect_uri: redirectUri,
            scope: 'read:user user:email',
        });
        const oauthUrl = isConfigured ? `https://github.com/login/oauth/authorize?${params.toString()}` : null;
        res.json({
            configured: isConfigured,
            oauthUrl,
            redirectUri: isConfigured ? redirectUri : null,
        });
    });
    // 2. Real-time GitHub Profile Verification (Validates real GitHub ID & pulls avatar + profile)
    router.post('/github/verify', async (req, res) => {
        const { username, token } = req.body || {};
        try {
            const headers = {
                'User-Agent': 'RepoMentor-Architecture-Scanner',
                Accept: 'application/vnd.github.v3+json',
            };
            if (token) {
                headers['Authorization'] = `Bearer ${token.trim()}`;
            }
            else if (env_js_1.env.githubToken) {
                headers['Authorization'] = `Bearer ${env_js_1.env.githubToken}`;
            }
            const endpoint = token
                ? 'https://api.github.com/user'
                : `https://api.github.com/users/${encodeURIComponent((username || '').trim())}`;
            const ghRes = await fetch(endpoint, { headers });
            if (!ghRes.ok) {
                if (ghRes.status === 404) {
                    return res.status(404).json({ detail: `GitHub user "${username}" was not found on GitHub.` });
                }
                if (ghRes.status === 401) {
                    return res.status(401).json({ detail: 'Invalid GitHub personal access token.' });
                }
                return res.status(ghRes.status).json({ detail: 'GitHub API verification failed. Please try again.' });
            }
            const ghUser = await ghRes.json();
            res.json({
                valid: true,
                id: ghUser.id,
                username: ghUser.login,
                name: ghUser.name || ghUser.login,
                avatar_url: ghUser.avatar_url,
                bio: ghUser.bio,
                public_repos: ghUser.public_repos,
                html_url: ghUser.html_url,
                email: ghUser.email,
            });
        }
        catch (err) {
            res.status(500).json({ detail: err.message || 'Could not verify GitHub ID with GitHub API.' });
        }
    });
    // 3. GitHub OAuth Callback Endpoint (from GitHub's web OAuth flow)
    router.get('/github/callback', async (req, res) => {
        const code = typeof req.query.code === 'string' ? req.query.code : '';
        const oauthError = typeof req.query.error === 'string' ? req.query.error : '';
        const frontendUrl = resolveFrontendUrl(req);
        if (oauthError) {
            return res.redirect(`${frontendUrl}/login?error=${encodeURIComponent(oauthError)}`);
        }
        if (!code || !env_js_1.env.githubClientId || !env_js_1.env.githubClientSecret) {
            return res.redirect(`${frontendUrl}/login?error=github_oauth_unconfigured`);
        }
        try {
            const redirectUri = process.env.GITHUB_REDIRECT_URI?.trim() || `${frontendUrl}/api/auth/github/callback`;
            const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                body: JSON.stringify({
                    client_id: env_js_1.env.githubClientId,
                    client_secret: env_js_1.env.githubClientSecret,
                    code,
                    redirect_uri: redirectUri,
                }),
            });
            const tokenData = await tokenRes.json();
            if (!tokenData.access_token) {
                return res.redirect(`${frontendUrl}/login?error=github_auth_failed`);
            }
            const userRes = await fetch('https://api.github.com/user', {
                headers: {
                    Authorization: `Bearer ${tokenData.access_token}`,
                    Accept: 'application/vnd.github.v3+json',
                    'User-Agent': 'RepoMentor-Architecture-Scanner',
                },
            });
            if (!userRes.ok) {
                return res.redirect(`${frontendUrl}/login?error=github_user_fetch_failed`);
            }
            const githubUser = await userRes.json();
            const username = githubUser.login || 'github-user';
            const name = githubUser.name || username;
            const avatar_url = githubUser.avatar_url;
            const github_id = githubUser.id;
            const email = await resolveGithubEmail(tokenData.access_token, username, githubUser.email);
            const user = await upsertGithubUser({ email, github_id, username, name, avatar_url });
            const token = signGithubJwt({
                userId: String(user._id || user.id),
                email,
                username,
                name,
                avatar_url,
                github_id,
            });
            const callbackParams = new URLSearchParams({
                token,
                email,
                username,
                name,
                avatar_url: avatar_url || '',
                github_id: github_id ? String(github_id) : '',
            });
            if (typeof githubUser.public_repos === 'number') {
                callbackParams.set('public_repos', String(githubUser.public_repos));
            }
            if (githubUser.html_url) {
                callbackParams.set('html_url', String(githubUser.html_url));
            }
            return res.redirect(`${frontendUrl}/auth/callback?${callbackParams.toString()}`);
        }
        catch (err) {
            return res.redirect(`${frontendUrl}/login?error=${encodeURIComponent(err.message || 'oauth_error')}`);
        }
    });
    // 4. Authenticate Using Real GitHub ID (Verifies with live GitHub API)
    router.post('/github', async (req, res) => {
        const { username: requestedUsername, token: userToken, code } = req.body || {};
        try {
            const headers = {
                'User-Agent': 'RepoMentor-Architecture-Scanner',
                Accept: 'application/vnd.github.v3+json',
            };
            if (userToken) {
                headers['Authorization'] = `Bearer ${userToken.trim()}`;
            }
            else if (env_js_1.env.githubToken) {
                headers['Authorization'] = `Bearer ${env_js_1.env.githubToken}`;
            }
            let githubUser = null;
            // Check if user provided an OAuth code
            if (code && env_js_1.env.githubClientId && env_js_1.env.githubClientSecret) {
                const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                    body: JSON.stringify({ client_id: env_js_1.env.githubClientId, client_secret: env_js_1.env.githubClientSecret, code }),
                });
                const tokenData = await tokenRes.json();
                if (tokenData.access_token) {
                    headers['Authorization'] = `Bearer ${tokenData.access_token}`;
                    const userRes = await fetch('https://api.github.com/user', { headers });
                    if (userRes.ok)
                        githubUser = await userRes.json();
                }
            }
            // If user provided a PAT token directly
            if (!githubUser && userToken) {
                const userRes = await fetch('https://api.github.com/user', { headers });
                if (userRes.ok) {
                    githubUser = await userRes.json();
                }
                else {
                    return res.status(401).json({ detail: 'Invalid GitHub Personal Access Token.' });
                }
            }
            // If user specified their GitHub username or ID
            if (!githubUser) {
                const cleanUsername = (requestedUsername || '').trim();
                if (!cleanUsername) {
                    return res.status(422).json({ detail: 'Please enter a valid GitHub username or ID.' });
                }
                const userRes = await fetch(`https://api.github.com/users/${encodeURIComponent(cleanUsername)}`, {
                    headers,
                });
                if (!userRes.ok) {
                    if (userRes.status === 404) {
                        return res.status(404).json({ detail: `GitHub account "@${cleanUsername}" does not exist on GitHub.` });
                    }
                    return res.status(userRes.status).json({ detail: 'Could not connect to GitHub API to verify your ID.' });
                }
                githubUser = await userRes.json();
            }
            const username = githubUser.login;
            const name = githubUser.name || username;
            const avatar_url = githubUser.avatar_url;
            const github_id = githubUser.id;
            const email = await resolveGithubEmail(userToken?.trim(), username, githubUser.email);
            const user = await upsertGithubUser({ email, github_id, username, name, avatar_url });
            const token = signGithubJwt({
                userId: String(user._id || user.id),
                email,
                username,
                name,
                avatar_url,
                github_id,
            });
            res.json({
                token,
                user: {
                    email,
                    username,
                    name,
                    avatar_url,
                    github_id,
                    public_repos: githubUser.public_repos,
                    html_url: githubUser.html_url,
                },
            });
        }
        catch (err) {
            res.status(500).json({ detail: err.message || 'GitHub authentication failed.' });
        }
    });
    // 5. GitHub OAuth Code Exchange (for SPAs)
    router.post('/github/exchange', async (req, res) => {
        const { code } = req.body || {};
        if (!code || !env_js_1.env.githubClientId || !env_js_1.env.githubClientSecret) {
            return res.status(400).json({ detail: 'GitHub OAuth is not configured on this server.' });
        }
        try {
            const tokenBody = {
                client_id: env_js_1.env.githubClientId,
                client_secret: env_js_1.env.githubClientSecret,
                code,
            };
            if (process.env.GITHUB_REDIRECT_URI?.trim()) {
                tokenBody.redirect_uri = process.env.GITHUB_REDIRECT_URI.trim();
            }
            const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                body: JSON.stringify(tokenBody),
            });
            const tokenData = await tokenRes.json();
            if (!tokenData.access_token) {
                return res.status(400).json({ detail: tokenData.error_description || 'Failed to obtain access token from GitHub.' });
            }
            const ghUserRes = await fetch('https://api.github.com/user', {
                headers: {
                    Authorization: `Bearer ${tokenData.access_token}`,
                    Accept: 'application/vnd.github.v3+json',
                    'User-Agent': 'RepoMentor-Architecture-Scanner',
                },
            });
            if (!ghUserRes.ok) {
                return res.status(ghUserRes.status).json({ detail: 'Failed to fetch user profile from GitHub.' });
            }
            const ghUser = await ghUserRes.json();
            const github_id = ghUser.id;
            const github_username = ghUser.login;
            const email = await resolveGithubEmail(tokenData.access_token, github_username, ghUser.email);
            const name = ghUser.name || github_username;
            const avatar_url = ghUser.avatar_url;
            const user = await upsertGithubUser({
                email,
                github_id,
                username: github_username,
                name,
                avatar_url,
            });
            const token = signGithubJwt({
                userId: String(user._id || user.id),
                email: user.email,
                username: github_username,
                name,
                avatar_url,
                github_id,
            });
            res.json({
                token,
                user: {
                    id: String(user._id || user.id),
                    email: user.email,
                    username: github_username,
                    name,
                    avatar_url,
                    github_id,
                    public_repos: ghUser.public_repos,
                    html_url: ghUser.html_url,
                },
            });
        }
        catch (err) {
            res.status(500).json({ detail: err.message || 'OAuth exchange failed.' });
        }
    });
    // 6. Current Authenticated User Profile (Verify token & session)
    router.get('/me', async (req, res) => {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ detail: 'No authorization token provided.' });
        }
        const token = authHeader.split(' ')[1];
        try {
            const decoded = jsonwebtoken_1.default.verify(token, env_js_1.env.jwtSecret);
            const userId = decoded.sub;
            const email = decoded.email;
            let user = null;
            if ((0, database_js_1.isDatabaseReady)()) {
                user = await User_js_1.User.findById(userId);
            }
            else {
                user = memoryUsers.find((u) => u.id === userId || u.email === email);
            }
            if (!user) {
                return res.json({
                    user: {
                        id: userId,
                        email,
                        username: decoded.github_username || (email ? email.split('@')[0] : 'User'),
                        name: decoded.name || decoded.github_username || email,
                        avatar_url: decoded.avatar_url,
                        github_id: decoded.github_id,
                    },
                });
            }
            res.json({
                user: {
                    id: String(user._id || user.id),
                    email: user.email,
                    username: user.github_username || (user.email ? user.email.split('@')[0] : 'User'),
                    name: user.name || user.github_username || user.email,
                    avatar_url: user.avatar_url,
                    github_id: user.github_id,
                },
            });
        }
        catch {
            return res.status(401).json({ detail: 'Token has expired or is invalid.' });
        }
    });
    // Standard Email Register
    router.post('/register', async (req, res) => {
        const parsed = schemas_js_1.registerSchema.safeParse(req.body);
        if (!parsed.success)
            return res.status(422).json({ detail: parsed.error.issues[0].message });
        const passwordHash = await bcryptjs_1.default.hash(parsed.data.password, 12);
        const user = (0, database_js_1.isDatabaseReady)()
            ? await User_js_1.User.create({ email: parsed.data.email, password_hash: passwordHash })
            : { _id: (0, node_crypto_1.randomUUID)(), email: parsed.data.email, password_hash: passwordHash };
        if (!(0, database_js_1.isDatabaseReady)()) {
            memoryUsers.push({ id: String(user._id), email: user.email, password_hash: user.password_hash });
            persistMemoryUsers();
        }
        res.status(201).json({
            token: jsonwebtoken_1.default.sign({ sub: String(user._id), email: user.email }, env_js_1.env.jwtSecret, { expiresIn: '7d' }),
            user: { email: user.email },
        });
    });
    // Standard Email Login
    router.post('/login', async (req, res) => {
        const parsed = schemas_js_1.loginSchema.safeParse(req.body);
        if (!parsed.success)
            return res.status(422).json({ detail: parsed.error.issues[0].message });
        const user = (0, database_js_1.isDatabaseReady)()
            ? await User_js_1.User.findOne({ email: parsed.data.email })
            : memoryUsers.find((item) => item.email === parsed.data.email);
        if (!user || !(await bcryptjs_1.default.compare(parsed.data.password, user.password_hash)))
            return res.status(401).json({ detail: 'Invalid email or password.' });
        res.json({
            token: jsonwebtoken_1.default.sign({ sub: String(user._id || user.id), email: user.email }, env_js_1.env.jwtSecret, {
                expiresIn: '7d',
            }),
            user: { email: user.email },
        });
    });
    return router;
}
