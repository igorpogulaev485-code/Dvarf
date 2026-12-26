/**
 * Master / archetype setup stores forks in subclass grant picks; feature cards read
 * `feature_picks`. Bridge catalog choice ids onto unlocked feature ids (merge_missing).
 */

import type { UnlockedFeature } from './classFeatures'
import {
  getFeatureChoicePick,
  getFeaturePick,
  setFeaturePick,
  type FeaturePicksState,
} from './featurePicks'
import type { SubclassGrantPicks } from './subclassGrants'

type PickTarget = { featureId: string; multi?: boolean }

const EXPLICIT_TARGETS: Record<string, PickTarget> = {
  blessings_of_knowledge_skills: {
    featureId: 'blessings_of_knowledge',
    multi: true,
  },
  acolyte_of_nature_skill: { featureId: 'acolyte_of_nature' },
  giant_cantrip: { featureId: 'giants_power' },
  giant_damage_type: { featureId: 'giants_havoc' },
  storm_aura: { featureId: 'storm_aura' },
  kensei_weapons: { featureId: 'path_of_the_kensei', multi: true },
  breath_damage: { featureId: 'draconic_disciple' },
  implement_of_peace_skill: { featureId: 'implement_of_peace' },
  armor_model: { featureId: 'armor_model' },
  eldritch_cannon: { featureId: 'eldritch_cannon' },
}

function grantValues(picks: SubclassGrantPicks): Record<string, string | string[]> {
  return picks.values ?? {}
}

function serializePickValue(value: string | string[] | undefined): string | null {
  if (typeof value === 'string' && value.trim()) return value.trim()
  if (Array.isArray(value)) {
    const parts = value
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean)
    if (!parts.length) return null
    return parts.join(',')
  }
  return null
}

function normalizeAgainstOptions(raw: string, feature: UnlockedFeature | undefined): string {
  const options = feature?.choice?.options
  if (!options?.length) return raw
  const parts = raw.split(',').map((part) => part.trim()).filter(Boolean)
  const normalized = parts.map((part) => {
    const lower = part.toLowerCase()
    const hit = options.find((option) => option.toLowerCase() === lower)
    return hit ?? part
  })
  return normalized.join(',')
}

function resolveTarget(
  pickKey: string,
  unlocked: UnlockedFeature[] | undefined,
): PickTarget | null {
  if (EXPLICIT_TARGETS[pickKey]) return EXPLICIT_TARGETS[pickKey]
  if (/^elemental_disciplines_\d+$/.test(pickKey)) {
    return { featureId: 'disciple_of_the_elements', multi: true }
  }
  if (unlocked) {
    for (const feature of unlocked) {
      if (!feature.choice) continue
      if (feature.id === pickKey) {
        return {
          featureId: feature.id,
          multi:
            Boolean(feature.choice.max_picks_by_level) ||
            (feature.choice.options?.length ?? 0) > 1,
        }
      }
      if (feature.choice.id === pickKey) {
        return {
          featureId: feature.id,
          multi:
            Boolean(feature.choice.max_picks_by_level) ||
            (feature.choice.options?.length ?? 0) > 1,
        }
      }
    }
  }
  return null
}

function featureForTarget(
  unlocked: UnlockedFeature[] | undefined,
  featureId: string,
): UnlockedFeature | undefined {
  return unlocked?.find((row) => row.id === featureId)
}

function mergeSerialized(existing: string | null, incoming: string, multi: boolean): string {
  if (!multi || !existing?.trim()) return incoming
  const merged = new Set(
    `${existing},${incoming}`
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean),
  )
  return [...merged].join(',')
}

export function bridgeSubclassCatalogPicksToFeaturePicks(input: {
  featurePicks: FeaturePicksState
  classEntryId: string
  grantPicks: SubclassGrantPicks
  unlocked?: UnlockedFeature[]
  mode?: 'merge_missing' | 'overwrite'
}): FeaturePicksState {
  const mode = input.mode ?? 'merge_missing'
  const unlockedForClass = input.unlocked?.filter(
    (row) => row.classEntryId === input.classEntryId,
  )
  let next = input.featurePicks

  for (const [pickKey, raw] of Object.entries(grantValues(input.grantPicks))) {
    const target = resolveTarget(pickKey, unlockedForClass)
    if (!target) continue
    const serialized = serializePickValue(raw)
    if (!serialized) continue
    const feature = featureForTarget(unlockedForClass, target.featureId)
    const normalized = normalizeAgainstOptions(serialized, feature)
    const choiceId = feature?.choice?.id
    const already =
      getFeaturePick(next, input.classEntryId, target.featureId) ??
      (choiceId ? getFeaturePick(next, input.classEntryId, choiceId) : null)
    if (mode === 'merge_missing' && already?.trim()) {
      if (!target.multi) continue
    }
    const value = mergeSerialized(already, normalized, Boolean(target.multi))
    next = setFeaturePick(next, input.classEntryId, target.featureId, value)
  }

  return next
}

/** Self-check helper: pick visible to feature card after bridge. */
export function bridgedFeatureChoicePick(
  picks: FeaturePicksState,
  classEntryId: string,
  feature: Pick<UnlockedFeature, 'id' | 'choice'>,
): string | null {
  return getFeatureChoicePick(
    picks,
    classEntryId,
    feature.id,
    feature.choice?.id,
  )
}