/**
 * Refresh TCE 2014 subclass companions when artificer level / Int changes (UIAR-11).
 */

import {
  companionFromTemplate,
  resolveCompanionTemplate,
  type CompanionTemplateContext,
} from './companionTemplates'
import type { CompanionEntry } from './companions'
import { readCannonTypePick } from '../../shared/dnd/artificer2014Features'
import type { FeaturePicksState } from '../../shared/dnd/featurePicks'

export function syncArtificerSubclassCompanions(input: {
  companions: CompanionEntry[]
  featurePicks: FeaturePicksState
  artificerClassEntryId: string | null
  rulesEdition?: string | null
  templateCtx: CompanionTemplateContext
}): CompanionEntry[] {
  if (input.rulesEdition === '2024') return input.companions
  if (!input.artificerClassEntryId) return input.companions

  const entryId = input.artificerClassEntryId
  let changed = false
  const next = input.companions.map((row) => {
    if (row.kind === 'steel_defender') {
      const template = resolveCompanionTemplate({
        choiceId: 'steel_defender',
        pickValue: '',
        ctx: input.templateCtx,
      })
      if (!template) return row
      const path = companionFromTemplate({
        template,
        name: row.name.trim() || template.defaultName,
        source: row.source ?? {
          kind: 'subclass',
          labelRu: 'Боевой кузнец',
          feature: 'steel_defender',
        },
      })
      changed = true
      const keepHp =
        row.active && (row.stats.hp ?? 0) > 0 && (row.stats.hp ?? 0) <= path.stats.hp_max!
          ? row.stats.hp
          : path.stats.hp
      return {
        ...path,
        id: row.id,
        active: row.active,
        stats: { ...path.stats, hp: keepHp },
        resources: row.resources ?? path.resources,
      }
    }
    if (row.kind === 'eldritch_cannon') {
      const variant =
        readCannonTypePick(input.featurePicks, entryId) || 'force_ballista'
      const template = resolveCompanionTemplate({
        choiceId: 'eldritch_cannon',
        pickValue: variant,
        ctx: input.templateCtx,
      })
      if (!template) return row
      const path = companionFromTemplate({
        template,
        name: row.name.trim() || template.defaultName,
        source: row.source ?? {
          kind: 'subclass',
          labelRu: 'Артиллерист',
          feature: 'eldritch_cannon',
        },
      })
      changed = true
      const keepHp =
        row.active && (row.stats.hp ?? 0) > 0 && (row.stats.hp ?? 0) <= path.stats.hp_max!
          ? row.stats.hp
          : path.stats.hp
      return {
        ...path,
        id: row.id,
        active: row.active,
        stats: { ...path.stats, hp: keepHp },
        resources: row.resources ?? path.resources,
      }
    }
    return row
  })
  return changed ? next : input.companions
}