import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { LoaderCircle } from 'lucide-react'
import { api } from '../lib/api'

function RepoMentorMark() {
  return (
    <img
      src="/repomentor-logo.png"
      alt="RepoMentor"
      style={{ display: 'block', height: '34px', width: 'auto', objectFit: 'contain' }}
    />
  )
}

function GithubMark() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  )
}

export function AuthPage({ mode: _mode = 'login' }: { mode?: 'login' | 'signup' }) {
  const [params] = useSearchParams()
  const [redirectingOAuth, setRedirectingOAuth] = useState(false)

  const urlError = params.get('error')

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
    <div className="rm-auth-page">
      <header className="rm-auth-header">
        <Link to="/" className="rm-auth-logo" aria-label="RepoMentor homepage">
          <RepoMentorMark />
        </Link>

        <div className="rm-auth-context">
          <span className="rm-auth-context-label">You are signing into</span>
          <Link to="/" className="rm-auth-app-pill">
            <span>RepoMentor</span>
          </Link>
        </div>
      </header>

      <main className="rm-auth-main">
        <div className="rm-auth-content">
          <h1 className="rm-auth-title">Create your account</h1>

          <p className="rm-auth-legal">
            By continuing, you agree to the RepoMentor{' '}
            <Link to="/terms">Terms of Service</Link> and{' '}
            <Link to="/privacy">Privacy Policy</Link>.
          </p>

          {errorMessage && (
            <div className="rm-auth-alert rm-auth-alert-error" role="alert">
              {errorMessage}
            </div>
          )}

          {!isLoadingConfig && !oauthConfigured && (
            <div className="rm-auth-alert rm-auth-alert-warn" role="status">
              GitHub OAuth is not configured on the server yet. Set{' '}
              <code>GITHUB_CLIENT_ID</code> and <code>GITHUB_CLIENT_SECRET</code> to enable sign-up.
            </div>
          )}

          <button
            type="button"
            onClick={handleOAuthLogin}
            disabled={isLoadingConfig || !oauthConfigured || redirectingOAuth}
            className="rm-auth-github-btn"
          >
            {isLoadingConfig ? (
              <>
                <LoaderCircle size={16} className="animate-spin" />
                <span>Preparing GitHub OAuth...</span>
              </>
            ) : redirectingOAuth ? (
              <>
                <LoaderCircle size={16} className="animate-spin" />
                <span>Redirecting to GitHub...</span>
              </>
            ) : (
              <>
                <GithubMark />
                <span>Sign up with GitHub</span>
              </>
            )}
          </button>
        </div>
      </main>
    </div>
  )
}
