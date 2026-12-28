"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.loginSchema = exports.registerSchema = exports.sourceSchema = exports.identitySchema = void 0;
const zod_1 = require("zod");
exports.identitySchema = zod_1.z.object({
    repository_name: zod_1.z.string().trim().min(1).max(120),
    github_repository_url: zod_1.z.string().url().nullable().optional(),
});
exports.sourceSchema = zod_1.z.object({
    files: zod_1.z.array(zod_1.z.object({
        file_path: zod_1.z.string().trim().min(1),
        file_content: zod_1.z.string().min(1),
    })).min(1),
});
exports.registerSchema = zod_1.z.object({ email: zod_1.z.string().email(), password: zod_1.z.string().min(8) });
exports.loginSchema = exports.registerSchema;
