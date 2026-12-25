import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PgDialect } from 'drizzle-orm/pg-core'

const state = vi.hoisted(() => ({
  authMock: vi.fn(),
  corsMock: vi.fn(),
  familyIdMock: vi.fn(),
  familyRoleMock: vi.fn(),
  activityMock: vi.fn(),
  selectMock: vi.fn(),
  insertMock: vi.fn(),
  deleteMock: vi.fn(),
  selectResults: [] as unknown[][],
  insertResult: [] as unknown[],
  deleteResult: [] as unknown[],
  insertValues: [] as unknown[],
  upsertConfig: undefined as unknown,
  whereConditions: [] as unknown[],
}))

vi.mock('../../api/_lib/db.js', async () => ({
  db: { select: state.selectMock, insert: state.insertMock, delete: state.deleteMock },
  schema: await vi.importActual('../../api/_lib/schema.js'),
}))
vi.mock('../../api/_lib/auth.js', () => ({ getAuthUser: state.authMock }))
vi.mock('../../api/_lib/cors.js', () => ({ handleCors: state.corsMock }))
vi.mock('../../api/_lib/family.js', () => ({ getUserFamilyId: state.familyIdMock, getUserFamilyRole: state.familyRoleMock }))
vi.mock('../../api/_lib/activity.js', () => ({ recordFamilyActivity: state.activityMock }))

import handler from '../../api/_routes/_canvas-responses.js'

const FAMILY_ID = 'family-a'
const USER_ID = 'member-a'

function response() {
  return {
    statusCode: 0,
    body: undefined as unknown,
    status(code: number) { this.statusCode = code; return this },
    json(body: unknown) { this.body = body; return this },
  }
}

function compiledWhere(index = state.whereConditions.length - 1) {
  return new PgDialect().sqlToQuery(state.whereConditions[index] as never)
}

beforeEach(() => {
  state.authMock.mockReturnValue({ userId: USER_ID, email: 'member@example.fr', role: 'user' })
  state.corsMock.mockReturnValue(false)
  state.familyIdMock.mockResolvedValue(FAMILY_ID)
  state.familyRoleMock.mockResolvedValue('member')
  state.activityMock.mockResolvedValue(undefined)
  state.selectResults.length = 0
  state.insertResult = []
  state.deleteResult = []
  state.insertValues.length = 0
  state.upsertConfig = undefined
  state.whereConditions.length = 0
  state.selectMock.mockImplementation(() => {
    const rows = state.selectResults.shift() ?? []
    const query = {
      from: () => query,
      leftJoin: () => query,
      where: (condition: unknown) => { state.whereConditions.push(condition); return query },
      orderBy: () => query,
      limit: async () => rows,
      then: (resolve: (value: unknown[]) => unknown, reject: (error: unknown) => unknown) => Promise.resolve(rows).then(resolve, reject),
    }
    return query
  })
  state.insertMock.mockImplementation(() => {
    const query = {
      values: (values: unknown) => { state.insertValues.push(values); return query },
      onConflictDoUpdate: (config: unknown) => { state.upsertConfig = config; return query },
      returning: async () => state.insertResult,
    }
    return query
  })
  state.deleteMock.mockImplementation(() => {
    const query = {
      where: (condition: unknown) => { state.whereConditions.push(condition); return query },
      returning: async () => state.deleteResult,
    }
    return query
  })
})

describe('personal Canvas response access', () => {
  it.each(['owner', 'editor', 'member'])('%s can upsert only their own family-scoped response', async (role) => {
    state.familyRoleMock.mockResolvedValue(role)
    state.selectResults.push([], [{ name: 'Membre' }])
    state.insertResult = [{
      id: 'response-a',
      familyId: FAMILY_ID,
      sectionId: 'values',
      questionId: 'core_values',
      answer: 'La solidarité',
      respondentUserId: USER_ID,
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:00Z'),
    }]
    const res = response()

    await handler({ method: 'POST', body: { sectionId: 'values', questionId: 'core_values', answer: 'La solidarité' } } as never, res as never)

    expect(res.statusCode).toBe(201)
    expect(state.insertValues[0]).toMatchObject({ familyId: FAMILY_ID, respondentUserId: USER_ID, questionId: 'core_values' })
    expect((state.upsertConfig as { target: unknown[] }).target).toHaveLength(3)
    expect((state.upsertConfig as { target: unknown[] }).target).toContainEqual(expect.objectContaining({ name: 'family_id' }))
    expect((state.upsertConfig as { target: unknown[] }).target).toContainEqual(expect.objectContaining({ name: 'respondent_user_id' }))
    expect((res.body as { respondentUserId: string }).respondentUserId).toBe(USER_ID)
  })

  it('does not access response records for a user without a current family role', async () => {
    state.familyRoleMock.mockResolvedValue(null)
    const res = response()

    await handler({ method: 'POST', body: { sectionId: 'values', questionId: 'core_values', answer: 'La solidarité' } } as never, res as never)

    expect(res.statusCode).toBe(404)
    expect(state.selectMock).not.toHaveBeenCalled()
    expect(state.insertMock).not.toHaveBeenCalled()
  })

  it('lists only responses from the resolved family and anonymizes deleted authors', async () => {
    state.selectResults.push([{
      id: 'response-a', sectionId: 'values', questionId: 'core_values', answer: 'La solidarité',
      respondentUserId: null, respondentName: null, createdAt: new Date(), updatedAt: new Date(),
    }])
    const res = response()

    await handler({ method: 'GET' } as never, res as never)

    expect(res.statusCode).toBe(200)
    expect((res.body as Array<{ respondentName: string }>)[0].respondentName).toBe('Compte supprimé')
    expect(compiledWhere(0).params).toContain(FAMILY_ID)
  })

  it('deletes only the signed-in member response for that family and question', async () => {
    state.deleteResult = [{ id: 'response-a' }]
    const res = response()

    await handler({ method: 'DELETE', body: { questionId: 'core_values' } } as never, res as never)

    expect(res.statusCode).toBe(200)
    expect(compiledWhere().params).toEqual(expect.arrayContaining([FAMILY_ID, 'core_values', USER_ID]))
    expect(state.activityMock).toHaveBeenCalledWith(FAMILY_ID, USER_ID, 'deleted', 'canvas_response', 'response-a')
  })

  it('rejects blank responses before reading or writing response records', async () => {
    const res = response()

    await handler({ method: 'POST', body: { sectionId: 'values', questionId: 'core_values', answer: '   ' } } as never, res as never)

    expect(res.statusCode).toBe(400)
    expect(state.selectMock).not.toHaveBeenCalled()
    expect(state.insertMock).not.toHaveBeenCalled()
  })

  it.each([
    { sectionId: 'unknown', questionId: 'core_values', answer: 'Ma réponse' },
    { sectionId: 'values', questionId: 'unknown', answer: 'Ma réponse' },
    { sectionId: 'family', questionId: 'core_values', answer: 'Ma réponse' },
  ])('rejects a personal response for an unknown question: $sectionId/$questionId', async (body) => {
    const res = response()

    await handler({ method: 'POST', body } as never, res as never)

    expect(res.statusCode).toBe(400)
    expect(state.selectMock).not.toHaveBeenCalled()
    expect(state.insertMock).not.toHaveBeenCalled()
  })
})
