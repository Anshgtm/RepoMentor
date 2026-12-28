import { createContext, useContext, useEffect, useReducer } from 'react'
import { api } from '../lib/api'

type Theme = 'dark' | 'light'

export type GithubUserProfile = {
  id?: number
  username: string
  name?: string
  avatar_url?: string
  email?: string
  public_repos?: number
  html_url?: string
}

type Action =
  | { type: 'select-workspace'; id: string }
  | { type: 'clear-selection' }
  | { type: 'set-theme'; theme: Theme }
  | { type: 'toggle-theme' }
  | { type: 'set-auth'; email: string; user?: GithubUserProfile }
  | { type: 'clear-auth' }

type State = {
  selectedWorkspaceId?: string
  theme: Theme
  authEmail?: string
  githubUser?: GithubUserProfile
}

type ContextValue = { state: State; dispatch: React.Dispatch<Action> }

const StateContext = createContext<ContextValue | null>(null)

function reducer(state: State, action: Action): State {
  if (action.type === 'select-workspace') return { ...state, selectedWorkspaceId: action.id }
  if (action.type === 'set-theme') return { ...state, theme: action.theme }
  if (action.type === 'toggle-theme') return { ...state, theme: state.theme === 'dark' ? 'light' : 'dark' }
  if (action.type === 'set-auth') return { ...state, authEmail: action.email, githubUser: action.user }
  if (action.type === 'clear-auth') return { ...state, authEmail: undefined, githubUser: undefined }
  return { ...state, selectedWorkspaceId: undefined }
}

export function AppStateProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => {
    let savedUser: GithubUserProfile | undefined
    try {
      const raw = localStorage.getItem('repository-guide-github-user')
      if (raw) savedUser = JSON.parse(raw)
    } catch {}

    return {
      theme: (localStorage.getItem('repository-guide-theme') as Theme) || 'light',
      authEmail: localStorage.getItem('repository-guide-email') || undefined,
      githubUser: savedUser,
    }
  })

  // Verify and hydrate current authenticated session from server
  useEffect(() => {
    const token = localStorage.getItem('repository-guide-token')
    if (token) {
      api.get('/auth/me')
        .then(({ data }) => {
          if (data?.user) {
            dispatch({
              type: 'set-auth',
              email: data.user.email,
              user: {
                id: data.user.github_id,
                username: data.user.username,
                name: data.user.name,
                avatar_url: data.user.avatar_url,
                email: data.user.email,
              },
            })
          }
        })
        .catch(() => {
          // Token expired or invalid
          localStorage.removeItem('repository-guide-token')
          localStorage.removeItem('repository-guide-email')
          localStorage.removeItem('repository-guide-github-user')
          dispatch({ type: 'clear-auth' })
        })
    }
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('light', state.theme === 'light')
    root.classList.toggle('dark', state.theme === 'dark')
    localStorage.setItem('repository-guide-theme', state.theme)
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) {
      meta.setAttribute('content', state.theme === 'light' ? '#ffffff' : '#08090c')
    }
  }, [state.theme])

  useEffect(() => {
    if (state.authEmail) {
      localStorage.setItem('repository-guide-email', state.authEmail)
    } else {
      localStorage.removeItem('repository-guide-email')
    }

    if (state.githubUser) {
      localStorage.setItem('repository-guide-github-user', JSON.stringify(state.githubUser))
    } else {
      localStorage.removeItem('repository-guide-github-user')
    }
  }, [state.authEmail, state.githubUser])

  return <StateContext.Provider value={{ state, dispatch }}>{children}</StateContext.Provider>
}

export function useAppState() {
  const value = useContext(StateContext)
  if (!value) throw new Error('useAppState must be used inside AppStateProvider')
  return value
}
