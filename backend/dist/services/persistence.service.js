"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.readJsonStore = readJsonStore;
exports.writeJsonStore = writeJsonStore;
const node_fs_1 = __importDefault(require("node:fs"));
const node_os_1 = __importDefault(require("node:os"));
const node_path_1 = __importDefault(require("node:path"));
const DATA_DIR = process.env.VERCEL
    ? node_path_1.default.join(node_os_1.default.tmpdir(), '.repomentor-data')
    : node_path_1.default.resolve(__dirname, '../../../.repomentor-data');
function ensureDataDir() {
    if (!node_fs_1.default.existsSync(DATA_DIR)) {
        node_fs_1.default.mkdirSync(DATA_DIR, { recursive: true });
    }
}
function readJsonStore(filename, fallback) {
    try {
        ensureDataDir();
        const filePath = node_path_1.default.join(DATA_DIR, filename);
        if (!node_fs_1.default.existsSync(filePath))
            return fallback;
        const raw = node_fs_1.default.readFileSync(filePath, 'utf-8');
        if (!raw.trim())
            return fallback;
        return JSON.parse(raw);
    }
    catch (err) {
        console.warn(`Unable to read ${filename} store:`, err);
        return fallback;
    }
}
function writeJsonStore(filename, data) {
    try {
        ensureDataDir();
        const filePath = node_path_1.default.join(DATA_DIR, filename);
        const tmpPath = `${filePath}.tmp`;
        node_fs_1.default.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
        node_fs_1.default.renameSync(tmpPath, filePath);
    }
    catch (err) {
        console.warn(`Unable to write ${filename} store:`, err);
    }
}
