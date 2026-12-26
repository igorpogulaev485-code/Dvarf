/**
 * 2014 artificer feature use — edition branch only.
 */

import { useState } from 'react'
import { Button, Dialog, Field, SegmentedControl, Stack, Text } from '../../ui'
import type { SheetResource } from '../../shared/dnd/rest'
import type { SpellsState } from './spells'
import { spendSpellSlot } from '../../shared/dnd/spells'
import { restorativeReagentsTempHp } from '../../shared/dnd/b06BuffSpecs'
import type { FeaturePicksState } from '../../shared/dnd/featurePicks'
import { rollDiceNotation } from '../../shared/dnd/activeEffects'
import { eldritchCannonStats2014, readCannonTypePick } from '../../shared/dnd/artificer2014Features'
import {
  applyArtificer2014FeatureUse,
  arcaneJoltDice,
  cannonActionSummary,
  cannonModeLabel,
  ELIXIR_EFFECTS_2014,
  findArtificerPool2014,
  readSpellStoringItemId,
  readSpellStoringSpell,
  rollArcaneJolt,
  spellStoringMaxUses,
  writeSpellStoringPicks,
  type Artificer2014UseResult,
  type ElixirEffect2014,
} from '../../shared/dnd/artificer2014UseFeatures'
import type { ArtificerFeatureRequest } from './Artificer2024UseDialog'

export type { ArtificerFeatureRequest }

type InventoryPick = { id: string; name: string }

const SSI_SPELLS_2014: Array<{ id: string; label: string }> = [
  { id: 'cure-wounds', label: 'Лечение ран (1)' },
  { id: 'faerie-fire', label: 'Огонь фей (1)' },
  { id: 'grease', label: 'Смазка (1)' },
  { id: 'jump', label: 'Прыжок (1)' },
  { id: 'longstrider', label: 'Скороход (1)' },
  { id: 'heat-metal', label: 'Раскалённый металл (2)' },
  { id: 'invisibility', label: 'Невидимость (2)' },
  { id: 'web', label: 'Паутина (2)' },
]

type Props = {
  open: boolean
  request: ArtificerFeatureRequest | null
  resources: SheetResource[]
  artificerLevel: number
  intScore?: number
  proficiencyBonus?: number
  featurePicks: FeaturePicksState
  onFeaturePicksChange: (picks: FeaturePicksState) => void
  inventoryItems: InventoryPick[]
  spells?: SpellsState
  onSpellsChange?: (spells: SpellsState) => void
  hasRestorativeReagents?: boolean
  onConfirm: (result: Artificer2014UseResult) => void
  onClose: () => void
  onToast?: (message: string) => void
}

function intMod(score: number): number {
  return Math.floor((score - 10) / 2)
}

