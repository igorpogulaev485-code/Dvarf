import { useState } from 'react'
import type { UnlockedFeature } from '../../shared/dnd/classFeatures'
import { domainChannelEffect } from '../../shared/dnd/domainChannelEffect'
import {
  findFeatureResource,
  spendFeatureUse,
  spendRemaining,
} from '../../shared/dnd/featureResources'
import {
  harnessDivinePowerSlotCap,
  HARNESS_DIVINE_POWER_POOL_ID,
} from '../../shared/dnd/harnessDivinePower'
import {
  getFeaturePick,
  getFeaturePickList,
  setFeaturePick,
  toggleFeaturePickInList,
  type FeaturePicksState,
} from '../../shared/dnd/featurePicks'
import { wisdomSaveAlreadyGranted } from '../../shared/dnd/featureSaveProficiency'
import type { AppliedFeatGrant } from '../../shared/dnd/featGrants'
import { proficiencyBonusForTotalLevel } from '../../shared/dnd/classFeatures'
import type { ConcentrationState } from '../../shared/dnd/concentration'
import { setConcentration } from '../../shared/dnd/concentration'
import type { SheetResource } from '../../shared/dnd/rest'
import { RESISTANT_ARMOR_DAMAGE_TYPES } from '../../shared/dnd/artificerInfusions'
import { Button, Text } from '../../ui'
import {
  DRUIDIC_WARRIOR_CANTRIPS_ID,
  DRUIDIC_WARRIOR_LIMIT,
  DRUIDIC_WARRIOR_STYLE,
  druidicWarriorCantripOptions,
  isDruidicWarriorActive,
} from './druidicWarrior'
import {
  BLESSED_WARRIOR_CANTRIPS_ID,
  BLESSED_WARRIOR_LIMIT,
  BLESSED_WARRIOR_STYLE,
  blessedWarriorCantripOptions,
  isBlessedWarriorActive,
} from './blessedWarrior'
import {
  SUPERIOR_TECHNIQUE_STYLE,
  getSuperiorTechniqueManeuverId,
  isSuperiorTechniqueActive,
  setSuperiorTechniqueManeuver,
  superiorTechniqueManeuverOptions,
} from './superiorTechnique'
import {
  applyForgeBlessing,
  listForgeBlessingCandidates,
  reassignForgeBlessing,
  resolveForgeBlessingPinState,
} from './forgeBlessing'
import type { InventoryItem } from './inventory'
import type { SpellsState } from './spells'

type ExtraProps = {
  feature: UnlockedFeature
  classSlug: string
  resources: SheetResource[]
  onResourcesChange: (resources: SheetResource[]) => void
  spells: SpellsState
  onSpellsChange: (spells: SpellsState) => void
  characterLevel: number
  inventoryItems: InventoryItem[]
  onInventoryChange?: (items: InventoryItem[]) => void
  concentration: ConcentrationState | null
  onConcentrationChange?: (next: ConcentrationState | null) => void
  onToast?: (message: string) => void
  featurePicks: FeaturePicksState
  onFeaturePicksChange: (picks: FeaturePicksState) => void
  classes: Array<{ name: string }>
  featGrants: Array<Pick<AppliedFeatGrant, 'applied'>>
  unlocked: Array<Pick<UnlockedFeature, 'id' | 'save_proficiency'>>
  forgeBlessingPinnedItemId?: string | null
  onForgeBlessingPinnedItemIdChange?: (itemId: string | null) => void
  onOpenChannelDivinity?: (channelResourceId: string) => void
  onFeatureBuffApply?: (input: {
    featureId: string
    featureNameRu: string
    classEntryId: string
    classLevel: number
    option?: string | null
  }) => void
}

function markActive(
  resources: SheetResource[],
  poolId: string,
  label: string,
  featureId: string,
): SheetResource[] {
  return resources.map((row) =>
    row.id === poolId ? { ...row, activeLabel: label, activeFeatureId: featureId } : row,
  )
}

export function isPack03CustomSpend(featureId: string): boolean {
  return (
    featureId === 'cd_harness_divine_power' ||
    featureId === 'blessing_of_the_forge' ||
    domainChannelEffect(featureId) != null
  )
}

