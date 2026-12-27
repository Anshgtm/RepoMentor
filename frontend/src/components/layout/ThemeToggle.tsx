import { Moon, Sun } from 'lucide-react'
import { useAppState } from '../../state/AppState'

export function ThemeToggle() {
  const { state, dispatch } = useAppState()
  const isLight = state.theme === 'light'

  return (
    <div
      role="group"
      aria-label="Theme switcher"
      className="inline-flex items-center p-0.5 rounded-full border border-white/10 bg-white/[0.04] shrink-0"
    >
      <button
        type="button"
        onClick={() => dispatch({ type: 'set-theme', theme: 'light' })}
        aria-label="Switch to light theme"
        aria-pressed={isLight}
        title="Warm Sandstone Light"
        className={`w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer ${
          isLight
            ? 'bg-white text-zinc-950 shadow-sm'
            : 'text-zinc-400 hover:text-white'
        }`}
      >
        <Sun size={13} />
      </button>
      <button
        type="button"
        onClick={() => dispatch({ type: 'set-theme', theme: 'dark' })}
        aria-label="Switch to dark theme"
        aria-pressed={!isLight}
        title="Carbon Dark"
        className={`w-7 h-7 rounded-full flex items-center justify-center transition-all cursor-pointer ${
          !isLight
            ? 'bg-white/[0.14] text-white shadow-sm'
            : 'text-zinc-400 hover:text-white'
        }`}
      >
        <Moon size={13} />
      </button>
    </div>
  )
}
