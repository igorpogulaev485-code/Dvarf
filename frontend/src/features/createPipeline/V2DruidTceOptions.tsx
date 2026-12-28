import { Stack, Text, ToggleChip } from '../../ui'
import {
  getFeaturePick,
  setFeaturePick,
  type FeaturePicksState,
} from '../../shared/dnd/featurePicks'
import { REPLACEMENT_TAKEN_VALUE } from '../../shared/dnd/featureReplacement'
import { optionalFeatureBadgeRu } from '../../shared/dnd/classFeatures'

const DRUID_TCE_OPTIONS = [
  {
    id: 'additional_druid_spells',
    level: 1,
    nameRu: 'Дополнительные заклинания друидов',
    summaryRu:
      'TCE: расширяет список заклинаний друида. Книга Tasha · опционально.',
  },
  {
    id: 'wild_companion',
    level: 2,
    nameRu: 'Дикий спутник',
    summaryRu:
      'TCE: потрать 1 Дикий облик и получи фамильяра-фею. Книга Tasha · опционально.',
  },
  {
    id: 'cantrip_versatility_druid',
    level: 4,
    nameRu: 'Универсальность заговоров',
    summaryRu:
      'TCE: при увеличении характеристик можно заменить один заговор друида. Книга Tasha · опционально.',
  },
] as const

type Props = {
  classEntryId: string
  classLevel: number
  featurePicks: FeaturePicksState
  onChange: (next: FeaturePicksState) => void
}

/** UID-25: Druid 2014 TCE optional features as kit cards. */
export function V2DruidTceOptions({
  classEntryId,
  classLevel,
  featurePicks,
  onChange,
}: Props) {
  const rows = DRUID_TCE_OPTIONS.filter((row) => row.level <= Math.max(1, classLevel))
  if (!classEntryId || rows.length === 0) return null

  return (
    <div className="v2-create__tce-options" data-testid="uid-25-druid-tce">
    <Stack gap={8}>
      <Text as="h3">Опции TCE</Text>
      <Text tone="muted">Необязательные умения друида из Tasha. Можно взять или пропустить.</Text>
      <ul className="create-pipeline__card-list">
        {rows.map((row) => {
          const taken =
            getFeaturePick(featurePicks, classEntryId, row.id) === REPLACEMENT_TAKEN_VALUE
          const badge = optionalFeatureBadgeRu({ optional: true, source_book: 'tcoe' })
          return (
            <li key={row.id}>
              <div
                className={
                  taken
                    ? 'create-pipeline__card create-pipeline__card--selected'
                    : 'create-pipeline__card'
                }
              >
                <span className="create-pipeline__card-title">{row.nameRu}</span>
                <span className="create-pipeline__card-meta">{row.summaryRu}</span>
                {badge ? <span className="create-pipeline__card-source">{badge}</span> : null}
                <ToggleChip
                  main={taken ? 'Взято' : 'Взять'}
                  checked={taken}
                  onChange={(next) => {
                    onChange(
                      setFeaturePick(
                        featurePicks,
                        classEntryId,
                        row.id,
                        next ? REPLACEMENT_TAKEN_VALUE : '',
                      ),
                    )
                  }}
                />
              </div>
            </li>
          )
        })}
      </ul>
    </Stack>
    </div>
  )
}
