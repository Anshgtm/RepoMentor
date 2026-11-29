import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { User } from '../models/User.js'
import { env } from '../config/env.js'
import { loginSchema, registerSchema } from '../validation/schemas.js'
import { isDatabaseReady } from '../services/database.js'
import { readJsonStore, writeJsonStore } from '../services/persistence.service.js'

type StoredMemoryUser = {
  id: string
  email: string
  password_hash: string
  github_id?: number
  github_username?: string
  name?: string
  avatar_url?: string
}

const USERS_STORE = 'users.json'
const memoryUsers: StoredMemoryUser[] = readJsonStore<StoredMemoryUser[]>(USERS_STORE, [])

function persistMemoryUsers() {
  writeJsonStore(USERS_STORE, memoryUsers)
}

export function authRoutes() {
  const router = Router()

  // 1. GitHub OAuth Status & Authorize URL
  router.get('/github/config', (req, res) => {
    const isConfigured = Boolean(env.githubClientId && env.githubClientSecret)
    const clientId = env.githubClientId || ''
    const oauthUrl = isConfigured
      ? `https://github.com/login/oauth/authorize?client_id=${clientId}&scope=read:user,user:email`
      : null

    res.json({
      configured: isConfigured,
      oauthUrl,
    })
  })

  // 2. Real-time GitHub Profile Verification (Validates real GitHub ID & pulls avatar + profile)
  router.post('/github/verify', async (req, res) => {
    const { username, token } = req.body || {}

    try {
      const headers: Record<string, string> = {
        'User-Agent': 'RepoMentor-Architecture-Scanner',
        Accept: 'application/vnd.github.v3+json',
      }
      if (token) {
        headers['Authorization'] = `Bearer ${token.trim()}`
      } else if (env.githubToken) {
        headers['Authorization'] = `Bearer ${env.githubToken}`
      }

      const endpoint = token
        ? 'https://api.github.com/user'
        : `https://api.github.com/users/${encodeURIComponent((username || '').trim())}`

      const ghRes = await fetch(endpoint, { headers })

      if (!ghRes.ok) {
        if (ghRes.status === 404) {
          return res.status(404).json({ detail: `GitHub user "${username}" was not found on GitHub.` })
        }
        if (ghRes.status === 401) {
          return res.status(401).json({ detail: 'Invalid GitHub personal access token.' })
        }
        return res.status(ghRes.status).json({ detail: 'GitHub API verification failed. Please try again.' })
      }

      const ghUser = await ghRes.json()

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
      })
    } catch (err: any) {
      res.status(500).json({ detail: err.message || 'Could not verify GitHub ID with GitHub API.' })
    }
  })

  // 3. GitHub OAuth Callback Endpoint (from GitHub's web OAuth flow)
  router.get('/github/callback', async (req, res) => {
    const code = req.query.code as string
    const frontendUrl = env.clientOrigin === '*' ? 'http://localhost:5000' : env.clientOrigin

    if (!code || !env.githubClientId || !env.githubClientSecret) {
      return res.redirect(`${frontendUrl}/login?error=github_oauth_unconfigured`)
    }

    try {
      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          client_id: env.githubClientId,
          client_secret: env.githubClientSecret,
          code,
        }),
      })

      const tokenData = await tokenRes.json()
      if (!tokenData.access_token) {
        return res.redirect(`${frontendUrl}/login?error=github_auth_failed`)
      }

      const userRes = await fetch('https://api.github.com/user', {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          'User-Agent': 'RepoMentor-Architecture-Scanner',
        },
      })
      const githubUser = await userRes.json()
      const username = githubUser.login || 'github-user'
      const name = githubUser.name || username
      const avatar_url = githubUser.avatar_url
      const github_id = githubUser.id
      const email = githubUser.email || `${username.toLowerCase()}@users.noreply.github.com`

      let user: any
      if (isDatabaseReady()) {
        user = await User.findOne({ $or: [{ email }, { github_id }, { github_username: username }] })
        if (!user) {
          user = await User.create({
            email,
            password_hash: 'github_oauth_user',
            github_id,
            github_username: username,
            name,
            avatar_url,
          })
        } else {
          user.github_id = github_id
          user.github_username = username
          user.name = name
          user.avatar_url = avatar_url
          await user.save()
        }
      } else {
        user = memoryUsers.find((item) => item.email === email || item.github_username === username)
        if (!user) {
          user = {
            id: randomUUID(),
            email,
            password_hash: 'github_oauth_user',
            github_id,
            github_username: username,
            name,
            avatar_url,
          }
          memoryUsers.push(user)
          persistMemoryUsers()
        }
      }

      const token = jwt.sign(
        { sub: String(user._id || user.id), email, username, name, avatar_url, github_id },
        env.jwtSecret,
        { expiresIn: '7d' }
      )

      return res.redirect(
        `${frontendUrl}/auth/callback?token=${encodeURIComponent(token)}&email=${encodeURIComponent(
          email
        )}&username=${encodeURIComponent(username)}&name=${encodeURIComponent(
          name
        )}&avatar_url=${encodeURIComponent(avatar_url || '')}&github_id=${github_id || ''}`
      )
    } catch (err: any) {
      return res.redirect(`${frontendUrl}/login?error=${encodeURIComponent(err.message || 'oauth_error')}`)
    }
  })

  // 4. Authenticate Using Real GitHub ID (Verifies with live GitHub API)
  router.post('/github', async (req, res) => {
    const { username: requestedUsername, token: userToken, code } = req.body || {}

    try {
      const headers: Record<string, string> = {
        'User-Agent': 'RepoMentor-Architecture-Scanner',
        Accept: 'application/vnd.github.v3+json',
      }
      if (userToken) {
        headers['Authorization'] = `Bearer ${userToken.trim()}`
      } else if (env.githubToken) {
        headers['Authorization'] = `Bearer ${env.githubToken}`
      }

      let githubUser: any = null

      // Check if user provided an OAuth code
      if (code && env.githubClientId && env.githubClientSecret) {
        const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ client_id: env.githubClientId, client_secret: env.githubClientSecret, code }),
        })
        const tokenData = await tokenRes.json()
        if (tokenData.access_token) {
          headers['Authorization'] = `Bearer ${tokenData.access_token}`
          const userRes = await fetch('https://api.github.com/user', { headers })
          if (userRes.ok) githubUser = await userRes.json()
        }
      }

      // If user provided a PAT token directly
      if (!githubUser && userToken) {
        const userRes = await fetch('https://api.github.com/user', { headers })
        if (userRes.ok) {
          githubUser = await userRes.json()
        } else {
          return res.status(401).json({ detail: 'Invalid GitHub Personal Access Token.' })
        }
      }

      // If user specified their GitHub username or ID
      if (!githubUser) {
        const cleanUsername = (requestedUsername || '').trim()
        if (!cleanUsername) {
          return res.status(422).json({ detail: 'Please enter a valid GitHub username or ID.' })
        }

        const userRes = await fetch(`https://api.github.com/users/${encodeURIComponent(cleanUsername)}`, {
          headers,
        })

        if (!userRes.ok) {
          if (userRes.status === 404) {
            return res.status(404).json({ detail: `GitHub account "@${cleanUsername}" does not exist on GitHub.` })
          }
          return res.status(userRes.status).json({ detail: 'Could not connect to GitHub API to verify your ID.' })
        }

        githubUser = await userRes.json()
      }

      const username = githubUser.login
      const name = githubUser.name || username
      const avatar_url = githubUser.avatar_url
      const github_id = githubUser.id
      const email = githubUser.email || `${username.toLowerCase()}@users.noreply.github.com`

      let user: any
      if (isDatabaseReady()) {
        user = await User.findOne({ $or: [{ email }, { github_id }, { github_username: username }] })
        if (!user) {
          user = await User.create({
            email,
            password_hash: 'github_oauth_user',
            github_id,
            github_username: username,
            name,
            avatar_url,
          })
        } else {
          user.github_id = github_id
          user.github_username = username
          user.name = name
          user.avatar_url = avatar_url
          await user.save()
        }
      } else {
        user = memoryUsers.find((item) => item.email === email || item.github_username === username)
        if (!user) {
          user = {
            id: randomUUID(),
            email,
            password_hash: 'github_oauth_user',
            github_id,
            github_username: username,
            name,
            avatar_url,
          }
          memoryUsers.push(user)
          persistMemoryUsers()
        } else {
          user.github_id = github_id
          user.name = name
          user.avatar_url = avatar_url
          persistMemoryUsers()
        }
      }

      const token = jwt.sign(
        { sub: String(user._id || user.id), email, username, name, avatar_url, github_id },
        env.jwtSecret,
        { expiresIn: '7d' }
      )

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
      })
    } catch (err: any) {
      res.status(500).json({ detail: err.message || 'GitHub authentication failed.' })
    }
  })

  // 5. GitHub OAuth Code Exchange (for SPAs)
  router.post('/github/exchange', async (req, res) => {
    const { code } = req.body || {}
    if (!code || !env.githubClientId || !env.githubClientSecret) {
      return res.status(400).json({ detail: 'GitHub OAuth is not configured on this server.' })
    }

    try {
      const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          client_id: env.githubClientId,
          client_secret: env.githubClientSecret,
          code,
        }),
      })

      const tokenData: any = await tokenRes.json()
      if (!tokenData.access_token) {
        return res.status(400).json({ detail: tokenData.error_description || 'Failed to obtain access token from GitHub.' })
      }

      const ghUserRes = await fetch('https://api.github.com/user', {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`,
          Accept: 'application/vnd.github.v3+json',
          'User-Agent': 'RepoMentor-Architecture-Scanner',
        },
      })

      if (!ghUserRes.ok) {
        return res.status(ghUserRes.status).json({ detail: 'Failed to fetch user profile from GitHub.' })
      }

      const ghUser: any = await ghUserRes.json()
      const github_id = ghUser.id
      const github_username = ghUser.login
      const email = ghUser.email || `${github_username}@users.noreply.github.com`
      const name = ghUser.name || github_username
      const avatar_url = ghUser.avatar_url

      let user: any = null
      if (isDatabaseReady()) {
        user = await User.findOne({ $or: [{ github_id }, { email }] })
        if (!user) {
          user = await User.create({
            email,
            github_id,
            github_username,
            name,
            avatar_url,
          })
        } else {
          user.github_id = github_id
          user.github_username = github_username
          user.name = name
          user.avatar_url = avatar_url
          await user.save()
        }
      } else {
        user = memoryUsers.find((u) => u.github_id === github_id || u.email === email)
        if (!user) {
          user = {
            id: randomUUID(),
            email,
            password_hash: '',
            github_id,
            github_username,
            name,
            avatar_url,
          }
          memoryUsers.push(user)
          persistMemoryUsers()
        } else {
          user.github_id = github_id
          user.github_username = github_username
          user.name = name
          user.avatar_url = avatar_url
          persistMemoryUsers()
        }
      }

      const token = jwt.sign(
        {
          sub: String(user._id || user.id),
          email: user.email,
          github_id,
          github_username,
          name,
          avatar_url,
        },
        env.jwtSecret,
        { expiresIn: '7d' }
      )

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
      })
    } catch (err: any) {
      res.status(500).json({ detail: err.message || 'OAuth exchange failed.' })
    }
  })

  // 6. Current Authenticated User Profile (Verify token & session)
  router.get('/me', async (req, res) => {
    const authHeader = req.headers.authorization
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ detail: 'No authorization token provided.' })
    }

    const token = authHeader.split(' ')[1]
    try {
      const decoded: any = jwt.verify(token, env.jwtSecret)
      const userId = decoded.sub
      const email = decoded.email

      let user: any = null
      if (isDatabaseReady()) {
        user = await User.findById(userId)
      } else {
        user = memoryUsers.find((u) => u.id === userId || u.email === email)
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
        })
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
      })
    } catch {
      return res.status(401).json({ detail: 'Token has expired or is invalid.' })
    }
  })

  // Standard Email Register
  router.post('/register', async (req, res) => {
    const parsed = registerSchema.safeParse(req.body)
    if (!parsed.success) return res.status(422).json({ detail: parsed.error.issues[0].message })
    const passwordHash = await bcrypt.hash(parsed.data.password, 12)
    const user = isDatabaseReady()
      ? await User.create({ email: parsed.data.email, password_hash: passwordHash })
      : { _id: randomUUID(), email: parsed.data.email, password_hash: passwordHash }
    if (!isDatabaseReady()) {
      memoryUsers.push({ id: String(user._id), email: user.email, password_hash: user.password_hash })
      persistMemoryUsers()
    }
    res.status(201).json({
      token: jwt.sign({ sub: String(user._id), email: user.email }, env.jwtSecret, { expiresIn: '7d' }),
      user: { email: user.email },
    })
  })

  // Standard Email Login
  router.post('/login', async (req, res) => {
    const parsed = loginSchema.safeParse(req.body)
    if (!parsed.success) return res.status(422).json({ detail: parsed.error.issues[0].message })
    const user: any = isDatabaseReady()
      ? await User.findOne({ email: parsed.data.email })
      : memoryUsers.find((item) => item.email === parsed.data.email)
    if (!user || !(await bcrypt.compare(parsed.data.password, user.password_hash)))
      return res.status(401).json({ detail: 'Invalid email or password.' })
    res.json({
      token: jwt.sign({ sub: String(user._id || user.id), email: user.email }, env.jwtSecret, {
        expiresIn: '7d',
      }),
      user: { email: user.email },
    })
  })

  return router
}