export function Artificer2014UseDialog({
  open,
  request,
  resources,
  artificerLevel,
  intScore = 10,
  proficiencyBonus = 2,
  featurePicks,
  onFeaturePicksChange,
  inventoryItems,
  spells,
  onSpellsChange,
  hasRestorativeReagents = false,
  onConfirm,
  onClose,
  onToast,
}: Props) {
  const [mode, setMode] = useState<'spend' | 'refund'>('spend')
  const [elixirEffect, setElixirEffect] = useState<ElixirEffect2014>('healing')
  const [joltMode, setJoltMode] = useState<'damage' | 'heal'>('damage')

  if (!request) return null

  const fid = request.featureId.replace(/-/g, '_')
  const im = intMod(intScore)

  if (fid === 'spell_storing_item') {
    const spell = readSpellStoringSpell(featurePicks, request.classEntryId)
    const itemId = readSpellStoringItemId(featurePicks, request.classEntryId)
    const pool = findArtificerPool2014(resources, 'spell_storing_item', request.classEntryId)
    const max = pool?.max ?? spellStoringMaxUses(intScore)
    const left = pool ? Math.max(0, pool.max - pool.used) : max
    return (
      <Dialog
        open={open}
        title="Предмет, хранящий заклинание"
        primaryLabel="Готово"
        secondaryLabel="Закрыть"
        onPrimary={onClose}
        onSecondary={onClose}
      >
        <Stack gap={12}>
          <Text tone="muted">
            Заряды: {left}/{max} (2 × мод. Инт, мин. 2; не восстанавливаются)
          </Text>
          <Field label="Заклинание (1–2 круг, 1 действие)">
            <div className="sheet-chip-row">
              {SSI_SPELLS_2014.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  className={`sheet-chip${spell === row.id ? ' is-on' : ''}`}
                  onClick={() =>
                    onFeaturePicksChange(
                      writeSpellStoringPicks(
                        featurePicks,
                        request.classEntryId,
                        row.id,
                        itemId,
                      ),
                    )
                  }
                >
                  {row.label}
                </button>
              ))}
            </div>
          </Field>
          <Field label="Предмет на листе">
            <div className="sheet-chip-row">
              {inventoryItems.map((row) => (
                <button
                  key={row.id}
                  type="button"
                  className={`sheet-chip${itemId === row.id ? ' is-on' : ''}`}
                  onClick={() =>
                    onFeaturePicksChange(
                      writeSpellStoringPicks(
                        featurePicks,
                        request.classEntryId,
                        spell,
                        row.id,
                      ),
                    )
                  }
                >
                  {row.name}
                </button>
              ))}
            </div>
          </Field>
        </Stack>
      </Dialog>
    )
  }

  if (fid === 'experimental_elixir') {
    const pool = findArtificerPool2014(resources, 'experimental_elixir', request.classEntryId)
    const left = pool ? Math.max(0, pool.max - pool.used) : 0
    return (
      <Dialog
        open={open}
        title="Экспериментальный эликсир"
        primaryLabel="Закрыть"
        secondaryLabel="Отмена"
        onPrimary={onClose}
        onSecondary={onClose}
      >
        <Stack gap={12}>
          {pool ? (
            <Text tone="muted">
              Пул: {left}/{pool.max}
            </Text>
          ) : null}
          <Text>Выбери эффект (без случайного 1к6):</Text>
          <div className="sheet-chip-row">
            {ELIXIR_EFFECTS_2014.map((row) => (
              <button
                key={row.id}
                type="button"
                className={`sheet-chip${elixirEffect === row.id ? ' is-on' : ''}`}
                onClick={() => setElixirEffect(row.id)}
              >
                {row.nameRu}
              </button>
            ))}
          </div>
          <Field label="Пул">
            <SegmentedControl
              value={mode}
              onChange={(v) => setMode(v as 'spend' | 'refund')}
              options={[
                { id: 'spend', label: 'Потратить' },
                { id: 'refund', label: 'Вернуть' },
              ]}
              aria-label="Пул эликсира"
            />
          </Field>
          <Button
            type="button"
            variant="primary"
            disabled={mode === 'refund' ? !pool || pool.used <= 0 : false}
            onClick={() => {
              if (!pool) {
                onToast?.('Пул эликсира не найден')
                return
              }
              const leftFree = Math.max(0, pool.max - pool.used)
              let nextResources = resources
              let nextSpells = spells
              let viaSlot = false
              if (mode === 'refund') {
                const spent = applyArtificer2014FeatureUse({
                  featureId: fid,
                  resourceId: request.resourceId,
                  resources,
                  classEntryId: request.classEntryId,
                  refund: true,
                  poolId: 'experimental_elixir',
                })
                if (!spent.ok) {
                  onToast?.(spent.message ?? 'Не удалось')
                  return
                }
                onConfirm(spent)
                return
              }
              if (leftFree > 0) {
                const spent = applyArtificer2014FeatureUse({
                  featureId: fid,
                  resourceId: request.resourceId,
                  resources,
                  classEntryId: request.classEntryId,
                  poolId: 'experimental_elixir',
                })
                if (!spent.ok) {
                  onToast?.(spent.message ?? 'Не удалось')
                  return
                }
                nextResources = spent.resources
              } else {
                if (!spells || !onSpellsChange) {
                  onToast?.('Свободные эликсиры кончились — нужна ячейка 1 круга')
                  return
                }
                const slotSpend = spendSpellSlot(spells.slots, 1)
                if (!slotSpend.ok) {
                  onToast?.('Нет ячейки 1 круга для доп. эликсира')
                  return
                }
                nextSpells = { ...spells, slots: slotSpend.slots }
                viaSlot = true
              }
              const row = ELIXIR_EFFECTS_2014.find((r) => r.id === elixirEffect)!
              let healAmount: number | undefined
              if (row.id === 'healing') {
                healAmount = rollDiceNotation('2d4') + Math.max(1, im)
              }
              const tempHp = hasRestorativeReagents
                ? restorativeReagentsTempHp(im, Math.random)
                : undefined
              onConfirm({
                ok: true,
                resources: nextResources,
                healAmount,
                tempHp,
                b06FeatureId: 'experimental_elixir',
                b06Option: row.b06,
                feedLineRu: `Эликсир: ${row.nameRu}${
                  healAmount ? ` · лечение ${healAmount}` : ''
                }${tempHp ? ` · вр. хиты ${tempHp}` : ''}${
                  viaSlot ? ' · за ячейку 1 круга' : ''
                }`,
              })
              if (viaSlot && nextSpells && onSpellsChange) onSpellsChange(nextSpells)
            }}
          >
            {left === 0 && mode === 'spend'
              ? 'Применить (ячейка 1 круга)'
              : 'Применить выбранный эликсир'}
          </Button>
        </Stack>
      </Dialog>
    )
  }

  if (fid === 'arcane_jolt') {
    const pool = findArtificerPool2014(resources, 'arcane_jolt', request.classEntryId)
    const left = pool ? Math.max(0, pool.max - pool.used) : 0
    return (
      <Dialog open={open} title="Магический импульс" primaryLabel="Закрыть" onPrimary={onClose}>
        <Stack gap={12}>
          <Text tone="muted">
            Раз в ход после попадания · {left}/{pool?.max ?? 0} · кости {arcaneJoltDice(artificerLevel)}
          </Text>
          <SegmentedControl
            value={joltMode}
            onChange={(v) => setJoltMode(v as 'damage' | 'heal')}
            options={[
              { id: 'damage', label: 'Урон силовой' },
              { id: 'heal', label: 'Лечение союзнику' },
            ]}
            aria-label="Режим магического импульса"
          />
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              const spent = applyArtificer2014FeatureUse({
                featureId: fid,
                resourceId: request.resourceId,
                resources,
                classEntryId: request.classEntryId,
                poolId: 'arcane_jolt',
              })
              if (!spent.ok) {
                onToast?.(spent.message ?? 'Нет зарядов')
                return
              }
              const rolled = rollArcaneJolt(artificerLevel, joltMode)
              onConfirm({
                ...spent,
                healAmount: joltMode === 'heal' ? rolled.total : undefined,
                feedLineRu: rolled.feedLineRu,
              })
            }}
          >
            Бросить {arcaneJoltDice(artificerLevel)}
          </Button>
        </Stack>
      </Dialog>
    )
  }

  if (fid === 'eldritch_cannon') {
    const cannonKind = readCannonTypePick(featurePicks, request.classEntryId) || 'protector'
    const stats = eldritchCannonStats2014({
      artificerLevel,
      intMod: im,
      proficiencyBonus,
    })
    const summary = cannonActionSummary({
      mode: cannonKind,
      artificerLevel,
      intMod: im,
      proficiencyBonus,
    })
    const pool = findArtificerPool2014(resources, 'eldritch_cannon', request.classEntryId)
    const left = pool ? Math.max(0, pool.max - pool.used) : 0
    return (
      <Dialog open={open} title="Мистическая пушка" primaryLabel="Закрыть" onPrimary={onClose}>
        <Stack gap={12}>
          <Text>
            Тип из специальности: <strong>{cannonModeLabel(cannonKind)}</strong>
          </Text>
          <Text tone="muted">
            КД {stats.ac} · хиты {stats.hp} · пул {left}/{pool?.max ?? 1}
          </Text>
          <Text>{summary}</Text>
          {cannonKind === 'protector' ? (
            <Button
              type="button"
              onClick={() => {
                const spent = applyArtificer2014FeatureUse({
                  featureId: 'eldritch_cannon_protector',
                  resourceId: request.resourceId,
                  resources,
                  classEntryId: request.classEntryId,
                  poolId: 'eldritch_cannon',
                })
                if (!spent.ok) {
                  onToast?.(spent.message ?? 'Нет активаций')
                  return
                }
                const temp = rollDiceNotation('1d8') + im
                onConfirm({
                  ...spent,
                  b06FeatureId: 'eldritch_cannon_protector',
                  b06Option: String(temp),
                  feedLineRu: `Защитник: ${temp} временных хитов`,
                })
              }}
            >
              Защитник — выдать временные хиты
            </Button>
          ) : cannonKind === 'flamethrower' ? (
            <Button
              type="button"
              onClick={() => {
                const spent = applyArtificer2014FeatureUse({
                  featureId: fid,
                  resourceId: request.resourceId,
                  resources,
                  classEntryId: request.classEntryId,
                  poolId: 'eldritch_cannon',
                })
                if (!spent.ok) {
                  onToast?.(spent.message ?? 'Нет активаций')
                  return
                }
                const dmg = rollDiceNotation(stats.damageDice)
                const dc = 8 + im + proficiencyBonus
                onConfirm({
                  ...spent,
                  feedLineRu: `Огнемёт: ${stats.damageDice} огнём (бросок ${dmg}), спас Ловк. Сл ${dc}`,
                })
              }}
            >
              Огнемёт — бросить урон
            </Button>
          ) : (
            <Button
              type="button"
              onClick={() => {
                const spent = applyArtificer2014FeatureUse({
                  featureId: fid,
                  resourceId: request.resourceId,
                  resources,
                  classEntryId: request.classEntryId,
                  poolId: 'eldritch_cannon',
                })
                if (!spent.ok) {
                  onToast?.(spent.message ?? 'Нет активаций')
                  return
                }
                const dmg = rollDiceNotation(stats.damageDice)
                const atk = proficiencyBonus + im
                onConfirm({
                  ...spent,
                  feedLineRu: `Баллиста: +${atk}, ${stats.damageDice} силовым (бросок ${dmg})`,
                })
              }}
            >
              Баллиста — бросить атаку/урон
            </Button>
          )}
        </Stack>
      </Dialog>
    )
  }

  if (fid === 'soul_of_artifice') {
    return (
      <Dialog open={open} title="Душа изобретения" primaryLabel="Понятно" onPrimary={onClose}>
        <Text>
          +1 ко всем спасброскам за каждый настроенный магический предмет (кнопка «Применить эффект» на
          карточке). При 0 хитов — реакция: прекратить одну инфузию и остаться на 1 хите (см. активные
          эффекты).
        </Text>
      </Dialog>
    )
  }

  if (fid === 'restorative_reagents') {
    const pool = findArtificerPool2014(resources, 'restorative_reagents', request.classEntryId)
    const left = pool ? Math.max(0, pool.max - pool.used) : 0
  return (
      <Dialog
        open={open}
        title="Восстанавливающие реагенты"
        primaryLabel="Закрыть"
        onPrimary={onClose}
      >
        <Stack gap={12}>
          {pool ? (
            <Text tone="muted">
              Малое восстановление: {left}/{pool.max} за прод. отдых
            </Text>
          ) : null}
          <Text>
            Когда кто-то пьёт эликсир — он получает 2к6+Инт временных хитов (это в диалоге эликсира).
            Бесплатное «Малое восстановление» без ячейки, фокус — инструменты алхимика.
          </Text>
          <Button
            type="button"
            variant="primary"
            disabled={!pool || pool.used >= pool.max}
            onClick={() => {
              const spent = applyArtificer2014FeatureUse({
                featureId: fid,
                resourceId: request.resourceId,
                resources,
                classEntryId: request.classEntryId,
                poolId: 'restorative_reagents',
              })
              if (!spent.ok) {
                onToast?.(spent.message ?? 'Нет использований')
                return
              }
              onConfirm({
                ...spent,
                feedLineRu: 'Малое восстановление (реагенты) · −1 заряд',
              })
            }}
          >
            Потратить заряд (малое восстановление)
          </Button>
        </Stack>
      </Dialog>
    )
  }

  if (fid === 'steel_defender') {
    return (
      <Dialog
        open={open}
        title="Стальной защитник"
        primaryLabel="Готово"
        onPrimary={onClose}
        onSecondary={onClose}
      >
        <Stack gap={12}>
          <Text>
            На карточке напарника: «Ремонт» (бонусное, 3/день), «Отражение атаки» (реакция), «Вернуть»
            после 0 хитов (действие, инструменты кузнеца + ячейка 1+ круга, через 1 мин. полные хиты).
          </Text>
          <Text tone="muted">
            После долгого отдыха — новый защитник с полными хитами. Пул на карточке умения не заменяет
            возврат.
          </Text>
        </Stack>
      </Dialog>
    )
  }

  if (fid === 'magic_item_savant' || fid === 'magic_item_master') {
    return (
      <Dialog
        open={open}
        title={request.name}
        primaryLabel="Готово"
        onPrimary={onClose}
        onSecondary={onClose}
      >
        <Text>
          Настройка игнорирует требования класса, расы, заклинаний и уровня. Выбери предмет в блоке
          «Настроенные» — ограничения расы/класса не блокируют слот.
        </Text>
      </Dialog>
    )
  }

  return (
    <Dialog open={open} title={request.name} primaryLabel="Закрыть" onPrimary={onClose}>
      <Text tone="muted">Используй «Применить эффект» на карточке или пул на листе.</Text>
    </Dialog>
  )
}