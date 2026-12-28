type LobbyAvatarProps = {
  initial: string
  size?: 28 | 32 | 36 | 64
  tone?: 'default' | 'accent'
  className?: string
  title?: string
}

/** Круглый аватар участника/героя. */
export function LobbyAvatar({
  initial,
  size = 32,
  tone = 'default',
  className = '',
  title,
}: LobbyAvatarProps) {
  const letter = initial.trim().slice(0, 1) || '·'
  return (
    <span
      className={`ui-lobby-avatar ui-lobby-avatar--${size}${
        tone === 'accent' ? ' ui-lobby-avatar--accent' : ''
      } ${className}`.trim()}
      title={title}
      aria-hidden={title ? undefined : true}
    >
      {letter}
    </span>
  )
}
