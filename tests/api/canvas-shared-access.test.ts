import { beforeEach, describe, expect, it, vi } from 'vitest'
import { PgDialect } from 'drizzle-orm/pg-core'

const state = vi.hoisted(() => ({
  authMock: vi.fn(),
  corsMock: vi.fn(),
  familyIdMock: vi.fn(),
  canEditFamilyMock: vi.fn(),
  activityMock: vi.fn(),
  agreementMock: vi.fn(),
  selectMock: vi.fn(),
  insertMock: vi.fn(),
  selectResults: [] as unknown[][],
  insertResult: [] as unknown[],
  insertValues: [] as unknown[],
  whereConditions: [] as unknown[],
}))

vi.mock('../../api/_lib/db.js', async () => ({
  db: { select: state.selectMock, insert: state.insertMock },
  schema: await vi.importActual('../../api/_lib/schema.js'),
}))
vi.mock('../../api/_lib/auth.js', () => ({ getAuthUser: state.authMock }))
vi.mock('../../api/_lib/cors.js', () => ({ handleCors: state.corsMock }))
vi.mock('../../api/_lib/family.js', () => ({ getUserFamilyId: state.familyIdMock, canEditFamily: state.canEditFamilyMock }))
vi.mock('../../api/_lib/activity.js', () => ({ recordFamilyActivity: state.activityMock }))
vi.mock('../../api/_lib/canvas-agreement.js', () => ({ addCanvasAgreementStatus: state.agreementMock }))

import handler from '../../api/_routes/_canvas.js'

const FAMILY_ID = 'family-a'
const OWNER_ID = 'owner-a'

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
  state.authMock.mockReturnValue({ userId: OWNER_ID, email: 'owner@example.fr', role: 'user' })
  state.corsMock.mockReturnValue(false)
  state.familyIdMock.mockResolvedValue(FAMILY_ID)
  state.canEditFamilyMock.mockResolvedValue(true)
  state.activityMock.mockResolvedValue(undefined)
  state.agreementMock.mockImplementation(async (_familyId: string, answers: unknown[]) => answers)
  state.selectResults.length = 0
  state.insertResult = []
  state.insertValues.length = 0
  state.whereConditions.length = 0
  state.selectMock.mockImplementation(() => {
    const rows = state.selectResults.shift() ?? []
    const query = {
      from: () => query,
      leftJoin: () => query,
      where: (condition: unknown) => { state.whereConditions.push(condition); return query },
      limit: async () => rows,
      then: (resolve: (value: unknown[]) => unknown, reject: (error: unknown) => unknown) => Promise.resolve(rows).then(resolve, reject),
    }
    return query
  })
  state.insertMock.mockImplementation(() => {
    const query = {
      values: (values: unknown) => { state.insertValues.push(values); return query },
      returning: async () => state.insertResult,
    }
    return query
  })
})

describe('shared Canvas access', () => {
  it('lets a member read the family Canvas without edit permission', async () => {
    state.authMock.mockReturnValue({ userId: 'member-a', email: 'member@example.fr', role: 'user' })
    state.selectResults.push([{ id: 'shared-answer', familyId: FAMILY_ID, sectionId: 'values', questionId: 'core_values', answer: 'La solidarité' }])
    const res = response()

    await handler({ method: 'GET' } as never, res as never)

    expect(res.statusCode).toBe(200)
    expect(state.canEditFamilyMock).not.toHaveBeenCalled()
    expect(compiledWhere(0).params).toContain(FAMILY_ID)
  })

  it('blocks a member from changing the shared family answer', async () => {
    state.authMock.mockReturnValue({ userId: 'member-a', email: 'member@example.fr', role: 'user' })
    state.canEditFamilyMock.mockResolvedValue(false)
    const res = response()

    await handler({ method: 'POST', body: { sectionId: 'values', questionId: 'core_values', answer: 'Mon point de vue' } } as never, res as never)

    expect(res.statusCode).toBe(403)
    expect(state.selectMock).not.toHaveBeenCalled()
    expect(state.insertMock).not.toHaveBeenCalled()
  })

  it.each(['owner', 'editor'])('%s can change a family-scoped shared answer', async (role) => {
    const userId = role === 'owner' ? OWNER_ID : 'editor-a'
    state.authMock.mockReturnValue({ userId, email: `${role}@example.fr`, role: 'user' })
    state.canEditFamilyMock.mockResolvedValue(true)
    state.selectResults.push([])
    state.insertResult = [{ id: 'shared-answer', familyId: FAMILY_ID, sectionId: 'values', questionId: 'core_values', answer: 'La solidarité', answeredBy: userId }]
    state.selectResults.push([{ name: role }])
    const res = response()

    await handler({ method: 'POST', body: { sectionId: 'values', questionId: 'core_values', answer: 'La solidarité' } } as never, res as never)

    expect(res.statusCode).toBe(201)
    expect(state.insertValues[0]).toMatchObject({ familyId: FAMILY_ID, answeredBy: userId, questionId: 'core_values' })
    expect(compiledWhere(0).params).toContain(FAMILY_ID)
    expect(state.activityMock).toHaveBeenCalledWith(FAMILY_ID, userId, 'created', 'canvas_answer', 'shared-answer')
  })

  it.each([
    { sectionId: 'unknown', questionId: 'core_values', answer: 'Texte' },
    { sectionId: 'values', questionId: 'unknown', answer: 'Texte' },
    { sectionId: 'family', questionId: 'core_values', answer: 'Texte' },
    { sectionId: 'values', questionId: 'transmission_goal', answer: 'Valeur non proposée' },
    { sectionId: 'communication', questionId: 'alignment_level', answer: '11' },
    { sectionId: 'communication', questionId: 'alignment_level', answer: '1.5' },
  ])('rejects invalid Canvas answer identifiers and choices: $sectionId/$questionId', async (body) => {
    const res = response()

    await handler({ method: 'POST', body } as never, res as never)

    expect(res.statusCode).toBe(400)
    expect(state.selectMock).not.toHaveBeenCalled()
    expect(state.insertMock).not.toHaveBeenCalled()
  })

  it.each([
    { sectionId: 'values', questionId: 'transmission_goal', answer: 'Autre' },
    { sectionId: 'communication', questionId: 'alignment_level', answer: '1' },
    { sectionId: 'communication', questionId: 'alignment_level', answer: '10' },
    { sectionId: 'values', questionId: 'core_values', answer: '' },
  ])('accepts valid Canvas answer boundary values: $questionId = "$answer"', async (body) => {
    state.selectResults.push([])
    state.insertResult = [{ id: 'shared-answer', familyId: FAMILY_ID, ...body, answeredBy: OWNER_ID }]
    state.selectResults.push([{ name: 'Owner' }])
    const res = response()

    await handler({ method: 'POST', body } as never, res as never)

    expect(res.statusCode).toBe(201)
    expect(state.insertValues[0]).toMatchObject({ familyId: FAMILY_ID, ...body })
  })
})