export function Pack03FeatureExtras(props: ExtraProps) {
  const effect = domainChannelEffect(props.feature.id)
  if (props.feature.id === 'cd_harness_divine_power') return <HarnessControls {...props} />
  if (props.feature.id === 'dampen_elements') return <DampenElementsControls {...props} />
  if (props.feature.id === 'blessing_of_the_forge') return <ForgeControls {...props} />
  if (effect) return <ChannelControls {...props} effectTitle={effect.title} />
  if (props.feature.id === 'iron_mind') return <IronMindControls {...props} />
  if (props.feature.id === 'fighting_style_ranger') return <DruidicWarriorCantrips {...props} />
  if (props.feature.id === 'fighting_style_paladin') return <BlessedWarriorCantrips {...props} />
  if (
    props.feature.id === 'fighting_style' ||
    props.feature.id === 'fighting_style_fighter' ||
    props.feature.id === 'additional_fighting_style'
  ) {
    return <SuperiorTechniqueManeuver {...props} />
  }
  return null
}

/** Read-only hint: spend only via Channel Divinity dialog / item CD view. */
function HarnessControls({
  feature,
  classSlug,
  resources,
  characterLevel,
  onOpenChannelDivinity,
  onToast,
}: ExtraProps) {
  const daily = findFeatureResource(
    resources,
    classSlug,
    HARNESS_DIVINE_POWER_POOL_ID,
    feature.classEntryId,
  )
  const channel = findFeatureResource(
    resources,
    classSlug,
    'channel_divinity',
    feature.classEntryId,
  )
  const cap = harnessDivinePowerSlotCap(proficiencyBonusForTotalLevel(characterLevel))
  const dailyLeft = spendRemaining(daily)
  const channelLeft = spendRemaining(channel)

  const canOpen = Boolean(channel?.id && onOpenChannelDivinity)

  return (
    <div className="feature-resource">
      <Text tone="muted">
        Бонусное действие: потрать заряд Божественного канала и дневной заряд, чтобы вернуть
        потраченную ячейку (круг 1–{cap}). Дневных {dailyLeft}/{daily?.max ?? 0} · канал{' '}
        {channelLeft}/{channel?.max ?? 0}.
      </Text>
      <div className="feature-resource__actions">
        <Button
          type="button"
          disabled={!canOpen}
          onClick={() => {
            if (!channel?.id) {
              onToast?.('Пул Божественного канала не найден')
              return
            }
            onOpenChannelDivinity?.(channel.id)
          }}
        >
          Вернуть ячейку…
        </Button>
      </div>
    </div>
  )
}

const DAMPEN_ELEMENT_IDS = ['acid', 'cold', 'fire', 'lightning', 'thunder'] as const

function DampenElementsControls({
  feature,
  featurePicks,
  onFeaturePicksChange,
  onFeatureBuffApply,
  onToast,
}: ExtraProps) {
  const [element, setElement] = useState('fire')
  return (
    <div className="feature-resource">
      <Text tone="muted">
        Реакция: существо в 30 фт. получает сопротивление выбранному типу урона до конца
        следующего хода.
      </Text>
      <label className="feature-resource__select">
        <span className="sr-only">Тип урона</span>
        <select
          className="play-select"
          value={element}
          onChange={(event) => {
            const next = event.target.value
            setElement(next)
            onFeaturePicksChange(
              setFeaturePick(featurePicks, feature.classEntryId, 'dampen_element_type', next),
            )
          }}
        >
          {DAMPEN_ELEMENT_IDS.map((id) => {
            const label =
              RESISTANT_ARMOR_DAMAGE_TYPES.find((row) => row.id === id)?.nameRu ?? id
            return (
              <option key={id} value={id}>
                {label}
              </option>
            )
          })}
        </select>
      </label>
      <div className="feature-resource__actions">
        <Button
          type="button"
          onClick={() => {
            if (!onFeatureBuffApply) {
              onToast?.('Применение недоступно на этом экране')
              return
            }
            onFeatureBuffApply({
              featureId: feature.id,
              featureNameRu: feature.name_ru,
              classEntryId: feature.classEntryId,
              classLevel: feature.classLevel,
              option: element,
            })
            onToast?.('Приглушение стихий: сопротивление на цель')
          }}
        >
          Реакция: сопротивление
        </Button>
      </div>
    </div>
  )
}

