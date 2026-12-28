import { useEffect, useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { createPortal } from 'react-dom'
import {
  Menu,
  X,
  ShieldAlert,
  Github,
} from 'lucide-react'
import Lenis from 'lenis'
import 'lenis/dist/lenis.css'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useAppState } from '../../state/AppState'
import { queryClient } from '../../lib/queryClient'
import { RepoMentorLogo } from '../brand/RepoMentorLogo'
import { ThemeToggle } from './ThemeToggle'

if (typeof window !== 'undefined') {
  gsap.registerPlugin(ScrollTrigger)
}

export function Shell({ children, hideFooter = false }: { children: React.ReactNode; hideFooter?: boolean }) {
  const { state, dispatch } = useAppState()
  const navigate = useNavigate()
  const location = useLocation()
  const [logoutOpen, setLogoutOpen] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 12)
    }
    window.addEventListener('scroll', handleScroll, { passive: true })
    handleScroll()
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    })

    const onScroll = () => {
      ScrollTrigger.update()
    }
    lenis.on('scroll', onScroll)

    const updateRaf = (time: number) => {
      lenis.raf(time * 1000)
    }
    gsap.ticker.add(updateRaf)
    gsap.ticker.lagSmoothing(0)

    return () => {
      lenis.destroy()
      gsap.ticker.remove(updateRaf)
    }
  }, [])

  const requestLogout = () => {
    setLogoutOpen(true)
  }

  const logout = () => {
    localStorage.removeItem('repository-guide-token')
    dispatch({ type: 'clear-auth' })
    queryClient.removeQueries({ queryKey: ['workspaces'] })
    queryClient.removeQueries({ queryKey: ['account-history'] })
    queryClient.removeQueries({ queryKey: ['workspace'] })
    queryClient.removeQueries({ queryKey: ['guide'] })
    queryClient.removeQueries({ queryKey: ['github-summary'] })
    setLogoutOpen(false)
    navigate('/')
  }

  useEffect(() => {
    setMobileMenuOpen(false)
  }, [location.pathname, location.hash])

  useEffect(() => {
    if (location.pathname === '/' && location.hash === '#why-repomentor') {
      const scrollTimer = setTimeout(() => {
        const el = document.getElementById('why-repomentor')
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' })
        }
      }, 120)
      return () => clearTimeout(scrollTimer)
    }
  }, [location.pathname, location.hash])

  const handleWhyClick = (e: React.MouseEvent) => {
    e.preventDefault()
    setMobileMenuOpen(false)
    if (location.pathname === '/') {
      const el = document.getElementById('why-repomentor')
      if (el) {
        el.scrollIntoView({ behavior: 'smooth' })
        window.history.pushState(null, '', '/#why-repomentor')
      }
    } else {
      navigate('/#why-repomentor')
    }
  }

  const navLinkClass = (active: boolean) =>
    `px-2.5 py-1 rounded-[4px] font-mono text-[11px] uppercase tracking-[0.06em] transition-colors whitespace-nowrap ${
      active
        ? 'text-white font-semibold bg-white/[0.06]'
        : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
    }`

  return (
    <div className="min-h-screen flex flex-col bg-[#08090b] text-[#f8fafc]">
      {/* Full-Width Northstar-Inspired Studio Top Bar */}
      <header
        className={`northstar-header sticky top-0 z-50 w-full border-b transition-all duration-200 backdrop-blur-md ${
          scrolled
            ? 'border-white/[0.12] bg-[#0b0c10]/95 shadow-sm'
            : 'border-white/[0.08] bg-[#0b0c10]/85'
        }`}
      >
        <div className="relative mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          {/* Left: Slash-Prefixed Navigation */}
          <nav className="hidden lg:flex items-center justify-start gap-0.5 shrink-0">
            <Link to="/" className={navLinkClass(location.pathname === '/')}>
              / Home
            </Link>
            <Link to="/new" className={navLinkClass(location.pathname === '/new')}>
              / Analyze
            </Link>
            <Link to="/my-workspace" className={navLinkClass(location.pathname === '/my-workspace')}>
              / Workspace
            </Link>
            <Link to="/ask-ai" className={navLinkClass(location.pathname === '/ask-ai')}>
              / Ask AI
            </Link>
            <a
              href="/#why-repomentor"
              onClick={handleWhyClick}
              className={`${navLinkClass(
                location.pathname === '/' && location.hash === '#why-repomentor'
              )} cursor-pointer`}
            >
              / Why
            </a>
            <Link
              to="/terms"
              className={navLinkClass(location.pathname === '/terms' || location.pathname === '/privacy')}
            >
              / Policy
            </Link>
          </nav>

          {/* Center: Centered Studio Brand Mark */}
          <div className="flex items-center justify-start lg:absolute lg:left-1/2 lg:-translate-x-1/2">
            <Link to="/" className="inline-flex items-center no-underline shrink-0">
              <RepoMentorLogo />
            </Link>
          </div>

          {/* Right: Theme Switcher + Primary Action */}
          <div className="flex items-center justify-end gap-2 shrink-0">
            <ThemeToggle />

            <div className="hidden md:flex items-center gap-2">
              {state.authEmail ? (
                <>
                  <Link
                    to="/my-workspace"
                    title="Open Workspace History"
                    className="flex items-center gap-2 bg-white/[0.04] hover:bg-white/[0.08] py-1.5 px-2.5 rounded-[5px] border border-white/10 transition-colors shrink-0"
                  >
                    {state.githubUser?.avatar_url ? (
                      <img
                        src={state.githubUser.avatar_url}
                        alt={state.githubUser.username}
                        className="w-4 h-4 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <Github size={13} className="text-blue-400 shrink-0" />
                    )}
                    <span className="text-[11px] font-mono text-zinc-200 whitespace-nowrap">
                      {state.githubUser ? `@${state.githubUser.username}` : state.authEmail}
                    </span>
                  </Link>
                  <button
                    type="button"
                    className="rm-btn-secondary py-1.5 px-3"
                    onClick={requestLogout}
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <>
                  <Link className="rm-btn-secondary py-1.5 px-3" to="/my-workspace">
                    <span>Dashboard</span>
                  </Link>
                  <Link className="rm-btn-primary py-1.5 px-3.5" to="/new">
                    <span>Start Analysis</span>
                  </Link>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden w-9 h-9 rounded-[5px] border border-white/10 bg-white/[0.04] hover:bg-white/[0.08] flex items-center justify-center text-zinc-200 transition-colors cursor-pointer"
            >
              {mobileMenuOpen ? <X size={16} /> : <Menu size={16} />}
            </button>
          </div>
        </div>

        {/* Mobile Menu Dropdown */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-white/[0.08] bg-[#111214] px-4 py-3 space-y-2 rm-step-enter">
            <nav className="flex flex-col gap-1">
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className={navLinkClass(location.pathname === '/')}
              >
                / Home
              </Link>
              <Link
                to="/new"
                onClick={() => setMobileMenuOpen(false)}
                className={navLinkClass(location.pathname === '/new')}
              >
                / Analyze
              </Link>
              <Link
                to="/my-workspace"
                onClick={() => setMobileMenuOpen(false)}
                className={navLinkClass(location.pathname === '/my-workspace')}
              >
                / Workspace
              </Link>
              <Link
                to="/ask-ai"
                onClick={() => setMobileMenuOpen(false)}
                className={navLinkClass(location.pathname === '/ask-ai')}
              >
                / Ask AI
              </Link>
              <a
                href="/#why-repomentor"
                onClick={handleWhyClick}
                className={navLinkClass(
                  location.pathname === '/' && location.hash === '#why-repomentor'
                )}
              >
                / Why RepoMentor?
              </a>
              <Link
                to="/terms"
                onClick={() => setMobileMenuOpen(false)}
                className={navLinkClass(
                  location.pathname === '/terms' || location.pathname === '/privacy'
                )}
              >
                / Site Policy
              </Link>
            </nav>

            <div className="pt-2 border-t border-white/[0.08] flex items-center gap-2">
              {state.authEmail ? (
                <>
                  <Link
                    to="/my-workspace"
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 bg-white/[0.04] py-1.5 px-3 rounded-[5px] border border-white/10 min-w-0 flex-1"
                  >
                    <Github size={13} className="text-blue-400 shrink-0" />
                    <span className="text-xs font-mono text-zinc-200 truncate">
                      {state.githubUser ? `@${state.githubUser.username}` : state.authEmail}
                    </span>
                  </Link>
                  <button
                    type="button"
                    className="rm-btn-secondary py-1.5 px-3 shrink-0"
                    onClick={() => {
                      setMobileMenuOpen(false)
                      requestLogout()
                    }}
                  >
                    Sign out
                  </button>
                </>
              ) : (
                <Link
                  className="rm-btn-primary w-full py-2 px-4"
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <Github size={13} />
                  <span>Login with GitHub</span>
                </Link>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Viewport */}
      <main className="flex-1">{children}</main>

      {/* Studio Footer */}
      {!hideFooter && (
        <footer className="border-t border-white/[0.08] bg-[#07080b] pt-14 pb-10 mt-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/[0.06]">
              <div className="md:col-span-5 space-y-4">
                <Link to="/" className="inline-flex items-center gap-2 text-white no-underline">
                  <RepoMentorLogo />
                </Link>
                <p className="text-xs text-zinc-400 font-sans leading-relaxed max-w-sm">
                  Turns complex GitHub repositories into clear, visual guides so anyone can understand how the code works in plain English.
                </p>
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[4px] bg-blue-500/10 border border-blue-500/25 text-blue-400 text-[11px] font-mono">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
                    <span>Operational Engine</span>
                  </span>
                  <span className="text-[11px] font-mono text-zinc-500">
                    Zero Sandbox Runtime
                  </span>
                </div>
              </div>

              <div className="md:col-span-2 space-y-3">
                <h4 className="text-[11px] font-mono font-semibold text-zinc-300 uppercase tracking-wider">
                  Product
                </h4>
                <ul className="space-y-2 text-xs font-sans text-zinc-400">
                  <li>
                    <Link to="/new" className="hover:text-white transition-colors">
                      Analyze Repository
                    </Link>
                  </li>
                  <li>
                    <Link to="/" className="hover:text-white transition-colors">
                      Spatial Workbench
                    </Link>
                  </li>
                  {state.authEmail && (
                    <li>
                      <Link to="/my-workspace" className="hover:text-white transition-colors">
                        Workspaces
                      </Link>
                    </li>
                  )}
                </ul>
              </div>

              <div className="md:col-span-3 space-y-3">
                <h4 className="text-[11px] font-mono font-semibold text-zinc-300 uppercase tracking-wider">
                  Architecture
                </h4>
                <ul className="space-y-2 text-xs font-sans text-zinc-400">
                  <li>AST Traversal Parser</li>
                  <li>Topological Call Order</li>
                  <li>Request-to-Model Tracing</li>
                  <li>Contributor Reading Guides</li>
                </ul>
              </div>

              <div className="md:col-span-2 space-y-3">
                <h4 className="text-[11px] font-mono font-semibold text-zinc-300 uppercase tracking-wider">
                  Security &amp; Legal
                </h4>
                <ul className="space-y-2 text-xs font-sans text-zinc-400">
                  <li>
                    <Link to="/privacy" className="hover:text-white transition-colors">
                      Privacy Policy
                    </Link>
                  </li>
                  <li>
                    <Link to="/terms" className="hover:text-white transition-colors">
                      Terms of Service
                    </Link>
                  </li>
                  <li className="text-zinc-500 font-mono text-[11px]">Local Storage Only</li>
                  <li className="text-zinc-500 font-mono text-[11px]">No Model Training</li>
                </ul>
              </div>
            </div>

            <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs font-mono text-zinc-500">
              <div>
                <span>© {new Date().getFullYear()} RepoMentor. Built for codebase comprehension.</span>
              </div>
              <div className="flex items-center gap-4 text-zinc-400">
                <Link to="/privacy" className="hover:text-zinc-200 transition-colors">
                  Privacy
                </Link>
                <span className="text-zinc-700">/</span>
                <Link to="/terms" className="hover:text-zinc-200 transition-colors">
                  Terms
                </Link>
                <span className="text-zinc-700">/</span>
                <a
                  href="https://github.com"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-zinc-200 transition-colors"
                >
                  GitHub
                </a>
              </div>
            </div>
          </div>
        </footer>
      )}

      {logoutOpen && (
        <LogoutDialog onCancel={() => setLogoutOpen(false)} onConfirm={logout} />
      )}
    </div>
  )
}

function LogoutDialog({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => void }) {
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel()
      }}
    >
      <div className="rounded-[8px] border border-white/10 bg-[#141416] max-w-sm w-full p-6 space-y-4 shadow-2xl" role="dialog">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-[5px] bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400">
            <ShieldAlert size={16} />
          </div>
          <h2 className="text-base font-semibold text-white font-heading">Sign out of session?</h2>
        </div>
        <p className="text-xs text-zinc-400 leading-relaxed font-sans">
          Your active session token will be cleared. Workspaces saved to your account will remain preserved.
        </p>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="rm-btn-secondary py-1.5 px-3" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="rm-btn-primary py-1.5 px-3" onClick={onConfirm}>
            Sign Out
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
