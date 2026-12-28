import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import '@fontsource/inter/300.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@xyflow/react/dist/style.css'
import './styles.css'
import { queryClient } from './lib/queryClient'
import { AppStateProvider, useAppState } from './state/AppState'
import { HomePage } from './pages/HomePage'
import { NewWorkspacePage } from './pages/NewWorkspacePage'
import { AuthPage } from './pages/AuthPage'
import { AuthCallbackPage } from './pages/AuthCallbackPage'
import { MyWorkspacePage } from './pages/MyWorkspacePage'
import { AskAiPage } from './pages/AskAiPage'
import { PrivacyPage, TermsPage } from './pages/LegalPage'

function LegacyWorkspaceRedirect({ assistant = false }: { assistant?: boolean }) {
  const { id = '' } = useParams()
  const target = assistant
    ? id
      ? `/ask-ai?repo=${id}`
      : '/ask-ai'
    : id
    ? `/my-workspace?repo=${id}`
    : '/my-workspace'
  return <Navigate to={target} replace />
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { state } = useAppState()
  const hasToken =
    typeof window !== 'undefined' && Boolean(localStorage.getItem('repository-guide-token'))
  if (!state.authEmail && !state.githubUser && !hasToken) {
    return <Navigate to="/login" replace />
  }
  return <>{children}</>
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppStateProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route
              path="/new"
              element={
                <RequireAuth>
                  <NewWorkspacePage />
                </RequireAuth>
              }
            />
            <Route path="/workspace/:id" element={<LegacyWorkspaceRedirect />} />
            <Route path="/workspace/:id/assistant" element={<LegacyWorkspaceRedirect assistant />} />
            <Route
              path="/my-workspace"
              element={
                <RequireAuth>
                  <MyWorkspacePage />
                </RequireAuth>
              }
            />
            <Route path="/ask-ai" element={<AskAiPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/terms" element={<TermsPage />} />
            <Route path="/login" element={<AuthPage mode="login" />} />
            <Route path="/signup" element={<AuthPage mode="signup" />} />
            <Route path="/auth/callback" element={<AuthCallbackPage />} />
          </Routes>
        </BrowserRouter>
      </AppStateProvider>
    </QueryClientProvider>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
