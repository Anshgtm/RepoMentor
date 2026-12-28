"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
require("dotenv/config");
function requiredSecret(name, minimumLength) {
    const value = process.env[name]?.trim();
    if (!value || value.length < minimumLength) {
        throw new Error(`${name} must be set to a random value of at least ${minimumLength} characters.`);
    }
    return value;
}
exports.env = {
    port: Number(process.env.PORT || 8000),
    jwtSecret: requiredSecret('JWT_SECRET', 32),
    mongoUri: process.env.MONGODB_URI,
    redisUrl: process.env.REDIS_URL,
    githubToken: process.env.GITHUB_TOKEN,
    githubClientId: process.env.GITHUB_CLIENT_ID,
    githubClientSecret: process.env.GITHUB_CLIENT_SECRET,
    clientOrigin: process.env.CLIENT_ORIGIN || '*',
};
