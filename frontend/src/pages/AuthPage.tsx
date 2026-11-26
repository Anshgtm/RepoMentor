import { useState, useEffect } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Github,
  ArrowRight,
  CheckCircle2,
  LockKeyhole,
  Mail,
  KeyRound,
  ShieldCheck,
  LoaderCircle,
  ExternalLink,
  ChevronDown,
  Sparkles,
  Search,
  UserCheck,
  FolderGit2,
  Key,
} from 'lucide-react'
import { Shell } from '../components/layout/Shell'
import { api } from '../lib/api'
import { useAppState } from '../state/AppState'

type VerifiedGitHubUser = {
  valid: boolean
  id: number
  username: string
  name: string
  avatar_url: string
  bio?: string
  public_repos: number
  html_url: string
  email?: string
}

export function AuthPage({ mode = 'login' }: { mode?: 'login' | 'signup' }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const { dispatch } = useAppState()

  const [githubId, setGithubId] = useState('Anshgtm')
  const [githubToken, setGithubToken] = useState('')
  const [showTokenInput, setShowTokenInput] = useState(false)
  const [verifiedUser, setVerifiedUser] = useState<VerifiedGitHubUser | null>(null)
  const [isVerifying, setIsVerifying] = useState(false)
  const [verifyError, setVerifyError] = useState<string | null>(null)

  const [showEmailLogin, setShowEmailLogin] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const urlError = params.get('error')

  // Check backend GitHub OAuth configuration
  const { data: githubConfig } = useQuery({
    queryKey: ['github-auth-config'],
    queryFn: async () => {
      try {
        const res = await api.get<{ configured: boolean; oauthUrl: string | null }>(
          '/auth/github/config'
        )
        return res.data
      } catch {
        return { configured: false, oauthUrl: null }
      }
    },
  })

  // Verify the GitHub account with live GitHub API
  const verifyGithubAccount = async (targetUsername: string) => {
    const clean = targetUsername.trim()
    if (!clean) {
      setVerifiedUser(null)
      return
    }

    setIsVerifying(true)
    setVerifyError(null)

    try {
      const res = await api.post<VerifiedGitHubUser>('/auth/github/verify', {
        username: clean,
        token: githubToken.trim() || undefined,
      })
      setVerifiedUser(res.data)
    } catch (err: any) {
      setVerifiedUser(null)
      setVerifyError(
        err?.response?.data?.detail || `GitHub account "@${clean}" was not found.`
      )
    } finally {
      setIsVerifying(false)
    }
  }

  // Auto-verify on mount with default username
  useEffect(() => {
    if (githubId) {
      verifyGithubAccount(githubId)
    }
  }, [])

  // Real GitHub Login Mutation
  const githubMutation = useMutation({
    mutationFn: async () => {
      // If OAuth app is explicitly configured, redirect to GitHub's web OAuth screen
      if (githubConfig?.configured && githubConfig.oauthUrl && !githubId && !githubToken) {
        window.location.href = githubConfig.oauthUrl
        return null
      }

      // Authenticate with real GitHub ID / token against GitHub API
      const res = await api.post<{
        token: string
        user: {
          email: string
          username: string
          name?: string
          avatar_url?: string
          github_id?: number
          public_repos?: number
          html_url?: string
        }
      }>('/auth/github', {
        username: githubId.trim(),
        token: githubToken.trim() || undefined,
      })
      return res.data
    },
    onSuccess: (data) => {
      if (!data) return
      localStorage.setItem('repository-guide-token', data.token)
      dispatch({
        type: 'set-auth',
        email: data.user.email,
        user: {
          username: data.user.username,
          name: data.user.name,
          avatar_url: data.user.avatar_url,
          id: data.user.github_id,
          email: data.user.email,
          public_repos: data.user.public_repos,
          html_url: data.user.html_url,
        },
      })
      const destination = location.state?.from || '/my-workspace'
      navigate(destination)
    },
  })

  // Email fallback mutation
  const emailMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post<{ token: string; user: { email: string } }>('/auth/login', {
        email: email.trim(),
        password,
      })
      return res.data
    },
    onSuccess: (data) => {
      localStorage.setItem('repository-guide-token', data.token)
      dispatch({ type: 'set-auth', email: data.user.email })
      const destination = location.state?.from || '/my-workspace'
      navigate(destination)
    },
  })

  const errorMessage =
    githubMutation.error && 'response' in githubMutation.error
      ? ((githubMutation.error.response as { data?: { detail?: string } })?.data?.detail ||
          'GitHub authentication failed. Please check your GitHub ID.')
      : emailMutation.error && 'response' in emailMutation.error
      ? ((emailMutation.error.response as { data?: { detail?: string } })?.data?.detail ||
          'Invalid email or password.')
      : urlError
      ? 'GitHub authorization encountered an issue. Please try signing in again.'
      : null

  return (
    <Shell>
      <div className="min-h-[82vh] flex items-center justify-center px-4 py-12 sm:px-6">
        <div className="w-full max-w-[460px] rounded-xl border border-white/10 bg-[#0f1118] p-7 sm:p-8 shadow-2xl space-y-6">
          {/* Header */}
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-xl bg-white/[0.06] border border-white/10 mx-auto flex items-center justify-center text-white shadow-inner">
              <Github size={26} />
            </div>

            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white font-heading">
              Authenticate with GitHub
            </h1>

            <p className="text-xs text-zinc-400 font-sans leading-relaxed max-w-sm mx-auto">
              Sign in using your real GitHub ID to connect your repositories, inspect code trees, and generate architecture guides.
            </p>
          </div>

          {/* Error Banner */}
          {(errorMessage || verifyError) && (
            <div
              className="p-3 rounded-md border border-red-500/30 bg-red-500/10 text-red-300 text-xs font-mono"
              role="alert"
            >
              {errorMessage || verifyError}
            </div>
          )}

          {/* Real GitHub ID Form */}
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              githubMutation.mutate()
            }}
          >
            {/* GitHub Username Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-mono font-medium text-zinc-200 flex items-center justify-between">
                <span>YOUR GITHUB ID / USERNAME</span>
                <span className="text-[10px] text-emerald-400 font-mono">Live Verification</span>
              </label>

              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-400 font-mono text-xs">
                  @
                </div>
                <input
                  required
                  type="text"
                  value={githubId}
                  onChange={(e) => {
                    setGithubId(e.target.value)
                    setVerifyError(null)
                  }}
                  onBlur={() => verifyGithubAccount(githubId)}
                  placeholder="e.g. Anshgtm or torvalds"
                  className="w-full bg-[#131520] border border-white/10 focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/20 rounded-lg pl-8 pr-24 py-2.5 text-xs text-white placeholder-zinc-500 font-mono focus:outline-none transition-all"
                />

                <button
                  type="button"
                  onClick={() => verifyGithubAccount(githubId)}
                  disabled={isVerifying}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded bg-white/[0.06] hover:bg-white/[0.12] text-zinc-300 hover:text-white text-[11px] font-mono transition-colors border border-white/[0.08]"
                >
                  {isVerifying ? (
                    <LoaderCircle size={12} className="animate-spin text-emerald-400" />
                  ) : (
                    'Verify'
                  )}
                </button>
              </div>
            </div>

            {/* Live Verified Real GitHub Profile Badge */}
            {verifiedUser && (
              <div className="rounded-lg border border-emerald-500/30 bg-[#121921] p-3.5 flex items-center gap-3.5 shadow-sm transition-all animate-fadeIn">
                <img
                  src={verifiedUser.avatar_url}
                  alt={verifiedUser.username}
                  className="w-11 h-11 rounded-full ring-2 ring-emerald-500/50 object-cover flex-shrink-0"
                />

                <div className="flex-1 min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <strong className="text-xs font-bold text-white truncate">
                      {verifiedUser.name || verifiedUser.username}
                    </strong>
                    <CheckCircle2 size={13} className="text-emerald-400 flex-shrink-0" />
                  </div>

                  <div className="flex items-center gap-2 text-[11px] font-mono text-zinc-400 truncate">
                    <span className="text-emerald-400">@{verifiedUser.username}</span>
                    <span className="text-zinc-600">·</span>
                    <span className="text-zinc-500">ID: {verifiedUser.id}</span>
                  </div>

                  <div className="text-[10px] font-mono text-zinc-400 flex items-center gap-1">
                    <FolderGit2 size={11} className="text-zinc-500" />
                    <span>{verifiedUser.public_repos} public repositories on GitHub</span>
                  </div>
                </div>
              </div>
            )}

            {/* Optional Personal Access Token (for private repos) */}
            <div className="pt-0.5">
              <button
                type="button"
                onClick={() => setShowTokenInput((v) => !v)}
                className="text-[11px] font-mono text-zinc-400 hover:text-white transition-colors cursor-pointer inline-flex items-center gap-1"
              >
                <Key size={11} className="text-zinc-500" />
                <span>Optional: GitHub Personal Access Token (PAT)</span>
                <ChevronDown
                  size={11}
                  className={showTokenInput ? 'rotate-180 transition-transform' : ''}
                />
              </button>

              {showTokenInput && (
                <div className="mt-2 space-y-1.5 p-3 rounded-lg bg-[#131520] border border-white/[0.08]">
                  <label className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 block">
                    GitHub Personal Access Token (ghp_...)
                  </label>
                  <input
                    type="password"
                    value={githubToken}
                    onChange={(e) => setGithubToken(e.target.value)}
                    placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                    className="w-full bg-[#0b0c12] border border-white/10 rounded px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none focus:border-emerald-500/40"
                  />
                  <span className="text-[10px] text-zinc-500 block leading-relaxed font-sans">
                    Enables authenticated rate limits and private repository scans. Stored encrypted locally.
                  </span>
                </div>
              )}
            </div>

            {/* Primary Action Button */}
            <button
              type="submit"
              disabled={githubMutation.isPending}
              className="w-full py-3 px-4 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2.5 transition-all shadow-md hover:shadow-lg cursor-pointer disabled:opacity-60"
            >
              {githubMutation.isPending ? (
                <>
                  <LoaderCircle size={16} className="animate-spin text-zinc-950" />
                  <span>Authenticating with GitHub...</span>
                </>
              ) : (
                <>
                  <Github size={17} className="text-zinc-950" />
                  <span>
                    {verifiedUser
                      ? `Sign In as @${verifiedUser.username}`
                      : `Sign In with GitHub`}
                  </span>
                  <ArrowRight size={14} className="text-zinc-700 ml-auto" />
                </>
              )}
            </button>
          </form>

          {/* Divider */}
          <div className="relative flex items-center justify-center">
            <div className="w-full border-t border-white/[0.08]" />
            <span className="absolute bg-[#0f1118] px-3 text-[11px] font-mono text-zinc-500 uppercase">
              Or
            </span>
          </div>

          {/* Email Fallback Toggle */}
          <div>
            {!showEmailLogin ? (
              <button
                type="button"
                onClick={() => setShowEmailLogin(true)}
                className="w-full py-2.5 px-4 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-xs text-zinc-300 font-medium transition-colors flex items-center justify-center gap-2 cursor-pointer"
              >
                <Mail size={14} className="text-zinc-400" />
                <span>Continue with Email & Password</span>
              </button>
            ) : (
              <form
                className="space-y-3.5 pt-1"
                onSubmit={(e) => {
                  e.preventDefault()
                  emailMutation.mutate()
                }}
              >
                <div className="space-y-1">
                  <label className="text-xs font-mono text-zinc-300 block">Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="developer@example.com"
                    className="w-full bg-[#131520] border border-white/10 rounded-[4px] px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500/40 font-sans"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-mono text-zinc-300 block">Password</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full bg-[#131520] border border-white/10 rounded-[4px] px-3 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500/40 font-sans"
                  />
                </div>

                <button
                  type="submit"
                  disabled={emailMutation.isPending}
                  className="w-full py-2.5 px-4 rounded-[4px] bg-emerald-600 hover:bg-emerald-500 text-white font-medium text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {emailMutation.isPending ? (
                    <LoaderCircle size={14} className="animate-spin" />
                  ) : (
                    <span>Sign In</span>
                  )}
                </button>
              </form>
            )}
          </div>

          {/* Privacy & Security Note */}
          <div className="pt-2 border-t border-white/[0.06] text-center space-y-2">
            <div className="flex items-center justify-center gap-1.5 text-[11px] font-mono text-zinc-400">
              <ShieldCheck size={13} className="text-emerald-400" />
              <span>Real GitHub API verification · Zero sandbox execution</span>
            </div>

            <p className="text-[11px] text-zinc-500 leading-relaxed font-sans">
              By continuing, you agree to RepoMentor's{' '}
              <Link to="/privacy" className="text-zinc-400 underline hover:text-white">
                Privacy Policy
              </Link>{' '}
              and{' '}
              <Link to="/terms" className="text-zinc-400 underline hover:text-white">
                Terms of Service
              </Link>
              .
            </p>
          </div>
        </div>
      </div>
    </Shell>
  )
}
