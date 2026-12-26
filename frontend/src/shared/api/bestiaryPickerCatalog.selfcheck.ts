/**
 * UID-02: Wild Shape / summon pickers must request full bestiary, not combobox cap (40).
 */
import assert from 'node:assert/strict'

import { BESTIARY_PICKER_LIMIT } from './catalog'

assert.equal(BESTIARY_PICKER_LIMIT, 500, 'matches GET /catalog?limit= max')