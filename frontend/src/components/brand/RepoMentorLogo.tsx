export function RepoMentorLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 font-mono text-sm tracking-tight select-none">
      <img
        src="/repomentor-mark.svg"
        alt="RepoMentor"
        className="w-7 h-7 shrink-0 shadow-sm"
      />
      {!compact && (
        <span className="font-heading font-semibold text-white tracking-tight text-sm">
          RepoMentor
        </span>
      )}
    </span>
  )
}
