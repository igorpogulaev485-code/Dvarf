import type { ReactNode } from 'react'
import { ClassArt } from './ClassArt'
import { LobbyAvatar } from './LobbyAvatar'

export type CharacterTileSize = 'large' | 'medium' | 'compact'

type CharacterTileProps = {
  size?: CharacterTileSize
  name: string
  subtitle: string
  hpLine?: string | null
  hpRatio?: number | null
  avatarUrl?: string | null
  draft?: boolean
  badge?: ReactNode
  menu?: ReactNode
  actionLabel?: string
  onAction?: () => void
  className?: string
  /** Класс для гравюры (RU/EN). */
  classNameForArt?: string | null
  showClassArt?: boolean
}

/**
 * Плитка «Мои персонажи» v2 — Figma 289:732 / CharacterTile.
 */
export function CharacterTile({
  size = 'large',
  name,
  subtitle,
  hpLine = null,
  hpRatio = null,
  avatarUrl = null,
  draft = false,
  badge = null,
  menu = null,
  actionLabel = 'Открыть',
  onAction,
  className = '',
  classNameForArt = null,
  showClassArt = true,
}: CharacterTileProps) {
  const compact = size === 'compact'
  const avatarPx: 36 | 64 = compact ? 36 : 64

  return (
    <article
      className={`ui-character-tile ui-character-tile--${size} v2-char-card ${className}`.trim()}
    >
      {showClassArt && classNameForArt ? (
        <div className="ui-character-tile__art plaque-art" aria-hidden="true">
          <ClassArt className={classNameForArt} size={compact ? 'compact' : 'large'} />
        </div>
      ) : null}
      <div className="ui-character-tile__header v2-char-card__top">
        {avatarUrl ? (
          <img
            className="v2-char-card__photo"
            src={avatarUrl}
            alt=""
            width={avatarPx}
            height={avatarPx}
          />
        ) : (
          <LobbyAvatar initial={name.slice(0, 1).toUpperCase() || '?'} size={avatarPx} />
        )}
        <div className="v2-char-card__copy">
          <h3>
            {name}
            {draft ? <span className="v2-char-card__draft">Черновик</span> : null}
          </h3>
          <p>{subtitle}</p>
          {hpLine ? (
            <div className="v2-char-card__hp-row">
              <span className="v2-char-card__hp">{hpLine}</span>
              {hpRatio != null ? (
                <span className="v2-char-card__hp-track" aria-hidden="true">
                  <span
                    className="v2-char-card__hp-fill"
                    style={{ width: `${Math.round(hpRatio * 100)}%` }}
                  />
                </span>
              ) : null}
            </div>
          ) : null}
          {badge}
        </div>
        {menu}
      </div>
      <button type="button" className="ui-character-tile__action" onClick={onAction}>
        {actionLabel}
      </button>
    </article>
  )
}