function ForgeControls({
  feature,
  classSlug,
  resources,
  onResourcesChange,
  inventoryItems,
  onInventoryChange,
  onToast,
  forgeBlessingPinnedItemId = null,
  onForgeBlessingPinnedItemIdChange,
}: ExtraProps) {
  const pinState = resolveForgeBlessingPinState(inventoryItems, forgeBlessingPinnedItemId)
  const candidates = listForgeBlessingCandidates(inventoryItems)
  const selectRows: Array<{ id: string; name: string; suffix: string }> = []
  if (pinState.status === 'active') {
    selectRows.push({
      id: pinState.itemId,
      name: pinState.name,
      suffix: ' · сейчас · закреплён',
    })
  }
  for (const row of candidates) {
    if (selectRows.some((s) => s.id === row.id)) continue
    selectRows.push({
      id: row.id,
      name: row.name,
      suffix: `${row.kind === 'armor' ? ' · +1 КД' : ' · +1 атака и урон'}${
        forgeBlessingPinnedItemId === row.id ? ' · закреплён' : ''
      }`,
    })
  }
  const preferred =
    forgeBlessingPinnedItemId &&
    selectRows.some((row) => row.id === forgeBlessingPinnedItemId)
      ? forgeBlessingPinnedItemId
      : (selectRows[0]?.id ?? '')
  const [itemId, setItemId] = useState(preferred)
  const [remember, setRemember] = useState(Boolean(forgeBlessingPinnedItemId))
  const pool = feature.resource?.pool_id
    ? findFeatureResource(resources, classSlug, feature.resource.pool_id, feature.classEntryId)
    : null
  const left = spendRemaining(pool)
  const picked = selectRows.some((row) => row.id === itemId) ? itemId : preferred
  const retarget =
    pinState.status === 'active' && Boolean(picked) && picked !== pinState.itemId
  const canFirstBless = Boolean(pool && left > 0 && picked && onInventoryChange)
  const canRetarget = Boolean(pool && retarget && onInventoryChange && remember)

  return (
    <div className="feature-resource">
      <Text tone="muted">
        Немагические оружие или доспех. Без закрепления бонус спадает на продолжительном отдыхе.
        Закреплённый предмет не слетает: hot-бар всегда «потрачено», смена только здесь.
      </Text>
      {pinState.status === 'active' ? (
        <Text tone="muted">Сейчас закреплено: «{pinState.name}».</Text>
      ) : null}
      {selectRows.length === 0 ? (
        <Text tone="muted">В инвентаре нет подходящего немагического оружия или доспеха.</Text>
      ) : (
        <>
          <label className="feature-resource__select">
            <span className="sr-only">Предмет благословения</span>
            <select
              className="play-select"
              value={picked}
              onChange={(event) => setItemId(event.target.value)}
            >
              {selectRows.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                  {row.suffix}
                </option>
              ))}
            </select>
          </label>
          <label className="feature-resource__select">
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => {
                const next = event.target.checked
                setRemember(next)
                if (!next && forgeBlessingPinnedItemId) {
                  onForgeBlessingPinnedItemIdChange?.(null)
                }
              }}
            />{' '}
            Запомнить предмет (не слетает после отдыха; hot всегда потрачен)
          </label>
        </>
      )}
      <div className="feature-resource__actions">
        <Button
          type="button"
          disabled={retarget ? !canRetarget : !canFirstBless}
          onClick={() => {
            if (!pool || !picked || !onInventoryChange) return
            if (retarget) {
              const applied = reassignForgeBlessing(inventoryItems, picked)
              if (!applied.ok) {
                onToast?.(applied.reason)
                return
              }
              const label = `Благословение кузницы: «${
                selectRows.find((row) => row.id === picked)?.name ?? 'предмет'
              }» закреплено`
              onForgeBlessingPinnedItemIdChange?.(picked)
              onInventoryChange(applied.items)
              onResourcesChange(
                resources.map((row) =>
                  row.id === pool.id
                    ? { ...row, used: row.max, activeLabel: label }
                    : row,
                ),
              )
              onToast?.(label)
              return
            }
            const applied = applyForgeBlessing(inventoryItems, picked)
            if (!applied.ok) {
              onToast?.(applied.reason)
              return
            }
            const spent = spendFeatureUse({ resources, feature, classSlug })
            if (!spent.ok) {
              onToast?.(spent.message)
              return
            }
            if (remember) onForgeBlessingPinnedItemIdChange?.(picked)
            onInventoryChange(applied.items)
            onResourcesChange(
              markActive(spent.resources, pool.id, applied.message, feature.id),
            )
            onToast?.(applied.message)
          }}
        >
          {retarget ? 'Сменить предмет' : 'Благословить'}
        </Button>
      </div>
    </div>
  )
}

