/**
 * O-01: filter TCE ids out of feature-choice option lists when the lobby
 * book is off. Already-selected ids stay visible.
 */

import { isTceFightingStyle } from './fightingStyles'
import { isTceManeuver } from './battleMasterManeuvers'
import { isTceMetamagic } from './sorcererMetamagic'
import {
  isTceInvocation,
  isTcePactBoon,
  isXgteInvocation,
  warlockInvocationBookVisible,
} from './warlockInvocations'
import { campaignBookVisible } from '../../features/lobby/catalogStartRulesFilter'
import { tceOptionVisible } from './tceOptions'

export type TceCatalogKind =
  | 'fighting_style'
  | 'maneuver'
  | 'metamagic'
  | 'invocation'
  | 'pact_boon'

export function isTceCatalogOption(kind: TceCatalogKind, id: string): boolean {
  switch (kind) {
    case 'fighting_style':
      return isTceFightingStyle(id)
    case 'maneuver':
      return isTceManeuver(id)
    case 'metamagic':
      return isTceMetamagic(id)
    case 'invocation':
      return isTceInvocation(id)
    case 'pact_boon':
      return isTcePactBoon(id)
  }
}

export function catalogKindForOptionsFrom(
  optionsFrom: string | undefined,
): TceCatalogKind | null {
  switch (optionsFrom) {
    case 'fighter_fighting_styles':
    case 'paladin_fighting_styles':
    case 'ranger_fighting_styles':
    case 'bard_swords_fighting_styles':
      return 'fighting_style'
    case 'battle_master_maneuvers':
      return 'maneuver'
    case 'sorcerer_metamagic':
      return 'metamagic'
    case 'warlock_invocations':
      return 'invocation'
    case 'warlock_pact_boons':
      return 'pact_boon'
    default:
      return null
  }
}

export function filterTceCatalogOptions(input: {
  options: string[]
  optionsFrom: string | undefined
  tceAllowed: boolean | null
  selectedIds: string[]
  /** UIW-08: lobby allowed_sources (null = no gate). */
  allowedSources?: string[] | null
}): string[] {
  const kind = catalogKindForOptionsFrom(input.optionsFrom)
  if (!kind) return input.options
  const selected = new Set(input.selectedIds)
  return input.options.filter((id) => {
    if (input.optionsFrom === 'warlock_invocations') {
      return warlockInvocationBookVisible({
        invocationId: id,
        allowedSources: input.allowedSources ?? null,
        alreadySelected: selected.has(id),
      })
    }
    if (input.optionsFrom === 'warlock_pact_boons' && id === 'talisman') {
      if (selected.has(id)) return true
      if (input.allowedSources === null) return true
      return campaignBookVisible({
        allowedSources: input.allowedSources ?? null,
        source: 'tcoe',
      })
    }
    if (!isTceCatalogOption(kind, id) && !isXgteInvocation(id)) return true
    if (isXgteInvocation(id)) {
      if (selected.has(id)) return true
      if (input.allowedSources === null) return true
      return campaignBookVisible({
        allowedSources: input.allowedSources ?? null,
        source: 'xgte',
      })
    }
    return tceOptionVisible({
      tceAllowed: input.tceAllowed,
      alreadySelected: selected.has(id),
    })
  })
}
