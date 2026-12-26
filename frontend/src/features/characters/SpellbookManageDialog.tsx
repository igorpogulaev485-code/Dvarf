/**
 * Wizard spellbook manage: lose / replace / backup / copy from scroll (I-17 stitch).
 */
import { useMemo, useState } from 'react'
import {
  activateBackupAsPrimary,
  beginReplacementSpellbook,
  copySpellCost,
  markSpellbookLost,
  planRestorePrepared,
  rebindFoundSpellbook,
  registerBackupBook,
  resolveSpellbookAddPayment,
  resolveWizardCopyMods,
  spellMatchesLostBookContents,
  totalCopyCost,
  type SpellbookModifiers,
} from '../../shared/dnd/wizardSpellbook'
import type { RulesEdition } from '../../shared/api/characters'
import {
  pickWizardSavantSlug,
  resolveWizardCopyMods2024,
  scrollCopyDc,
} from '../../shared/dnd/wizardSpellbook2024'
import { maxSpellLevelForClassAlone } from '../../shared/dnd/casterProgression'
import { wizard2014SpellOnClassList } from '../../shared/dnd/tceAdditionalWizardSpells'
import { formatGpTotal, spendGpFromPurse, type CoinPurse } from '../../shared/dnd/weight'
import { Dialog, Stack, Text } from '../../ui'
import type { InventoryItem } from './inventory'
import {
  consumeScrollItem,
  listBoundSpellScrolls,
} from './spellScroll'
import {
  isSpellbookInventoryItem,
  wizardHasUsableSpellbook,
  wizardSpellbookStatusLabel,
} from './wizardSpellbookInventory'
import { addScrollSpellToKnown, type SpellsState } from './spells'

type SpellbookManageDialogProps = {
  open: boolean
  spells: SpellsState
  inventoryItems: InventoryItem[]
  coins: CoinPurse
  wizardLevel: number
  subclassSlug?: string | null
  /** 2024: catalog id of the subclass (`wizard__evoker`); preferred over `subclassSlug`. */
  subclassCatalogId?: string | null
  /** Defaults to 2014 when omitted. */
  edition?: RulesEdition
  onChangeSpells: (spells: SpellsState) => void
  onChangeCoins: (coins: CoinPurse) => void
  /** Persist inventory after consuming a scroll. */
  onChangeInventoryItems?: (items: InventoryItem[]) => void
  /**
   * Atomic coins+items update (scroll copy must not race two separate patches
   * against a stale inventory snapshot).
   */
  onChangeInventory?: (next: { coins: CoinPurse; items: InventoryItem[] }) => void
  onClose: () => void
  onToast?: (message: string) => void
  intelligenceMod?: number
  additionalWizardSpellsOn?: boolean
}

