import { useAppState } from '../../state/AppState'

export function RepoMentorLogo({ compact = false }: { compact?: boolean }) {
  const { state } = useAppState()
  const isLight = state.theme === 'light'

  if (compact) {
    return (
      <span className="inline-flex items-center select-none">
        <img
          src={isLight ? '/repomentor-icon.png' : '/repomentor-icon-light.png'}
          alt="RepoMentor"
          className="w-7 h-7 object-contain shrink-0"
        />
      </span>
    )
  }

  return (
    <span className="inline-flex items-center select-none">
      <img
        src={isLight ? '/repomentor-logo.png' : '/repomentor-logo-light.png'}
        alt="RepoMentor"
        className="h-7 w-auto object-contain shrink-0"
      />
    </span>
  )
}