function ChannelControls({
  feature,
  classSlug,
  resources,
  onResourcesChange,
  concentration,
  onConcentrationChange,
  onToast,
  effectTitle,
}: ExtraProps & { effectTitle: string }) {
  const spec = domainChannelEffect(feature.id)
  const [confirmSwap, setConfirmSwap] = useState(false)
  if (!spec) return null
  const effectSpec = spec
  const pool = feature.resource?.pool_id
    ? findFeatureResource(resources, classSlug, feature.resource.pool_id, feature.classEntryId)
    : null
  const left = spendRemaining(pool)
  const detail = spec.detail(feature.classLevel)
  const needsSwap = Boolean(
    effectSpec.concentration &&
      concentration &&
      concentration.name.trim() !== effectSpec.title,
  )

  function commit() {
    if (!pool) {
      onToast?.('Пул ещё не синхронизирован')
      return
    }
    const spent = spendFeatureUse({ resources, feature, classSlug })
    if (!spent.ok) {
      onToast?.(spent.message)
      return
    }
    onResourcesChange(
      markActive(spent.resources, pool.id, `${effectSpec.title}: ${detail}`, feature.id),
    )
    if (effectSpec.concentration) {
      onConcentrationChange?.(
        setConcentration({ spellId: `feature:${feature.id}`, name: effectSpec.title }),
      )
    }
    setConfirmSwap(false)
    onToast?.(`${effectTitle}: ${detail}`)
  }

  const summary = String(feature.summary_ru ?? '').trim()
  const showDetail = detail.trim() !== summary

  return (
    <div className="feature-resource">
      {showDetail ? <Text tone="muted">{detail}</Text> : null}
      {pool?.activeLabel ? (
        <Text>
          Сейчас: <strong>{pool.activeLabel}</strong>
        </Text>
      ) : null}
      {confirmSwap ? (
        <Text>
          Сменить концентрацию с «{concentration?.name}» на «{spec.title}»? Заряд спишется после
          подтверждения.
        </Text>
      ) : null}
      <div className="feature-resource__actions">
        {confirmSwap ? (
          <>
            <Button type="button" onClick={commit}>
              Сменить концентрацию
            </Button>
            <Button type="button" variant="secondary" onClick={() => setConfirmSwap(false)}>
              Отмена
            </Button>
          </>
        ) : (
          <Button
            type="button"
            disabled={left <= 0}
            onClick={() => {
              if (needsSwap) {
                setConfirmSwap(true)
                return
              }
              commit()
            }}
          >
            Использовать
          </Button>
        )}
      </div>
    </div>
  )
}

function IronMindControls({
  feature,
  classes,
  featGrants,
  featurePicks,
  onFeaturePicksChange,
  onToast,
  unlocked,
}: ExtraProps) {
  const already = wisdomSaveAlreadyGranted({
    classes,
    featGrants,
    features: unlocked,
  })
  const pick = getFeaturePick(featurePicks, feature.classEntryId, 'iron_mind_save')
  if (!already) {
    return (
      <div className="feature-resource">
        <Text>Спасбросок Мудрости выдан автоматически.</Text>
      </div>
    )
  }
  return (
    <div className="feature-resource">
      <Text tone="muted">
        Владение Мудростью уже есть. Выбери Интеллект или Харизму (XGE).
      </Text>
      <div className="feature-resource__actions">
        {(
          [
            ['intelligence', 'Интеллект'],
            ['charisma', 'Харизма'],
          ] as const
        ).map(([id, label]) => (
          <Button
            key={id}
            type="button"
            disabled={pick === id}
            onClick={() => {
              onFeaturePicksChange(
                setFeaturePick(featurePicks, feature.classEntryId, 'iron_mind_save', id),
              )
              onToast?.(`Железный разум: спасбросок ${label}`)
            }}
          >
            {pick === id ? `✓ ${label}` : label}
          </Button>
        ))}
      </div>
    </div>
  )
}

