import { describe, expect, it } from 'vitest'
import * as apiSchema from '../../api/_lib/schema.js'
import * as canonicalSchema from '../../src/lib/db/schema.js'

describe('API Drizzle schema', () => {
  it('stays in sync with the canonical schema used by drizzle-kit', () => {
    expect(Object.keys(apiSchema).sort()).toEqual(Object.keys(canonicalSchema).sort())
  })

  it('exposes the recent tables used by API routes', () => {
    for (const table of [
      'echeancierDeclarations',
      'echeancierReminders',
      'dossierShareLinks',
      'dossierPurchases',
      'transmissionGifts',
    ] as const) {
      expect(apiSchema[table], table).toBeDefined()
    }
  })
})
