import { useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { LoaderCircle, Github } from 'lucide-react'
import { useAppState } from '../state/AppState'

export function AuthCallbackPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const { dispatch } = useAppState()

  useEffect(() => {
    const token = params.get('token')
    const email = params.get('email')
    const username = params.get('username') || ''
    const name = params.get('name') || username
    const avatar_url = params.get('avatar_url') || ''
    const github_id = params.get('github_id') ? Number(params.get('github_id')) : undefined

    if (token && email) {
      localStorage.setItem('repository-guide-token', token)
      dispatch({
        type: 'set-auth',
        email,
        user: {
          username,
          name,
          avatar_url,
          id: github_id,
          email,
        },
      })
      navigate('/my-workspace', { replace: true })
    } else {
      navigate('/login?error=auth_failed', { replace: true })
    }
  }, [params, navigate, dispatch])

  return (
    <div className="min-h-screen bg-[#08090a] flex flex-col items-center justify-center p-6 text-center space-y-4">
      <div className="w-12 h-12 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-center text-white">
        <Github size={24} />
      </div>
      <div className="flex items-center gap-2 text-xs font-mono text-emerald-400">
        <LoaderCircle size={16} className="animate-spin" />
        <span>Completing GitHub authentication...</span>
      </div>
      <p className="text-xs text-zinc-500 font-sans">
        Syncing your GitHub profile and configuring workspace access
      </p>
    </div>
  )
}
