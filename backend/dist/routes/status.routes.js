"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.statusRoutes = statusRoutes;
const express_1 = require("express");
const integrations_js_1 = require("../services/integrations.js");
const database_js_1 = require("../services/database.js");
const rag_service_js_1 = require("../services/rag.service.js");
function statusRoutes() {
    const router = (0, express_1.Router)();
    router.get('/health', (_req, res) => res.json({ ok: true, database: (0, database_js_1.isDatabaseReady)() ? 'mongodb' : 'memory' }));
    router.get('/rag/status', async (_req, res) => {
        const status = await (0, rag_service_js_1.checkRagHealth)();
        res.status(status.reachable ? 200 : 503).json(status);
    });
    router.get('/github/status', (_req, res) => res.json({ configured: integrations_js_1.githubConfigured, authenticated: integrations_js_1.githubConfigured, public_access: true, message: integrations_js_1.githubConfigured ? 'GitHub authenticated integration configured.' : 'Public GitHub access enabled. Set GITHUB_TOKEN for higher rate limits and private repositories.' }));
    router.get('/jobs/status', (_req, res) => res.json({ configured: Boolean(integrations_js_1.jobQueue), message: integrations_js_1.jobQueue ? 'Background jobs configured.' : 'Set REDIS_URL to enable BullMQ.' }));
    return router;
}
