import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import '@fontsource/inter/300.css'
import '@fontsource/inter/400.css'
import '@fontsource/inter/500.css'
import '@fontsource/inter/600.css'
import '@fontsource/inter/700.css'
import '@xyflow/react/dist/style.css'
import './styles.css'
import { queryClient } from './lib/queryClient'
import { AppStateProvider } from './state/AppState'
import { HomePage } from './pages/HomePage'
import { NewWorkspacePage } from './pages/NewWorkspacePage'
import { WorkspacePage } from './pages/WorkspacePage'
import { WorkspaceAssistantPage } from './pages/WorkspaceAssistantPage'
import { SettingsPage } from './pages/SettingsPage'
import { AuthPage } from './pages/AuthPage'
import { AuthCallbackPage } from './pages/AuthCallbackPage'
import { MyWorkspacePage } from './pages/MyWorkspacePage'
import { PrivacyPage, TermsPage } from './pages/LegalPage'

function App() {
  return <QueryClientProvider client={queryClient}><AppStateProvider><BrowserRouter><Routes><Route path="/" element={<HomePage/>}/><Route path="/new" element={<NewWorkspacePage/>}/><Route path="/workspace/:id" element={<WorkspacePage/>}/><Route path="/workspace/:id/assistant" element={<WorkspaceAssistantPage/>}/><Route path="/my-workspace" element={<MyWorkspacePage/>}/><Route path="/settings" element={<SettingsPage/>}/><Route path="/privacy" element={<PrivacyPage/>}/><Route path="/terms" element={<TermsPage/>}/><Route path="/login" element={<AuthPage mode="login"/>}/><Route path="/signup" element={<AuthPage mode="signup"/>}/><Route path="/auth/callback" element={<AuthCallbackPage/>}/></Routes></BrowserRouter></AppStateProvider></QueryClientProvider>
}

createRoot(document.getElementById('root')!).render(<StrictMode><App/></StrictMode>)
