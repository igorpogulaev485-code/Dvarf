import { useEffect, useMemo, useState } from 'react'
import { bundledSpellsAtLevel } from './alwaysPreparedSpellEnrichment'
import { Dialog, Field, Stack, Text } from '../../ui'
import type { SheetResource } from '../../shared/dnd/rest'
import type { FeaturePicksState } from '../../shared/dnd/featurePicks'
import { applyWarlock2014FeatureUse } from '../../shared/dnd/warlock2014Features'
import type { WarlockFeatureRequest } from './Warlock2024UseDialog'
import type { WarlockFeatureUseResult } from '../../shared/dnd/warlock2024Features'

type Props = {
  open: boolean
  request: WarlockFeatureRequest | null
  resources: SheetResource[]
  featurePicks: FeaturePicksState
  onConfirm: (result: WarlockFeatureUseResult) => void
  onClose: () => void
}

const WISH_LEVELS = [1, 2, 3, 4, 5, 6] as const

export function Warlock2014UseDialog({
  open,
  request,
  resources,
  featurePicks,
  onConfirm,
  onClose,
}: Props) {
  const [spellSlug, setSpellSlug] = useState('')
  const fid = request?.featureId ?? ''
  const poolId = fid === 'limited_wish' ? 'limited_wish' : 'spirit_projection'

  useEffect(() => {
    if (!open) setSpellSlug('')
  }, [open, request?.classEntryId, fid])

  const wishSpells = useMemo(() => {
    const out: Array<{ slug: string; nameRu: string }> = []
    for (const circle of WISH_LEVELS) {
      for (const row of bundledSpellsAtLevel(circle)) {
        out.push({ slug: row.slug, nameRu: row.nameRu })
      }
    }
    return out.sort((a, b) => a.nameRu.localeCompare(b.nameRu, 'ru'))
  }, [])

  function finish(extra?: { spellNameRu?: string }) {
    if (!request) return
    const result = applyWarlock2014FeatureUse({
      featureId: fid,
      classEntryId: request.classEntryId,
      resources,
      featurePicks,
      poolId,
      spellNameRu: extra?.spellNameRu ?? null,
    })
    onConfirm({
      ok: result.ok,
      message: result.message,
      featurePicks: result.featurePicks ?? null,
      resources: result.resources ?? resources,
      concentrationName: null,
      activeLabels: [],
    })
    if (result.ok) onClose()
  }

  if (!request) return null

  return (
    <Dialog
      open={open}
      title={request.name}
      primaryLabel={fid === 'limited_wish' ? 'Потратить' : 'Готово'}
      onPrimary={() => {
        if (fid === 'limited_wish') {
          const spell = wishSpells.find((row) => row.slug === spellSlug)
          if (!spell) return
          finish({ spellNameRu: spell.nameRu })
          return
        }
        finish()
      }}
      secondaryLabel="Отмена"
      onSecondary={onClose}
    >
      <Stack gap={12}>
        <Text tone="muted">
          После траты бросается 1к4: столько продолжительных отдыхов нужно, прежде чем умение
          восстановится.
        </Text>
        {fid === 'limited_wish' ? (
          <Field label="Заклинание 6 круга или ниже">
            <select
              className="play-select"
              value={spellSlug}
              onChange={(e) => setSpellSlug(e.target.value)}
            >
              <option value="">— выбрать —</option>
              {wishSpells.map((row) => (
                <option key={row.slug} value={row.slug}>
                  {row.nameRu}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <Text>Списать использование «Проекции духа» и зафиксировать бросок 1к4 отдыхов.</Text>
        )}
      </Stack>
    </Dialog>
  )
}