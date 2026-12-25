import { describe, expect, it, vi } from 'vitest'

vi.mock('../../api/_lib/db.js', async () => ({
  db: {},
  schema: await vi.importActual('../../api/_lib/schema.js'),
}))
vi.mock('../../api/_lib/auth.js', () => ({ getAuthUser: () => null }))

import handler from '../../api/router.js'

function response() {
  return {
    statusCode: 0,
    body: undefined as unknown,
    status(code: number) { this.statusCode = code; return this },
    json(body: unknown) { this.body = body; return this },
  }
}

describe('API router', () => {
  it('dispatches nested API paths to the matching endpoint', () => {
    const res = response()

    handler({ method: 'GET', query: { __route: 'simulator/compute' } } as never, res as never)

    expect(res.statusCode).toBe(405)
    expect(res.body).toEqual({ error: 'Method not allowed' })
  })

  it('returns a JSON 404 for paths without a registered endpoint', () => {
    const res = response()

    handler({ method: 'GET', query: { __route: 'unknown/path' } } as never, res as never)

    expect(res.statusCode).toBe(404)
    expect(res.body).toEqual({ error: 'API introuvable.' })
  })
})
