import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { Github, ArrowRight, ShieldCheck, LoaderCircle } from 'lucide-react'
import { Shell } from '../components/layout/Shell'
import { api } from '../lib/api'

export function AuthPage({ mode: _mode = 'login' }: { mode?: 'login' | 'signup' }) {
  const [params] = useSearchParams()
  const [redirectingOAuth, setRedirectingOAuth] = useState(false)

  const urlError = params.get('error')

  // Check backend GitHub OAuth configuration
  const { data: githubConfig, isLoading: isLoadingConfig } = useQuery({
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

  const oauthConfigured = Boolean(githubConfig?.configured && githubConfig?.oauthUrl)

  const handleOAuthLogin = () => {
    if (!githubConfig?.oauthUrl) return
    setRedirectingOAuth(true)
    window.location.href = githubConfig.oauthUrl
  }

  const errorMessage =
    urlError === 'github_oauth_unconfigured'
      ? 'GitHub OAuth is not configured on the server yet (missing GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET).'
      : urlError === 'access_denied'
      ? 'GitHub authorization was cancelled.'
      : urlError
      ? 'GitHub authorization encountered an issue. Please try signing in again.'
      : null

  return (
    <Shell>
      <div className="min-h-[82vh] flex items-center justify-center px-4 py-12 sm:px-6">
        <div className="w-full max-w-[460px] rounded-xl border border-white/[0.08] bg-[#111214] p-7 sm:p-8 shadow-2xl space-y-6">
          {/* Header */}
          <div className="text-center space-y-2">
            <div className="w-12 h-12 rounded-xl bg-white/[0.06] border border-white/10 mx-auto flex items-center justify-center text-white shadow-inner">
              <Github size={26} />
            </div>

            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white font-heading">
              Sign in with GitHub
            </h1>

            <p className="text-xs text-zinc-400 font-sans leading-relaxed max-w-sm mx-auto">
              Connect your GitHub account via OAuth to save workspaces, inspect code trees, and generate architecture guides.
            </p>
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <div
              className="p-3 rounded-md border border-red-500/30 bg-red-500/10 text-red-300 text-xs font-mono"
              role="alert"
            >
              {errorMessage}
            </div>
          )}

          {!isLoadingConfig && !oauthConfigured && (
            <div className="p-3 rounded-lg border border-amber-500/25 bg-amber-500/10 text-amber-200/90 text-[11px] font-mono leading-relaxed">
              GitHub OAuth is not configured on the server yet. Set{' '}
              <code className="text-amber-100">GITHUB_CLIENT_ID</code> and{' '}
              <code className="text-amber-100">GITHUB_CLIENT_SECRET</code> to enable sign-in.
            </div>
          )}

          {/* Primary GitHub OAuth Action */}
          <button
            type="button"
            onClick={handleOAuthLogin}
            disabled={isLoadingConfig || !oauthConfigured || redirectingOAuth}
            className="w-full py-3 px-4 rounded-lg bg-white hover:bg-zinc-200 text-zinc-950 font-semibold text-xs sm:text-sm flex items-center justify-center gap-2.5 transition-all shadow-md hover:shadow-lg cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isLoadingConfig ? (
              <>
                <LoaderCircle size={16} className="animate-spin text-zinc-950" />
                <span>Preparing GitHub OAuth...</span>
              </>
            ) : redirectingOAuth ? (
              <>
                <LoaderCircle size={16} className="animate-spin text-zinc-950" />
                <span>Redirecting to GitHub...</span>
              </>
            ) : (
              <>
                <Github size={17} className="text-zinc-950" />
                <span>Continue with GitHub</span>
                <ArrowRight size={14} className="text-zinc-700 ml-auto" />
              </>
            )}
          </button>

          {/* Privacy & Security Note */}
          <div className="pt-2 border-t border-white/[0.06] text-center space-y-2">
            <div className="flex items-center justify-center gap-1.5 text-[11px] font-mono text-zinc-400">
              <ShieldCheck size={13} className="text-emerald-400" />
              <span>GitHub OAuth verification · Zero sandbox execution</span>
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
