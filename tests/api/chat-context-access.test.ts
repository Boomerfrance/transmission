import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  authMock: vi.fn(),
  corsMock: vi.fn(),
  familyIdMock: vi.fn(),
  selectMock: vi.fn(),
  insertMock: vi.fn(),
  fetchMock: vi.fn(),
  selectResults: [] as Array<unknown[] | Error>,
}))

vi.mock('../../api/_lib/db.js', async () => ({
  db: { select: state.selectMock, insert: state.insertMock },
  schema: await vi.importActual('../../api/_lib/schema.js'),
}))
vi.mock('../../api/_lib/auth.js', () => ({ getAuthUser: state.authMock }))
vi.mock('../../api/_lib/cors.js', () => ({ handleCors: state.corsMock }))
vi.mock('../../api/_lib/family.js', () => ({ getUserFamilyId: state.familyIdMock }))

const previousOpenRouterKey = process.env.OPENROUTER_API_KEY
process.env.OPENROUTER_API_KEY = 'test-key'
const handler = (await import('../../api/_routes/_chat.js')).default
if (previousOpenRouterKey === undefined) delete process.env.OPENROUTER_API_KEY
else process.env.OPENROUTER_API_KEY = previousOpenRouterKey

function response() {
  return {
    statusCode: 0,
    body: undefined as unknown,
    status(code: number) { this.statusCode = code; return this },
    json(body: unknown) { this.body = body; return this },
  }
}

beforeEach(() => {
  state.authMock.mockReturnValue({ userId: 'member-a', email: 'member@example.fr', role: 'user' })
  state.corsMock.mockReturnValue(false)
  state.familyIdMock.mockResolvedValue('family-a')
  state.selectResults.length = 0
  state.selectMock.mockImplementation(() => {
    const result = state.selectResults.shift() ?? []
    const load = async () => {
      if (result instanceof Error) throw result
      return result
    }
    const query = {
      from: () => query,
      where: () => query,
      limit: load,
      then: (resolve: (value: unknown[]) => unknown, reject: (error: unknown) => unknown) => load().then(resolve, reject),
    }
    return query
  })
  state.insertMock.mockClear()
  state.fetchMock.mockReset()
  vi.stubGlobal('fetch', state.fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('chat family context', () => {
  it('does not send or save a message when requested family context cannot load', async () => {
    state.selectResults.push([], new Error('family context query failed'))
    const res = response()

    await handler({
      method: 'POST',
      body: { message: 'Que faut-il préparer ?', includeFamilyContext: true },
    } as never, res as never)

    expect(res.statusCode).toBe(503)
    expect((res.body as { error: string }).error).toContain('Aucun message n’a été transmis à l’assistant')
    expect(state.fetchMock).not.toHaveBeenCalled()
    expect(state.insertMock).not.toHaveBeenCalled()
  })
})
