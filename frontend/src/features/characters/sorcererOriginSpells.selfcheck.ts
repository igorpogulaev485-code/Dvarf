/**
 * Run: npx --yes tsx src/features/characters/sorcererOriginSpells.selfcheck.ts
 */
import { emptyFeaturePicks, setFeaturePick } from '../../shared/dnd/featurePicks.ts'
import { syncSubclassAlwaysPreparedSpells } from './subclassEffects.ts'
import {
  isSorcererOriginManagedSheetSpell,
  syncSorcererOriginSpells,
} from './sorcererOriginSpells.ts'

function assert(cond: unknown, message: string): void {
  if (!cond) throw new Error(message)
}

const classEntryId = 'c1'
const classes = [{ id: classEntryId, name: 'Чародей', level: 5, subclass_name: 'Божественная душа' }]
const slugMap = { [classEntryId]: 'divine_soul' }

let draft = {
  spells: {
    casting_ability: 'cha' as const,
    max_prepared: null,
    slots: {},
    pact_slots: null,
    known: [],
  },
  subclassGrants: [
    {
      classEntryId,
      slug: 'divine_soul',
      parentSlug: 'sorcerer',
      picks: { divine_affinity: 'evil' },
      alwaysPreparedSpells: [],
      grantedSpellIds: [] as string[],
      caster: { progression: 'full', ability: 'cha' },
    },
  ],
  featurePicks: setFeaturePick(emptyFeaturePicks(), classEntryId, 'divine_magic', 'evil'),
  identity: { languages: [], weapons: [] },
  skills: {},
  classGrants: [],
  subclassTransitions: [],
  raceGrant: null,
  companions: [],
  textBlocks: [],
}

for (let round = 0; round < 6; round += 1) {
  const sub = syncSubclassAlwaysPreparedSpells({
    draft,
    maxSpellLevel: 3,
    classLevelByEntryId: { [classEntryId]: 5 },
    featurePicks: draft.featurePicks,
  })
  const sorc = syncSorcererOriginSpells({
    spells: sub.spells,
    classes,
    featurePicks: draft.featurePicks,
    subclassGrants: sub.subclassGrants,
    subclassSlugByEntryId: slugMap,
  })
  if (round > 0) {
    assert(!sorc.changed, `divine origin must not loop with subclass sync (round ${round})`)
    assert(sub.spells.known.length > 0, 'subclass sync must keep origin spell on list')
  }
  draft = { ...draft, spells: sorc.spells, subclassGrants: sorc.subclassGrants, featurePicks: sorc.featurePicks }
}

assert(
  isSorcererOriginManagedSheetSpell({
    id: 'subclass-spell:c1:divine_soul:bless',
    prepared_locked: true,
  }),
  'origin spell ids are managed',
)

let solo = syncSorcererOriginSpells({
  spells: draft.spells,
  classes,
  featurePicks: draft.featurePicks,
  subclassGrants: draft.subclassGrants,
  subclassSlugByEntryId: slugMap,
})
solo = syncSorcererOriginSpells({
  spells: solo.spells,
  classes,
  featurePicks: solo.featurePicks,
  subclassGrants: solo.subclassGrants,
  subclassSlugByEntryId: slugMap,
})
assert(!solo.changed, 'sorcerer origin sync is idempotent')

console.log('sorcererOriginSpells.selfcheck: ok')