"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.User = void 0;
const mongoose_1 = require("mongoose");
const userSchema = new mongoose_1.Schema({
    email: { type: String, unique: true, required: true },
    password_hash: { type: String, default: 'github_oauth_user' },
    github_id: { type: Number },
    github_username: { type: String },
    name: { type: String },
    avatar_url: { type: String },
}, { timestamps: true });
exports.User = (0, mongoose_1.model)('User', userSchema);
