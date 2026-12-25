import { beforeEach, describe, expect, it, vi } from 'vitest'
import jwt from 'jsonwebtoken'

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
vi.mock('../../api/_lib/auth.js', () => ({ getAuthUser: state.authMock, isJwtSecretConfigured: () => true, signToken: vi.fn(), verifyAuth0Token: state.verifyAuth0Mock }))
vi.mock('../../api/_lib/cors.js', () => ({ handleCors: state.corsMock }))
vi.mock('../../api/_lib/email.js', () => ({ sendPasswordResetEmail: vi.fn() }))
vi.mock('bcryptjs', () => ({ default: { compare: state.compareMock, hash: vi.fn() } }))

import handler from '../../api/_routes/_auth.js'

const OWNER_ID = '00000000-0000-4000-8000-000000000001'
const FAMILY_ID = '00000000-0000-4000-8000-000000000002'
const email = 'owner@example.fr'
const owner = { id: OWNER_ID, email, passwordHash: 'password-hash', name: 'Owner', role: 'user' }

function response() {
  return {
    statusCode: 0,
    body: undefined as unknown,
    status(code: number) { this.statusCode = code; return this },
    json(body: unknown) { this.body = body; return this },
  }
}

async function runDelete(body: Record<string, unknown>) {
  const res = response()
  await handler({ method: 'DELETE', body } as never, res as never)
  return res
}

beforeEach(() => {
  state.selectResults.length = 0
  state.authMock.mockReturnValue({ userId: OWNER_ID, email, role: 'user' })
  state.corsMock.mockReturnValue(false)
  state.executeMock.mockResolvedValue([])
  state.compareMock.mockResolvedValue(true)
  state.verifyAuth0Mock.mockResolvedValue({ sub: 'auth0|subject', email, emailVerified: true })
  state.selectMock.mockImplementation(() => {
    const rows = state.selectResults.shift() ?? []
    const query = { from: () => query, where: () => query, limit: async () => rows }
    return query
  })
})

describe('account deletion authorization guards', () => {
  it('does not execute deletion SQL for a wrong local password', async () => {
    state.selectResults.push([owner])
    state.compareMock.mockResolvedValue(false)
    const res = await runDelete({ confirmationEmail: email, password: 'incorrect' })

    expect(res.statusCode).toBe(401)
    expect(state.executeMock).not.toHaveBeenCalled()
  })

  it('blocks an owner with a family member who still has access', async () => {
    state.selectResults.push([owner], [{ id: FAMILY_ID }], [{ id: 'access-row' }])
    const res = await runDelete({ confirmationEmail: email, password: 'correct' })

    expect(res.statusCode).toBe(409)
    expect(state.executeMock).not.toHaveBeenCalled()
  })

  it('executes deletion once for an owner with no other family members', async () => {
    state.selectResults.push([owner], [{ id: FAMILY_ID }], [])
    const res = await runDelete({ confirmationEmail: email, password: 'correct' })

    expect(res.statusCode).toBe(200)
    expect(state.executeMock).toHaveBeenCalledTimes(1)
  })

  it('executes deletion once for a collaborator without deleting a family they do not own', async () => {
    state.selectResults.push([{ ...owner, id: '00000000-0000-4000-8000-000000000003' }], [])
    state.authMock.mockReturnValue({ userId: '00000000-0000-4000-8000-000000000003', email, role: 'user' })
    const res = await runDelete({ confirmationEmail: email, password: 'correct' })

    expect(res.statusCode).toBe(200)
    expect(state.executeMock).toHaveBeenCalledTimes(1)
  })

  it('accepts a fresh Auth0 token only when its verified subject and email match', async () => {
    const auth0User = { ...owner, passwordHash: 'AUTH0:auth0|subject' }
    state.selectResults.push([auth0User], [])
    const idToken = jwt.sign({ auth_time: Math.floor(Date.now() / 1000) - 30 }, 'test-secret')
    const res = await runDelete({ confirmationEmail: email, idToken })

    expect(state.verifyAuth0Mock).toHaveBeenCalledWith(idToken)
    expect(state.executeMock).toHaveBeenCalledTimes(1)
    expect(res.statusCode).toBe(200)
  })

  it('rejects Auth0 tokens with stale, unverified, or mismatched identities', async () => {
    const auth0User = { ...owner, passwordHash: 'AUTH0:auth0|subject' }
    const staleToken = jwt.sign({ auth_time: Math.floor(Date.now() / 1000) - 600 }, 'test-secret')
    state.selectResults.push([auth0User])
    const staleRes = await runDelete({ confirmationEmail: email, idToken: staleToken })
    expect(staleRes.statusCode).toBe(401)
    expect(state.executeMock).not.toHaveBeenCalled()

    state.selectResults.push([auth0User])
    state.verifyAuth0Mock.mockResolvedValueOnce({ sub: 'auth0|other', email, emailVerified: true })
    const freshToken = jwt.sign({ auth_time: Math.floor(Date.now() / 1000) - 30 }, 'test-secret')
    const mismatchRes = await runDelete({ confirmationEmail: email, idToken: freshToken })
    expect(mismatchRes.statusCode).toBe(401)
    expect(state.executeMock).not.toHaveBeenCalled()

    state.selectResults.push([auth0User])
    state.verifyAuth0Mock.mockResolvedValueOnce({ sub: 'auth0|subject', email, emailVerified: false })
    const unverifiedRes = await runDelete({ confirmationEmail: email, idToken: freshToken })
    expect(unverifiedRes.statusCode).toBe(401)
    expect(state.executeMock).not.toHaveBeenCalled()
  })
})
