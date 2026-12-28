import type { ReactNode } from 'react'
import { ClassArt, resolveClassSymbolId } from './ClassArt'

export type CharacterTileSize = 'large' | 'medium' | 'compact'

type CharacterTileProps = {
  size?: CharacterTileSize
  name: string
  subtitle: string
  /** Короткий хвост мета-строки (год редакции): остаётся видимым, когда начало обрезается. */
  subtitleTail?: string | null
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

/** Плитка персонажа — Figma CharacterTile 289:732 (Large / Compact). */
export function CharacterTile({
  size = 'large',
  name,
  subtitle,
  subtitleTail = null,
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
  const art = showClassArt && resolveClassSymbolId(classNameForArt)

  return (
    <article className={`ui-character-tile ui-character-tile--${size} ${className}`.trim()}>
      {art ? (
        <div className="ui-character-tile__art plaque-art" aria-hidden="true">
          <ClassArt className={classNameForArt} size={compact ? 'compact' : 'large'} />
        </div>
      ) : null}
      <div className="ui-character-tile__header">
        <span className="ui-character-tile__avatar" aria-hidden="true">
          {avatarUrl ? (
            <img src={avatarUrl} alt="" />
          ) : (
            name.trim().slice(0, 1).toUpperCase() || '?'
          )}
        </span>
        <div className="ui-character-tile__info">
          <h3 className="ui-character-tile__name" title={name}>
            {name}
          </h3>
          {subtitleTail ? (
            <p
              className="ui-character-tile__sub ui-character-tile__sub--tail"
              title={subtitle ? `${subtitle} · ${subtitleTail}` : subtitleTail}
            >
              {subtitle ? <span className="ui-character-tile__sub-main">{subtitle}</span> : null}
              <span className="ui-character-tile__sub-tail">
                {subtitle ? ' · ' : ''}
                {subtitleTail}
              </span>
            </p>
          ) : (
            <p className="ui-character-tile__sub" title={subtitle}>
              {subtitle}
            </p>
          )}
          {!compact && hpLine ? (
            <p className="ui-character-tile__hp">
              {hpLine}
              {hpRatio != null ? (
                <span className="ui-character-tile__hp-track" aria-hidden="true">
                  <span style={{ width: `${Math.round(Math.min(1, Math.max(0, hpRatio)) * 100)}%` }} />
                </span>
              ) : null}
            </p>
          ) : null}
          {draft ? <span className="ui-character-tile__draft">Черновик</span> : null}
          {badge}
        </div>
        {menu ? <div className="ui-character-tile__menu">{menu}</div> : null}
      </div>
      <button type="button" className="ui-character-tile__action" onClick={onAction}>
        {actionLabel}
      </button>
    </article>
  )
}