function DruidicWarriorCantrips({
  feature,
  featurePicks,
  onFeaturePicksChange,
  onToast,
}: ExtraProps) {
  const style = getFeaturePick(featurePicks, feature.classEntryId, feature.id)
  if (style !== DRUIDIC_WARRIOR_STYLE && !isDruidicWarriorActive(featurePicks, feature.classEntryId)) {
    return null
  }
  const selected = getFeaturePickList(
    featurePicks,
    feature.classEntryId,
    DRUIDIC_WARRIOR_CANTRIPS_ID,
  )
  const options = druidicWarriorCantripOptions()
  return (
    <div className="feature-resource">
      <Text>
        Заговоры друида ({selected.length}/{DRUIDIC_WARRIOR_LIMIT}), базовая характеристика МУД, вне
        лимита. При новом уровне следопыта можно заменить один: сними и выбери другой.
      </Text>
      <div className="feature-resource__actions">
        {options.map((option) => {
          const on = selected.includes(option.id)
          return (
            <Button
              key={option.id}
              type="button"
              onClick={() => {
                const next = toggleFeaturePickInList(
                  featurePicks,
                  feature.classEntryId,
                  DRUIDIC_WARRIOR_CANTRIPS_ID,
                  option.id,
                  DRUIDIC_WARRIOR_LIMIT,
                )
                onFeaturePicksChange(next)
                onToast?.(`Воин-друид: ${option.label}`)
              }}
            >
              {on ? `✓ ${option.label}` : option.label}
            </Button>
          )
        })}
      </div>
    </div>
  )
}

function BlessedWarriorCantrips({
  feature,
  featurePicks,
  onFeaturePicksChange,
  onToast,
}: ExtraProps) {
  const style = getFeaturePick(featurePicks, feature.classEntryId, feature.id)
  if (style !== BLESSED_WARRIOR_STYLE && !isBlessedWarriorActive(featurePicks, feature.classEntryId)) {
    return null
  }
  const selected = getFeaturePickList(
    featurePicks,
    feature.classEntryId,
    BLESSED_WARRIOR_CANTRIPS_ID,
  )
  const options = blessedWarriorCantripOptions()
  return (
    <div className="feature-resource">
      <Text>
        Заговоры жреца ({selected.length}/{BLESSED_WARRIOR_LIMIT}), базовая характеристика ХАР, вне
        лимита. При новом уровне паладина можно заменить один: сними и выбери другой.
      </Text>
      <div className="feature-resource__actions">
        {options.map((option) => {
          const on = selected.includes(option.id)
          return (
            <Button
              key={option.id}
              type="button"
              onClick={() => {
                const next = toggleFeaturePickInList(
                  featurePicks,
                  feature.classEntryId,
                  BLESSED_WARRIOR_CANTRIPS_ID,
                  option.id,
                  BLESSED_WARRIOR_LIMIT,
                )
                onFeaturePicksChange(next)
                onToast?.(`Благословенный воин: ${option.label}`)
              }}
            >
              {on ? `✓ ${option.label}` : option.label}
            </Button>
          )
        })}
      </div>
    </div>
  )
}

function SuperiorTechniqueManeuver({
  feature,
  featurePicks,
  onFeaturePicksChange,
  onToast,
}: ExtraProps) {
  const style = getFeaturePick(featurePicks, feature.classEntryId, feature.id)
  if (
    style !== SUPERIOR_TECHNIQUE_STYLE &&
    !isSuperiorTechniqueActive(featurePicks, feature.classEntryId)
  ) {
    return null
  }
  const selected = getSuperiorTechniqueManeuverId(featurePicks, feature.classEntryId)
  const options = superiorTechniqueManeuverOptions()
  return (
    <div className="feature-resource">
      <Text>
        Превосходная техника: один приём + кость превосходства к6 (складывается с костями Мастера
        боевых искусств).
      </Text>
      <div className="feature-resource__actions">
        {options.map((option) => {
          const on = selected === option.id
          return (
            <Button
              key={option.id}
              type="button"
              onClick={() => {
                const next = setSuperiorTechniqueManeuver(
                  featurePicks,
                  feature.classEntryId,
                  on ? null : option.id,
                )
                onFeaturePicksChange(next)
                onToast?.(
                  on
                    ? 'Превосходная техника: приём снят'
                    : `Превосходная техника: ${option.label}`,
                )
              }}
            >
              {on ? `✓ ${option.label}` : option.label}
            </Button>
          )
        })}
      </div>
    </div>
  )
}
