import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  auth: vi.fn(),
  cors: vi.fn(),
  family: vi.fn(),
  insert: vi.fn(),
  select: vi.fn(),
  events: [] as unknown[],
  limit: vi.fn(),
}))

vi.mock('../_lib/db.js', async () => ({
  db: { insert: state.insert, select: state.select },
  schema: await vi.importActual('../_lib/schema.js'),
}))
vi.mock('../_lib/auth.js', () => ({ getAuthUser: state.auth }))
vi.mock('../_lib/cors.js', () => ({ handleCors: state.cors }))
vi.mock('../_lib/family.js', () => ({ getUserFamilyId: state.family }))

import handler from '../activity/index.js'
import { recordFamilyActivity } from '../_lib/activity.js'

function response() {
  return {
    statusCode: 0,
    body: undefined as unknown,
    status(code: number) { this.statusCode = code; return this },
    json(body: unknown) { this.body = body; return this },
  }
}

beforeEach(() => {
  state.auth.mockReturnValue({ userId: 'user-a' })
  state.cors.mockReturnValue(false)
  state.family.mockResolvedValue('family-a')
  state.events = []
  state.limit.mockReset().mockImplementation(async () => state.events)
  state.select.mockImplementation(() => {
    const query = {
      from: () => query,
      leftJoin: () => query,
      where: () => query,
      orderBy: () => query,
      limit: state.limit,
    }
    return query
  })
  state.insert.mockReset()
})

describe('family activity', () => {
  it('requires authentication and resolves events for the caller family', async () => {
    state.auth.mockReturnValueOnce(null)
    const unauthorized = response()
    await handler({ method: 'GET' } as never, unauthorized as never)
    expect(unauthorized.statusCode).toBe(401)
    expect(state.family).not.toHaveBeenCalled()

    state.events = [{ id: 'event-1', action: 'updated', entityType: 'document', entityId: null, createdAt: new Date(), actorName: null }]
    const res = response()
    await handler({ method: 'GET' } as never, res as never)
    expect(state.family).toHaveBeenCalledWith('user-a')
    expect(state.limit).toHaveBeenCalledWith(50)
    expect(res.statusCode).toBe(200)
    expect(res.body).toEqual([{ ...state.events[0], actorName: 'Compte supprimé' }])
  })

  it('does not throw when activity persistence fails', async () => {
    state.insert.mockReturnValue({ values: () => Promise.reject(new Error('db unavailable')) })
    await expect(recordFamilyActivity('family-a', 'user-a', 'created', 'document', 'doc-a')).resolves.toBeUndefined()
  })
})
