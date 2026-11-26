import { useState, useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import {
  ArrowUp,
  LockKeyhole,
  FolderGit2,
  Sparkles,
  ShieldCheck,
  LoaderCircle,
  ArrowLeft,
  Github,
  Link2,
} from 'lucide-react'
import { api } from '../lib/api'
import { Shell } from '../components/layout/Shell'
import { useAppState } from '../state/AppState'

export function NewWorkspacePage() {
  const { state } = useAppState()
  const navigate = useNavigate()
  const location = useLocation()
  const client = useQueryClient()
  const initialUrl = (location.state as { initialUrl?: string })?.initialUrl || ''

  const [name, setName] = useState('')
  const [url, setUrl] = useState(initialUrl)

  useEffect(() => {
    if (initialUrl && !name) {
      const parts = initialUrl.split('/')
      const inferred = parts[parts.length - 1] || parts[parts.length - 2]
      if (inferred) setName(inferred.replace(/\.git$/, ''))
    }
  }, [initialUrl, name])

  const mutation = useMutation({
    mutationFn: () =>
      api.post('/repository-workspaces', {
        repository_name: name.trim(),
        github_repository_url: url.trim() || null,
      }),
    onSuccess: async ({ data }) => {
      await client.invalidateQueries({ queryKey: ['workspaces'] })
      navigate(`/workspace/${data.id}`)
    },
  })

  const errorMessage =
    mutation.error && 'response' in mutation.error
      ? ((mutation.error.response as { data?: { detail?: string } })?.data?.detail ||
          'The workspace request was rejected.')
      : 'The backend service could not be reached. Ensure the API server is active on port 8000.'

  return (
    <Shell>
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8 space-y-8">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-400 hover:text-white transition-colors"
          >
            <ArrowLeft size={13} />
            <span>Return to Workspaces</span>
          </Link>
        </div>

        {state.authEmail ? (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
            {/* Left Column: Context & Overview */}
            <div className="md:col-span-5 space-y-6">
              <div className="space-y-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400 font-medium bg-white/[0.04] border border-white/[0.08] px-2 py-0.5 rounded inline-block">
                  New Workspace
                </span>
                <h1 className="font-heading text-2xl sm:text-3xl font-semibold tracking-tight text-white">
                  Start Repository Analysis
                </h1>
                <p className="text-zinc-400 text-xs sm:text-sm leading-relaxed font-sans">
                  RepoMentor reads any repository without running code and creates a clear, structured guide.
                </p>
              </div>

              {/* 3 Step Guide */}
              <div className="space-y-2.5 pt-2">
                <div className="rounded-xl border border-white/[0.08] bg-[#18181b] p-3.5 flex items-start gap-3">
                  <div className="w-7 h-7 rounded-md bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-zinc-300 flex-shrink-0 mt-0.5">
                    <FolderGit2 size={14} />
                  </div>
                  <div className="space-y-0.5">
                    <h3 className="text-xs font-medium text-zinc-100">1. Link or Upload</h3>
                    <p className="text-[11px] text-zinc-400 leading-relaxed font-sans">
                      Paste a public GitHub repo URL or create a local workspace to upload source files.
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-[#18181b] p-3.5 flex items-start gap-3">
                  <div className="w-7 h-7 rounded-md bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-zinc-300 flex-shrink-0 mt-0.5">
                    <ShieldCheck size={14} />
                  </div>
                  <div className="space-y-0.5">
                    <h3 className="text-xs font-medium text-zinc-100">2. Static Inspection</h3>
                    <p className="text-[11px] text-zinc-400 leading-relaxed font-sans">
                      Files are parsed safely without running external software or unsafe sandboxes.
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-white/[0.08] bg-[#18181b] p-3.5 flex items-start gap-3">
                  <div className="w-7 h-7 rounded-md bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-zinc-300 flex-shrink-0 mt-0.5">
                    <Sparkles size={14} />
                  </div>
                  <div className="space-y-0.5">
                    <h3 className="text-xs font-medium text-zinc-100">3. Clear Summary &amp; Q&amp;A</h3>
                    <p className="text-[11px] text-zinc-400 leading-relaxed font-sans">
                      Get a plain-English project overview, route maps, and an interactive code assistant.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Arc-inspired Dark Neutral Input Card */}
            <div className="md:col-span-7">
              <div className="rounded-2xl border border-white/[0.08] bg-[#18181b] p-4 sm:p-5 shadow-[0_16px_40px_rgba(0,0,0,0.45)]">
                <form
                  className="space-y-3"
                  onSubmit={(e) => {
                    e.preventDefault()
                    mutation.mutate()
                  }}
                >
                  <div className="rounded-xl border border-white/[0.07] bg-[#141416] p-3.5 space-y-3 focus-within:border-white/[0.16] transition-colors">
                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-zinc-400 flex items-center justify-between">
                        <span>Project name</span>
                        <span className="text-[10px] text-zinc-500">Required</span>
                      </label>
                      <input
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. task-manager or express-backend"
                        className="w-full bg-transparent text-sm text-zinc-100 placeholder-zinc-500 font-sans focus:outline-none py-1"
                      />
                    </div>

                    <div className="border-t border-white/[0.06]" />

                    <div className="space-y-1">
                      <label className="text-[11px] font-medium text-zinc-400 flex items-center justify-between">
                        <span>GitHub repository URL</span>
                        <span className="text-[10px] text-zinc-500">Optional</span>
                      </label>
                      <input
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        placeholder="https://github.com/organization/repository"
                        className="w-full bg-transparent text-sm text-zinc-100 placeholder-zinc-500 font-sans focus:outline-none py-1"
                      />
                    </div>
                  </div>

                  {mutation.isError && (
                    <div
                      className="p-3 rounded-xl border border-red-500/30 bg-red-500/10 text-red-300 text-xs font-mono"
                      role="alert"
                    >
                      {errorMessage}
                    </div>
                  )}

                  {/* Bottom Toolbar matching the reference input */}
                  <div className="flex items-center justify-between pt-1 px-1">
                    <div className="flex items-center gap-3 text-zinc-500 text-xs">
                      <span className="inline-flex items-center gap-1.5">
                        <Github size={14} />
                        <Link2 size={14} />
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        Press Enter to create workspace
                      </span>
                    </div>

                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#27272a] hover:bg-[#3f3f46] border border-white/[0.08] text-zinc-100 font-medium text-xs transition-colors cursor-pointer disabled:opacity-40"
                      disabled={mutation.isPending}
                    >
                      {mutation.isPending ? (
                        <>
                          <LoaderCircle size={13} className="animate-spin" />
                          <span>Creating...</span>
                        </>
                      ) : (
                        <>
                          <span>Analyze</span>
                          <ArrowUp size={13} />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        ) : (
          <AuthRequiredNotice />
        )}
      </div>
    </Shell>
  )
}

function AuthRequiredNotice() {
  return (
    <div className="max-w-md mx-auto rounded-2xl border border-white/[0.08] bg-[#18181b] p-8 text-center space-y-4 shadow-sm">
      <div className="w-11 h-11 rounded-xl bg-white/[0.04] border border-white/[0.08] mx-auto flex items-center justify-center text-zinc-300">
        <LockKeyhole size={20} />
      </div>
      <div className="space-y-1">
        <h2 className="font-heading text-lg font-bold text-white">
          Sign In to Create Workspaces
        </h2>
        <p className="text-xs text-zinc-400 leading-relaxed font-sans max-w-xs mx-auto">
          Your analyzed repositories and contributor guides are securely saved to your account.
        </p>
      </div>
      <div className="flex justify-center pt-2">
        <Link
          className="px-5 py-2.5 rounded-[4px] bg-white hover:bg-zinc-200 text-zinc-950 text-xs font-semibold flex items-center gap-2 transition-colors shadow-sm"
          to="/login"
          state={{ from: '/new' }}
        >
          <Github size={15} />
          <span>Continue with GitHub</span>
        </Link>
      </div>
    </div>
  )
}
