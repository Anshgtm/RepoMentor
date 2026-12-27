import { Link } from 'react-router-dom'
import { ArrowLeft, Check, Moon, Sun, Sliders } from 'lucide-react'
import { Shell } from '../components/layout/Shell'
import { useAppState } from '../state/AppState'

export function SettingsPage() {
  const { state, dispatch } = useAppState()

  return (
    <Shell>
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8 space-y-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs font-mono text-zinc-400 hover:text-white transition-colors"
        >
          <ArrowLeft size={13} />
          <span>Back to repository index</span>
        </Link>

        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white font-heading">
            Interface Preferences
          </h1>
          <p className="mt-2 text-sm text-zinc-400 max-w-xl leading-relaxed font-sans">
            Configure reading themes and typography contrast for extended code analysis and architectural reviews.
          </p>
        </div>

        <section className="rounded-xl border border-white/[0.08] bg-[#141416] p-6 sm:p-8 space-y-6 shadow-sm">
          <div className="flex items-start justify-between pb-4 border-b border-white/[0.08]">
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-white">Reading Contrast Mode</h2>
              <p className="text-xs text-zinc-400 mt-1">
                Preference is saved in browser localStorage for this device.
              </p>
            </div>
            <div className="p-2 border border-white/[0.08] bg-white/[0.04] text-zinc-400 rounded-md">
              <Sliders size={16} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <ThemeOption
              active={state.theme === 'dark'}
              icon={<Moon size={16} />}
              label="Carbon Dark"
              description="Low eye fatigue, high syntax contrast"
              onClick={() => dispatch({ type: 'set-theme', theme: 'dark' })}
            />
            <ThemeOption
              active={state.theme === 'light'}
              icon={<Sun size={16} />}
              label="Warm Sandstone Light"
              description="Warm parchment canvas with deep teal & bronze accents"
              onClick={() => dispatch({ type: 'set-theme', theme: 'light' })}
            />
          </div>

          <div className="pt-4 border-t border-white/[0.08] text-xs font-mono text-zinc-400 flex items-center justify-between">
            <span>Font Rendering: Inter &amp; JetBrains Mono</span>
            <span className="text-emerald-400">
              ACTIVE: {state.theme === 'light' ? 'WARM SANDSTONE' : 'CARBON DARK'}
            </span>
          </div>
        </section>
      </div>
    </Shell>
  )
}

function ThemeOption({
  active,
  icon,
  label,
  description,
  onClick,
}: {
  active: boolean
  icon: React.ReactNode
  label: string
  description: string
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`p-4 border text-left rounded-lg transition-colors flex items-start justify-between cursor-pointer ${
        active
          ? 'border-emerald-500/60 bg-emerald-500/[0.08]'
          : 'border-white/[0.08] bg-white/[0.02] hover:border-white/[0.16] hover:bg-white/[0.05]'
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`p-2 border rounded-md ${
            active
              ? 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10'
              : 'border-white/[0.08] text-zinc-400 bg-white/[0.04]'
          }`}
        >
          {icon}
        </span>
        <div>
          <strong className="block text-sm font-semibold text-white">{label}</strong>
          <small className="block text-xs text-zinc-400 mt-1 leading-relaxed">{description}</small>
        </div>
      </div>
      {active && <Check className="text-emerald-400 mt-1 shrink-0" size={16} />}
    </button>
  )
}