export function SpellbookManageDialog({
  open,
  spells,
  inventoryItems,
  coins,
  wizardLevel,
  subclassSlug = null,
  subclassCatalogId = null,
  edition = '2014',
  onChangeSpells,
  onChangeCoins,
  onChangeInventoryItems,
  onChangeInventory,
  onClose,
  onToast,
  intelligenceMod = 0,
  additionalWizardSpellsOn = false,
}: SpellbookManageDialogProps) {
  const maxWizardSpellLevel = maxSpellLevelForClassAlone('full', wizardLevel)
  const [confirmLost, setConfirmLost] = useState(false)
  const [replaceItemId, setReplaceItemId] = useState('')
  const [backupItemId, setBackupItemId] = useState('')

  const status = wizardSpellbookStatusLabel(spells)
  const book = spells.wizard_spellbook
  const is2024 = edition === '2024'
  const savantSlug2024 = is2024 ? pickWizardSavantSlug(subclassCatalogId, subclassSlug) : null
  const copyMods = is2024
    ? resolveWizardCopyMods2024({ subclassSlug: savantSlug2024, wizardLevel })
    : resolveWizardCopyMods({ subclassSlug, wizardLevel })
  const mods: SpellbookModifiers = copyMods
  const preparedLeveled = useMemo(
    () =>
      spells.known.filter(
        (spell) => spell.level > 0 && spell.prepared && !spell.prepared_locked,
      ),
    [spells.known],
  )
  const inBookLeveled = useMemo(
    () =>
      spells.known.filter(
        (spell) => spell.level > 0 && spell.in_spellbook !== false,
      ),
    [spells.known],
  )
  const restorePlan = useMemo(
    () =>
      planRestorePrepared(
        preparedLeveled.map((spell) => ({
          level: spell.level,
          school: spell.school,
        })),
        mods,
      ),
    [preparedLeveled, mods],
  )
  const backupPlan = useMemo(
    () =>
      totalCopyCost(
        inBookLeveled.map((spell) => ({
          level: spell.level,
          school: spell.school,
        })),
        'own',
        mods,
      ),
    [inBookLeveled, mods],
  )

  const candidateBooks = useMemo(
    () =>
      inventoryItems.filter(
        (item) =>
          isSpellbookInventoryItem(item) &&
          item.id !== book?.primaryBookItemId &&
          item.qty > 0,
      ),
    [inventoryItems, book?.primaryBookItemId],
  )
  const registeredBackups = book?.backupBookItemIds ?? []
  const activateCandidates = useMemo(
    () =>
      inventoryItems.filter(
        (item) =>
          isSpellbookInventoryItem(item) &&
          registeredBackups.includes(item.id) &&
          item.qty > 0,
      ),
    [inventoryItems, registeredBackups],
  )
  const boundScrolls = useMemo(
    () => listBoundSpellScrolls(inventoryItems),
    [inventoryItems],
  )

  function scrollCopyPreview(item: InventoryItem) {
    const spell = item.scroll_spell
    if (!spell || spell.level <= 0) return null
    return copySpellCost({
      spellLevel: spell.level,
      kind: 'foreign',
      spellSchool: spell.school,
      mods,
    })
  }

  function copyFromScroll(item: InventoryItem) {
    if (!wizardHasUsableSpellbook(spells)) {
      onToast?.('Нужна активная книга заклинаний')
      return
    }
    const binding = item.scroll_spell
    if (!binding || !binding.name.trim()) {
      onToast?.('У свитка не указано заклинание — задай в инвентаре')
      return
    }
    if (binding.level <= 0) {
      onToast?.('Заговоры не копируют в книгу (они не в spellbook)')
      return
    }
    if (binding.level > maxWizardSpellLevel) {
      onToast?.(
        `Круг ${binding.level} выше доступного волшебнику (${maxWizardSpellLevel})`,
      )
      return
    }
    const scrollClasses = binding.classes ?? []
    const slug = (binding.slug ?? binding.catalog_id ?? '').trim().toLowerCase()
    if (
      slug &&
      !wizard2014SpellOnClassList({
        spellSlug: slug,
        classes: scrollClasses.length > 0 ? scrollClasses : ['wizard'],
        tceAdditionalClasses: scrollClasses.includes('wizard') ? ['wizard'] : [],
        additionalWizardSpellsOn,
      }) &&
      !scrollClasses.includes('wizard')
    ) {
      onToast?.('Заклинания нет в списке волшебника')
      return
    }
    if (!onChangeInventory && !onChangeInventoryItems) {
      onToast?.('Нет связи с инвентарём — нельзя списать свиток')
      return
    }
    if (!is2024) {
      const dc = scrollCopyDc(binding.level)
      const roll = Math.floor(Math.random() * 20) + 1
      const total = roll + intelligenceMod
      if (total < dc) {
        const nextItems = consumeScrollItem(inventoryItems, item.id)
        if (onChangeInventory) {
          onChangeInventory({ coins, items: nextItems })
        } else {
          onChangeInventoryItems?.(nextItems)
        }
        onToast?.(
          `Инт (Магия): ${roll} + ${intelligenceMod} = ${total} против СЛ ${dc} — свиток израсходован, в книгу не внесено`,
        )
        return
      }
    }
    const payment = resolveSpellbookAddPayment({
      spellLevel: binding.level,
      spellSchool: binding.school,
      known: spells.known,
      wizardLevel,
      coins,
      mods,
      forcePaid: true,
    })
    if (!payment.ok) {
      onToast?.(payment.message)
      return
    }
    const nextItems = consumeScrollItem(inventoryItems, item.id)
    const nextCoins = payment.free ? coins : payment.coins
    if (onChangeInventory) {
      onChangeInventory({ coins: nextCoins, items: nextItems })
    } else {
      if (!payment.free) onChangeCoins(payment.coins)
      onChangeInventoryItems?.(nextItems)
    }
    onChangeSpells({
      ...spells,
      known: addScrollSpellToKnown(spells.known, binding, {
        prepare: false,
        spellbook_acquisition: 'copied',
        in_spellbook: true,
      }),
    })
    const cost = payment.cost
    onToast?.(
      cost && cost.gp > 0
        ? `Из свитка в книгу: ${binding.name} · −${formatGpTotal(cost.gp)} зм · свиток израсходован`
        : `Из свитка в книгу: ${binding.name} · свиток израсходован`,
    )
  }

  function markLost() {
    const current = spells.wizard_spellbook
    if (!current && !wizardHasUsableSpellbook(spells)) {
      onToast?.('Нет привязанной книги')
      setConfirmLost(false)
      return
    }
    const base = current ?? {
      primaryBookItemId: null,
      bookLost: false,
      backupBookItemIds: [],
    }
    const lost = markSpellbookLost(
      base,
      spells.known.map((spell) => ({
        catalog_id: spell.catalog_id,
        name: spell.name,
        level: spell.level,
        prepared: spell.prepared,
        in_spellbook: spell.in_spellbook,
      })),
    )
    onChangeSpells({
      ...spells,
      known: spells.known.map((spell) =>
        spell.level > 0 ? { ...spell, in_spellbook: false } : spell,
      ),
      wizard_spellbook: lost.book,
    })
    onToast?.('Книга заклинаний отмечена как утерянная / уничтоженная')
    setConfirmLost(false)
  }

  function makeBackup() {
    if (!wizardHasUsableSpellbook(spells)) {
      onToast?.('Сначала нужна активная книга')
      return
    }
    if (!backupItemId.trim()) {
      onToast?.('Выбери пустую книгу для копии')
      return
    }
    if (inBookLeveled.length === 0) {
      onToast?.('В активной книге пока нет leveled-заклинаний')
      return
    }
    if (backupPlan.gp > 0) {
      const spend = spendGpFromPurse(coins, backupPlan.gp)
      if (!spend.ok) {
        onToast?.(spend.message)
        return
      }
      onChangeCoins(spend.coins)
    }
    const base = spells.wizard_spellbook!
    onChangeSpells({
      ...spells,
      wizard_spellbook: registerBackupBook(base, backupItemId),
    })
    const timePart =
      backupPlan.minutes > 0 ? `${backupPlan.minutes} мин` : `${backupPlan.hours} ч`
    onToast?.(
      backupPlan.gp > 0
        ? `Запасная книга: ${inBookLeveled.length} закл. · −${formatGpTotal(backupPlan.gp)} зм · ${timePart}`
        : `Запасная книга зарегистрирована (${inBookLeveled.length} закл.)`,
    )
    setBackupItemId('')
  }

  function activateBackup(itemId: string) {
    try {
      const base = spells.wizard_spellbook ?? {
        primaryBookItemId: null,
        bookLost: true,
        backupBookItemIds: [],
      }
      const next = activateBackupAsPrimary(base, itemId)
      const lost = base.lostBookContents ?? []
      const byCatalog = new Set(
        lost.map((row) => row.catalog_id).filter((id): id is string => Boolean(id)),
      )
      const byName = new Set(lost.map((row) => row.name.trim().toLowerCase()))
      onChangeSpells({
        ...spells,
        known: spells.known.map((spell) => {
          if (spell.level <= 0) return spell
          if (lost.length === 0) return spell
          const match =
            (spell.catalog_id != null && byCatalog.has(spell.catalog_id)) ||
            byName.has(spell.name.trim().toLowerCase())
          return { ...spell, in_spellbook: match }
        }),
        wizard_spellbook: next,
      })
      onToast?.('Запасная книга стала основной — подготовка снова доступна')
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Не удалось активировать бэкап')
    }
  }

  function replaceBook() {
    if (!replaceItemId.trim()) {
      onToast?.('Выбери пустую книгу в инвентаре')
      return
    }
    const base = spells.wizard_spellbook ?? {
      primaryBookItemId: null,
      bookLost: true,
      backupBookItemIds: [],
    }
    if (restorePlan.gp > 0) {
      const spend = spendGpFromPurse(coins, restorePlan.gp)
      if (!spend.ok) {
        onToast?.(spend.message)
        return
      }
      onChangeCoins(spend.coins)
    }
    const nextBook = beginReplacementSpellbook(base, replaceItemId)
    const preparedIds = new Set(preparedLeveled.map((spell) => spell.id))
    onChangeSpells({
      ...spells,
      known: spells.known.map((spell) => {
        if (spell.level <= 0) return spell
        if (!preparedIds.has(spell.id)) {
          return { ...spell, in_spellbook: false }
        }
        return {
          ...spell,
          in_spellbook: true,
          spellbook_acquisition: spell.spellbook_acquisition ?? 'restored',
        }
      }),
      wizard_spellbook: {
        ...nextBook,
        lostBookContents: base.lostBookContents,
      },
    })
    const timePart =
      restorePlan.minutes > 0
        ? `${restorePlan.minutes} мин`
        : `${restorePlan.hours} ч`
    onToast?.(
      restorePlan.gp > 0
        ? `Новая книга: переписано ${preparedLeveled.length} подг. · −${formatGpTotal(restorePlan.gp)} зм · ${timePart}`
        : `Новая книга привязана · переписано ${preparedLeveled.length} подготовленных`,
    )
    setReplaceItemId('')
    onClose()
  }

  /** Physical book still in inventory after loss — restore full snapshot (not memory). */
  function recoverFoundBook(itemId: string) {
    const base = spells.wizard_spellbook ?? {
      primaryBookItemId: null,
      bookLost: true,
      backupBookItemIds: [],
    }
    const lost = base.lostBookContents ?? []
    const nextBook = rebindFoundSpellbook(base, itemId)
    let restored = 0
    onChangeSpells({
      ...spells,
      known: spells.known.map((spell) => {
        if (spell.level <= 0) return spell
        const fromSnapshot = spellMatchesLostBookContents(spell, lost)
        if (!fromSnapshot) {
          return { ...spell, in_spellbook: false }
        }
        restored += 1
        return { ...spell, in_spellbook: true }
      }),
      wizard_spellbook: nextBook,
    })
    onToast?.(
      restored > 0
        ? `Книга снова привязана — в книге ${restored} закл.`
        : 'Книга снова привязана — подготовка доступна',
    )
    onClose()
  }

  const foreignTariff = copySpellCost({ spellLevel: 1, kind: 'foreign' })
  const ownTariff = copySpellCost({ spellLevel: 1, kind: 'own' })

  const copyModsHint = (() => {
    const parts: string[] = []
    if (mods.wizardlyQuill) parts.push('Перо писца: 2 мин/ур., золото по тарифу')
    if (is2024) {
      if (copyMods.savantLabelRu) {
        parts.push(
          `Знаток (${copyMods.savantLabelRu}): бесплатные заклинания школы в книгу; цена копий не снижается`,
        )
      }
    } else if (mods.savantSchool) {
      const label = copyMods.savantLabelRu ?? mods.savantSchool
      parts.push(`Знаток (${label}): копии школы — ½ золота и времени`)
    }
    return parts.join(' · ')
  })()

  return (
    <Dialog
      open={open}
      title="Книга заклинаний"
      size="default"
      primaryLabel="Закрыть"
      onPrimary={onClose}
      secondaryLabel="Отмена"
      onSecondary={onClose}
    >
      <Stack gap={14}>
        <Text>
          Статус: <strong>{status.label}</strong>
        </Text>
        {copyModsHint ? <Text tone="muted">{copyModsHint}</Text> : null}
        <Text tone="muted">
          Тариф за каждый круг заклинания: чужая копия (свиток, чужая книга) —{' '}
          {formatGpTotal(foreignTariff.gp)} зм · {foreignTariff.hours} ч; своя копия
          (запасная книга, перепись) — {formatGpTotal(ownTariff.gp)} зм · {ownTariff.hours} ч.
        </Text>

        <Stack gap={8}>
          <Text as="h3">Внести из свитка</Text>
          <Text tone="muted">
            Тариф чужой копии (50 зм + 2 ч / ур.
            {is2024 ? '' : ', скидки архетипа учтены'}). Свиток расходуется.
            Заклинание на свитке задаётся в инвентаре при добавлении.
          </Text>
          <Text tone="muted">
            Проверка Интеллекта (Магия): СЛ = 10 + круг заклинания. При провале свиток тратится,
            золото и время не списываются.
          </Text>
          {!wizardHasUsableSpellbook(spells) ? (
            <Text tone="muted">Сначала нужна активная книга.</Text>
          ) : boundScrolls.length === 0 ? (
            <Text tone="muted">
              Нет свитков с указанным заклинанием. Добавь «Свиток N уровня» в инвентарь и
              выбери заклинание.
            </Text>
          ) : (
            <ul className="prepare-list">
              {boundScrolls.map((item) => {
                const spell = item.scroll_spell!
                const cost = scrollCopyPreview(item)
                const already =
                  spell.catalog_id != null &&
                  spells.known.some(
                    (row) =>
                      row.catalog_id === spell.catalog_id && row.in_spellbook !== false,
                  )
                return (
                  <li key={item.id} className="prepare-row">
                    <span>
                      {spell.name} · {spell.level} ур.
                      {item.qty > 1 ? ` ×${item.qty}` : ''}
                      {spell.level > 0
                        ? ` · Инт (Магия) СЛ ${scrollCopyDc(spell.level)}`
                        : ''}
                      {cost
                        ? ` · ${
                            cost.gp > 0
                              ? `${formatGpTotal(cost.gp)} зм`
                              : 'без золота'
                          }`
                        : ''}
                      {already ? ' · уже в книге' : ''}
                    </span>
                    <button
                      type="button"
                      className="sheet-chip is-on"
                      disabled={
                        already ||
                        spell.level <= 0 ||
                        (!onChangeInventory && !onChangeInventoryItems)
                      }
                      onClick={() => copyFromScroll(item)}
                    >
                      В книгу
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </Stack>

        <Stack gap={8}>
          <Text as="h3">Утеря / уничтожение</Text>
          <Text tone="muted">
            Подготовленные и заговоры остаются. Нельзя готовить новые, вносить в книгу и
            кастовать ритуалы из книги, пока не заменишь.
          </Text>
          {!confirmLost ? (
            <button
              type="button"
              className="sheet-chip"
              disabled={Boolean(book?.bookLost) && !book?.primaryBookItemId}
              onClick={() => setConfirmLost(true)}
            >
              Отметить книгу утерянной
            </button>
          ) : (
            <div className="chip-row">
              <button type="button" className="sheet-chip is-on" onClick={markLost}>
                Подтвердить утерю
              </button>
              <button
                type="button"
                className="sheet-chip"
                onClick={() => setConfirmLost(false)}
              >
                Отмена
              </button>
            </div>
          )}
        </Stack>

        <Stack gap={8}>
          <Text as="h3">Запасная копия</Text>
          <Text tone="muted">
            Скопировать содержимое активной книги ({inBookLeveled.length} закл.) в другую
            «Книгу заклинаний» по тарифу своей копии
            {backupPlan.gp > 0 || backupPlan.hours > 0 || backupPlan.minutes > 0
              ? `: ${
                  backupPlan.gp > 0 ? `${formatGpTotal(backupPlan.gp)} зм` : 'без золота'
                } · ${
                  backupPlan.minutes > 0
                    ? `${backupPlan.minutes} мин`
                    : `${backupPlan.hours} ч`
                }`
              : ''}
            . После утери основной можно активировать бэкап без переписывания из памяти.
          </Text>
          {!wizardHasUsableSpellbook(spells) ? (
            <Text tone="muted">Бэкап доступен, пока есть активная книга.</Text>
          ) : candidateBooks.length === 0 ? (
            <Text tone="muted">Нужна ещё одна книга в инвентаре.</Text>
          ) : (
            <>
              <label>
                Книга для копии
                <select
                  className="play-select"
                  value={backupItemId}
                  onChange={(event) => setBackupItemId(event.target.value)}
                >
                  <option value="">— выбери —</option>
                  {candidateBooks.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                      {registeredBackups.includes(item.id) ? ' (уже бэкап)' : ''}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="sheet-chip is-on"
                disabled={!backupItemId || inBookLeveled.length === 0}
                onClick={makeBackup}
              >
                Создать запасную копию
              </button>
            </>
          )}
          {registeredBackups.length > 0 ? (
            <Text tone="muted">
              Зарегистрировано бэкапов: {registeredBackups.length}
              {activateCandidates.length > 0 && book?.bookLost
                ? ' — можно активировать ниже'
                : ''}
            </Text>
          ) : null}
          {book?.bookLost && activateCandidates.length > 0 ? (
            <Stack gap={6}>
              <Text>Активировать запасную как основную</Text>
              {activateCandidates.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="sheet-chip is-on"
                  onClick={() => activateBackup(item.id)}
                >
                  {item.name}
                </button>
              ))}
            </Stack>
          ) : null}
        </Stack>

        {book?.bookLost && candidateBooks.length > 0 ? (
          <Stack gap={8}>
            <Text as="h3">Книга в инвентаре</Text>
            <Text tone="muted">
              Физическая «Книга заклинаний» есть на листе, но не привязана. Верни её целиком
              {book.lostBookContents?.length
                ? ` (снимок: ${book.lostBookContents.length} закл.)`
                : ''}
              — без тарифа из памяти.
            </Text>
            <Stack gap={6}>
              {candidateBooks.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="sheet-chip is-on"
                  onClick={() => recoverFoundBook(item.id)}
                >
                  Вернуть «{item.name}»
                </button>
              ))}
            </Stack>
          </Stack>
        ) : null}

        <Stack gap={8}>
          <Text as="h3">Замена из памяти</Text>
          <Text tone="muted">
            Если бэкапа нет и книги не нашлось: нужна другая «Книга заклинаний». Из памяти
            переписываются только подготовленные ({preparedLeveled.length})
            {restorePlan.gp > 0
              ? `: ${formatGpTotal(restorePlan.gp)} зм · ${
                  restorePlan.minutes > 0
                    ? `${restorePlan.minutes} мин`
                    : `${restorePlan.hours} ч`
                }`
              : ''}
            .
          </Text>
          {candidateBooks.length === 0 ? (
            <Text tone="muted">
              Нет свободной книги в инвентаре — купи или найди «Книга заклинаний».
            </Text>
          ) : (
            <>
              <label>
                Пустая книга
                <select
                  className="play-select"
                  value={replaceItemId}
                  onChange={(event) => setReplaceItemId(event.target.value)}
                >
                  <option value="">— выбери —</option>
                  {candidateBooks.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                className="sheet-chip is-on"
                disabled={!replaceItemId}
                onClick={replaceBook}
              >
                Привязать и переписать подготовленные
              </button>
            </>
          )}
        </Stack>

        {book?.lostBookContents && book.lostBookContents.length > 0 ? (
          <Stack gap={6}>
            <Text tone="muted">Что было в утерянной книге (для справки)</Text>
            <ul className="prepare-list">
              {book.lostBookContents.map((row, index) => (
                <li key={`${row.catalog_id ?? row.name}-${index}`} className="prepare-row">
                  <span>
                    {row.name} · {row.level} ур.
                  </span>
                </li>
              ))}
            </ul>
          </Stack>
        ) : null}
      </Stack>
    </Dialog>
  )
}
