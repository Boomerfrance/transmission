import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PgDialect } from 'drizzle-orm/pg-core'

const state = vi.hoisted(() => ({
  selectResults: [] as unknown[][],
  whereCondition: undefined as unknown,
  updateResult: [] as unknown[],
  selectMock: vi.fn(),
  updateMock: vi.fn(),
  authMock: vi.fn(),
  corsMock: vi.fn(),
}))

vi.mock('../../api/_lib/db.js', async () => ({
  db: { select: state.selectMock, update: state.updateMock },
  schema: await vi.importActual('../../api/_lib/schema.js'),
}))
vi.mock('../../api/_lib/auth.js', () => ({ getAuthUser: state.authMock }))
vi.mock('../../api/_lib/cors.js', () => ({ handleCors: state.corsMock }))

import handler from '../../api/_routes/_assets.js'

function response() {
  const result = { statusCode: 0, body: undefined as unknown, status(code: number) { this.statusCode = code; return this }, json(body: unknown) { this.body = body; return this } }
  return result
}

beforeEach(() => {
  state.selectResults.length = 0
  state.whereCondition = undefined
  state.updateResult = []
  state.authMock.mockReturnValue({ userId: 'editor-user', email: 'editor@example.fr', role: 'user' })
  state.corsMock.mockReturnValue(false)
  state.selectMock.mockImplementation(() => {
    const rows = state.selectResults.shift() ?? []
    const query = { from: () => query, where: () => query, limit: async () => rows }
    return query
  })
  state.updateMock.mockImplementation(() => {
    const query = {
      set: () => query,
      where: (condition: unknown) => { state.whereCondition = condition; return query },
      returning: async () => state.updateResult,
    }
    return query
  })
})

describe('asset family authorization', () => {
  it('scopes an asset update to the caller family, so a foreign asset ID cannot be changed', async () => {
    state.selectResults.push([{ familyId: 'family-a' }], [], [{ role: 'editor' }])
    state.updateResult = []
    const res = response()

    await handler({ method: 'PUT', body: { id: 'asset-from-family-b', label: 'Tampered' } } as never, res as never)

    const query = new PgDialect().sqlToQuery(state.whereCondition as never)
    expect(query.params).toContain('asset-from-family-b')
    expect(query.params).toContain('family-a')
    expect(res.statusCode).toBe(404)
  })

  it('rejects a read-only family member before attempting an asset mutation', async () => {
    state.selectResults.push([{ familyId: 'family-a' }], [], [{ role: 'member' }])
    const res = response()

    await handler({ method: 'DELETE', body: { id: 'asset-id' } } as never, res as never)

    expect(res.statusCode).toBe(403)
    expect(state.updateMock).not.toHaveBeenCalled()
  })
})
