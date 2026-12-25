import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PgDialect } from 'drizzle-orm/pg-core'

const state = vi.hoisted(() => ({
  selectResults: [] as unknown[][],
  updateResults: [] as unknown[][],
  whereConditions: [] as unknown[],
  selectMock: vi.fn(),
  updateMock: vi.fn(),
  insertMock: vi.fn(),
  authMock: vi.fn(),
  corsMock: vi.fn(),
}))

vi.mock('../../api/_lib/db.js', async () => ({
  db: { select: state.selectMock, update: state.updateMock, insert: state.insertMock },
  schema: await vi.importActual('../../api/_lib/schema.js'),
}))
vi.mock('../../api/_lib/auth.js', () => ({ getAuthUser: state.authMock }))
vi.mock('../../api/_lib/cors.js', () => ({ handleCors: state.corsMock }))
vi.mock('../../api/_lib/email.js', () => ({ sendInvitationEmail: vi.fn(), APP_URL: 'https://example.test' }))

import handler from '../../api/_routes/_family.js'

function response() {
  const result = { statusCode: 0, body: undefined as unknown, status(code: number) { this.statusCode = code; return this }, json(body: unknown) { this.body = body; return this } }
  return result
}

beforeEach(() => {
  state.selectResults.length = 0
  state.updateResults.length = 0
  state.whereConditions.length = 0
  state.authMock.mockReturnValue({ userId: 'user-1', email: 'me@example.fr', role: 'user' })
  state.corsMock.mockReturnValue(false)
  state.selectMock.mockImplementation(() => {
    const rows = state.selectResults.shift() ?? []
    const query = { from: () => query, where: (condition: unknown) => { state.whereConditions.push(condition); return query }, limit: async () => rows }
    return query
  })
  state.updateMock.mockImplementation(() => {
    const query = {
      set: () => query,
      where: (condition: unknown) => { state.whereConditions.push(condition); return query },
      returning: async () => state.updateResults.shift() ?? [],
    }
    return query
  })
  state.insertMock.mockImplementation(() => ({ values: async () => undefined }))
})

function compiledWhere(index = state.whereConditions.length - 1) {
  return new PgDialect().sqlToQuery(state.whereConditions[index] as never)
}

describe('invitation authorization', () => {
  it('scopes decline to the signed-in invitee and pending invitation', async () => {
    state.selectResults.push([{ token: 'invite-token' }])
    state.updateResults.push([])
    const res = response()

    await handler({ method: 'PATCH', query: { section: 'invitations' }, body: { invitationId: 'invite-1', action: 'decline', token: 'invite-token' } } as never, res as never)

    const query = compiledWhere()
    expect(query.params).toContain('invite-1')
    expect(query.params).toContain('me@example.fr')
    expect(query.params).toContain('pending')
    expect(res.statusCode).toBe(404)
  })

  it('prevents a member from cancelling a family invitation', async () => {
    state.selectResults.push([{ familyId: 'family-a' }], [], [{ role: 'member' }])
    const res = response()

    await handler({ method: 'PATCH', query: { section: 'invitations' }, body: { invitationId: 'invite-1', action: 'cancel' } } as never, res as never)

    expect(res.statusCode).toBe(403)
    expect(state.updateMock).not.toHaveBeenCalled()
  })

  it('scopes cancellation to the editor family and pending state', async () => {
    state.selectResults.push([{ familyId: 'family-a' }], [], [{ role: 'editor' }])
    state.updateResults.push([])
    const res = response()

    await handler({ method: 'PATCH', query: { section: 'invitations' }, body: { invitationId: 'invite-1', action: 'cancel' } } as never, res as never)

    const query = compiledWhere()
    expect(query.params).toContain('invite-1')
    expect(query.params).toContain('family-a')
    expect(query.params).toContain('pending')
  })

  it('does not grant access when another request already accepted the invitation', async () => {
    const res = response()

    await handler({ method: 'POST', query: { section: 'invitations', action: 'accept' }, body: { invitationId: 'invite-1' } } as never, res as never)

    const query = compiledWhere(0)
    expect(query.params).toContain('invite-1')
    expect(query.params).toContain('me@example.fr')
    expect(query.params).toContain('pending')
    expect(state.insertMock).not.toHaveBeenCalled()
    expect(res.statusCode).toBe(404)
  })
})
