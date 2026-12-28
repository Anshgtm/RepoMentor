"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createApp = createApp;
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const node_http_1 = require("node:http");
const socket_io_1 = require("socket.io");
const env_js_1 = require("./config/env.js");
const database_js_1 = require("./services/database.js");
const auth_routes_js_1 = require("./routes/auth.routes.js");
const status_routes_js_1 = require("./routes/status.routes.js");
const workspace_routes_js_1 = require("./routes/workspace.routes.js");
const integrations_js_1 = require("./services/integrations.js");
let initPromise = null;
function ensureInitialized() {
    if (!initPromise) {
        (0, integrations_js_1.validateGithubConfiguration)();
        initPromise = (0, database_js_1.connectDatabase)();
    }
    return initPromise;
}
function createApp(emit = () => { }) {
    const app = (0, express_1.default)();
    app.use((0, cors_1.default)({ origin: env_js_1.env.clientOrigin === '*' ? true : env_js_1.env.clientOrigin }));
    app.use(express_1.default.json({ limit: '2mb' }));
    app.use(async (_req, _res, next) => {
        try {
            await ensureInitialized();
            next();
        }
        catch (err) {
            next(err);
        }
    });
    app.use('/api', (0, status_routes_js_1.statusRoutes)());
    app.use('/api/auth', (0, auth_routes_js_1.authRoutes)());
    app.use('/api/repository-workspaces', (0, workspace_routes_js_1.workspaceRoutes)(emit));
    return app;
}
let ioRef = null;
const app = createApp((event, payload) => {
    ioRef?.emit(event, payload);
});
if (!process.env.VERCEL) {
    ensureInitialized().then(() => {
        const httpServer = (0, node_http_1.createServer)();
        const io = new socket_io_1.Server(httpServer, {
            cors: { origin: env_js_1.env.clientOrigin === '*' ? true : env_js_1.env.clientOrigin },
        });
        ioRef = io;
        io.on('connection', (socket) => socket.emit('connected', { message: 'Realtime workspace updates enabled.' }));
        httpServer.on('request', app);
        httpServer.listen(env_js_1.env.port, () => console.log(`Repository guide API listening on ${env_js_1.env.port}`));
    });
}
exports.default = app;
