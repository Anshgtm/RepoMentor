"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Workspace = void 0;
const mongoose_1 = require("mongoose");
const sourceFileSchema = new mongoose_1.Schema({ file_path: String, file_content: String }, { _id: false });
const workspaceSchema = new mongoose_1.Schema({
    repository_name: { type: String, required: true },
    github_repository_url: String,
    state: { type: String, default: 'draft' },
    source_file_count: { type: Number, default: 0 },
    source_files: [sourceFileSchema],
    guide: mongoose_1.Schema.Types.Mixed,
    owner_key: String,
    owner_aliases: [String],
    language: String,
    last_accessed_at: Date,
    access_count: { type: Number, default: 1 },
}, { timestamps: true });
exports.Workspace = (0, mongoose_1.model)('Workspace', workspaceSchema);
