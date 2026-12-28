"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.isDatabaseReady = void 0;
exports.connectDatabase = connectDatabase;
const mongoose_1 = __importDefault(require("mongoose"));
const env_js_1 = require("../config/env.js");
const isDatabaseReady = () => mongoose_1.default.connection.readyState === 1;
exports.isDatabaseReady = isDatabaseReady;
async function connectDatabase() {
    if (!env_js_1.env.mongoUri)
        return;
    try {
        await mongoose_1.default.connect(env_js_1.env.mongoUri);
    }
    catch {
        console.warn('MongoDB unavailable; using memory store.');
    }
}
