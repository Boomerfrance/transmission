import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  selectResults: [] as unknown[][],
  selectMock: vi.fn(),
  executeMock: vi.fn(),
  authMock: vi.fn(),
  corsMock: vi.fn(),
  verifyAuth0Mock: vi.fn(),
  compareMock: vi.fn(),
}))

vi.mock('../../api/_lib/db.js', async () => ({
  db: { select: state.selectMock, execute: state.executeMock },
  schema: await vi.importActual('../../api/_lib/schema.js'),
}))
vi.mock('../../api/_lib/auth.js', () => ({
  getAuthUser: state.authMock,
  isJwtSecretConfigured: () => true,
  signToken: vi.fn(),
  verifyAuth0Token: state.verifyAuth0Mock,
}))
vi.mock('../../api/_lib/cors.js', () => ({ handleCors: state.corsMock }))
vi.mock('bcryptjs', () => ({ default: { compare: state.compareMock } }))

import handler from '../../api/_routes/_auth.js'

function response() {
  return {
    statusCode: 0,
    body: undefined as unknown,
    headers: {} as Record<string, string>,
    status(code: number) { this.statusCode = code; return this },
    setHeader(name: string, value: string) { this.headers[name] = value },
    json(body: unknown) { this.body = body; return this },
  }
}

beforeEach(() => {
  state.selectResults.length = 0
  state.authMock.mockReturnValue({ userId: '00000000-0000-4000-8000-000000000001', email: 'owner@example.fr', role: 'user' })
  state.corsMock.mockReturnValue(false)
  state.compareMock.mockResolvedValue(true)
  state.verifyAuth0Mock.mockResolvedValue({ sub: 'auth0|subject', email: 'owner@example.fr', emailVerified: true })
  state.executeMock.mockResolvedValue([])
  state.selectMock.mockImplementation(() => {
    const rows = state.selectResults.shift() ?? []
      const query = { from: () => query, leftJoin: () => query, where: () => query, limit: async () => rows, then: (resolve: (value: unknown[]) => unknown) => Promise.resolve(rows).then(resolve) }
    return query
  })
})

describe('account deletion', () => {
  it('blocks an owner while another user still has access to the family', async () => {
    state.selectResults.push(
      [{ id: '00000000-0000-4000-8000-000000000001', email: 'owner@example.fr', passwordHash: 'hash' }],
      [{ id: '00000000-0000-4000-8000-000000000002' }],
      [{ id: 'access-row' }],
    )
    const res = response()

    await handler({ method: 'DELETE', body: { confirmationEmail: 'owner@example.fr', password: 'valid' } } as never, res as never)

    expect(res.statusCode).toBe(409)
    expect(state.executeMock).not.toHaveBeenCalled()
  })

  it('requires exact email confirmation before checking credentials or deleting data', async () => {
    state.selectResults.push([
      { id: '00000000-0000-4000-8000-000000000001', email: 'owner@example.fr', passwordHash: 'hash' },
    ])
    const res = response()

    await handler({ method: 'DELETE', body: { confirmationEmail: 'OWNER@example.fr', password: 'valid' } } as never, res as never)

    expect(res.statusCode).toBe(400)
    expect(state.compareMock).not.toHaveBeenCalled()
    expect(state.executeMock).not.toHaveBeenCalled()
  })

  it('removes a confirmed collaborator account with one atomic database statement', async () => {
    state.selectResults.push(
      [{ id: '00000000-0000-4000-8000-000000000001', email: 'owner@example.fr', passwordHash: 'hash' }],
      [],
    )
    const res = response()

    await handler({ method: 'DELETE', body: { confirmationEmail: 'owner@example.fr', password: 'valid' } } as never, res as never)

    expect(res.statusCode).toBe(200)
    expect(state.executeMock).toHaveBeenCalledOnce()
  })

  it('requires a verified, matching Auth0 identity and recent auth_time', async () => {
    state.selectResults.push([
      { id: '00000000-0000-4000-8000-000000000001', email: 'owner@example.fr', passwordHash: 'AUTH0:auth0|subject' },
    ])
    const res = response()
    const header = btoa(JSON.stringify({ alg: 'RS256', kid: 'test-key' }))
    const payload = btoa(JSON.stringify({ auth_time: Date.now() / 1000 - 301 }))

    await handler({ method: 'DELETE', body: { confirmationEmail: 'owner@example.fr', idToken: `${header}.${payload}.signature` } } as never, res as never)

    expect(res.statusCode).toBe(401)
    expect(state.verifyAuth0Mock).toHaveBeenCalledOnce()
    expect(state.executeMock).not.toHaveBeenCalled()
  })

  it('exports family data without password hashes or document contents and disables caching', async () => {
    state.selectResults.push(
      [{ id: '00000000-0000-4000-8000-000000000001', name: 'Owner', email: 'owner@example.fr', role: 'user' }],
      [],
      [{ id: '00000000-0000-4000-8000-000000000002', ownerId: '00000000-0000-4000-8000-000000000001' }],
      [{ id: '00000000-0000-4000-8000-000000000002', name: 'Famille Owner' }],
      [{ id: 'member-1' }], [], [], [], [{ id: 'doc-1', name: 'Acte', fileName: 'acte.pdf' }], [], [], [], [], [],
    )
    const res = response()

    await handler({ method: 'GET', query: { action: 'export' } } as never, res as never)

    expect(res.statusCode).toBe(200)
    expect(res.headers['Cache-Control']).toContain('no-store')
    const data = res.body as { user: Record<string, unknown>; familyMembers: unknown[]; documents: Array<Record<string, unknown>> }
    expect(data.user.passwordHash).toBeUndefined()
    expect(data.familyMembers).toHaveLength(1)
    expect(data.documents[0].fileData).toBeUndefined()
  })
})
