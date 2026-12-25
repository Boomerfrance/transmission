import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  authMock: vi.fn(),
  corsMock: vi.fn(),
  familyIdMock: vi.fn(),
  canEditFamilyMock: vi.fn(),
  selectMock: vi.fn(),
  insertMock: vi.fn(),
  updateMock: vi.fn(),
}))

vi.mock('../../api/_lib/db.js', async () => ({
  db: { select: state.selectMock, insert: state.insertMock, update: state.updateMock },
  schema: await vi.importActual('../../api/_lib/schema.js'),
}))
vi.mock('../../api/_lib/auth.js', () => ({ getAuthUser: state.authMock }))
vi.mock('../../api/_lib/cors.js', () => ({ handleCors: state.corsMock }))
vi.mock('../../api/_lib/family.js', () => ({ getUserFamilyId: state.familyIdMock, canEditFamily: state.canEditFamilyMock }))
vi.mock('../../api/_lib/activity.js', () => ({ recordFamilyActivity: vi.fn() }))
vi.mock('../../api/_lib/email.js', () => ({ sendInvitationEmail: vi.fn(), APP_URL: 'https://example.test' }))

import handler from '../../api/_routes/_family.js'
import { FAMILY_RELATIONSHIPS, isFamilyRelationship } from '../../src/lib/family-relationships'

function response() {
  return {
    statusCode: 0,
    body: undefined as unknown,
    status(code: number) { this.statusCode = code; return this },
    json(body: unknown) { this.body = body; return this },
  }
}

beforeEach(() => {
  state.authMock.mockReturnValue({ userId: 'owner-a', email: 'owner@example.fr', role: 'user' })
  state.corsMock.mockReturnValue(false)
  state.familyIdMock.mockResolvedValue('family-a')
  state.canEditFamilyMock.mockResolvedValue(true)
  state.selectMock.mockReset()
  state.selectMock.mockImplementation(() => {
    const query = {
      from: () => query,
      where: () => query,
      limit: async () => [{ familyId: 'family-a' }],
    }
    return query
  })
  state.insertMock.mockReset()
  state.updateMock.mockReset()
})

describe('family relationship validation', () => {
  it('uses the same exact relationship values in the form and API validator', () => {
    for (const relationship of FAMILY_RELATIONSHIPS) {
      expect(isFamilyRelationship(relationship.value)).toBe(true)
    }
    expect(isFamilyRelationship('child')).toBe(false)
    expect(isFamilyRelationship('')).toBe(false)
    expect(isFamilyRelationship(undefined)).toBe(false)
  })

  it.each(['child', '', undefined])('rejects unsupported relationship %s when adding a member', async (relationship) => {
    const res = response()

    await handler({
      method: 'POST',
      query: {},
      body: { name: 'Camille Exemple', relationship },
    } as never, res as never)

    expect(res.statusCode).toBe(400)
    expect(state.insertMock).not.toHaveBeenCalled()
  })

  it('rejects unsupported relationship updates before changing a member', async () => {
    const res = response()

    await handler({
      method: 'PUT',
      query: {},
      body: { id: 'member-a', relationship: 'child' },
    } as never, res as never)

    expect(res.statusCode).toBe(400)
    expect(state.updateMock).not.toHaveBeenCalled()
  })
})
