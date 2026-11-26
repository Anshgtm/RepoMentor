import { Schema, model } from 'mongoose'

const userSchema = new Schema({
  email: { type: String, unique: true, required: true },
  password_hash: { type: String, default: 'github_oauth_user' },
  github_id: { type: Number },
  github_username: { type: String },
  name: { type: String },
  avatar_url: { type: String },
}, { timestamps: true })

export const User = model('User', userSchema)
