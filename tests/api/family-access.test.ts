import { beforeEach, describe, expect, it, vi } from 'vitest'

const { selectMock, selectQueue } = vi.hoisted(() => ({
  selectMock: vi.fn(),
  selectQueue: [] as unknown[][],
}))

vi.mock('../../api/_lib/db.js', () => ({
  db: { select: selectMock },
  schema: {
    families: { id: 'families.id', ownerId: 'families.ownerId' },
    familyAccess: { familyId: 'familyAccess.familyId', userId: 'familyAccess.userId', role: 'familyAccess.role' },
  },
}))

import { canEditFamily, getUserFamilyId } from '../../api/_lib/family.js'

function queueSelectResult(rows: unknown[]) {
  selectQueue.push(rows)
}

beforeEach(() => {
  selectQueue.length = 0
  selectMock.mockImplementation(() => {
    const rows = selectQueue.shift() ?? []
    const query = {
      from: () => query,
      where: () => query,
      limit: async () => rows,
    }
    return query
  })
})

describe('family access policy', () => {
  it('resolves an invited member to their granted family', async () => {
    queueSelectResult([{ familyId: 'family-shared' }])
    await expect(getUserFamilyId('user-member')).resolves.toBe('family-shared')
    expect(selectMock).toHaveBeenCalledTimes(1)
  })

  it('falls back to the family owned by the user', async () => {
    queueSelectResult([])
    queueSelectResult([{ id: 'family-owned' }])
    await expect(getUserFamilyId('user-owner')).resolves.toBe('family-owned')
  })

  it('allows an owner to edit their own family', async () => {
    queueSelectResult([{ id: 'family-owned' }])
    await expect(canEditFamily('user-owner', 'family-owned')).resolves.toBe(true)
  })

  it('allows an editor only in the family where that role was granted', async () => {
    queueSelectResult([])
    queueSelectResult([{ role: 'editor' }])
    await expect(canEditFamily('user-editor', 'family-a')).resolves.toBe(true)

    queueSelectResult([])
    queueSelectResult([{ role: 'member' }])
    await expect(canEditFamily('user-member', 'family-a')).resolves.toBe(false)

    queueSelectResult([])
    queueSelectResult([])
    await expect(canEditFamily('user-editor', 'family-b')).resolves.toBe(false)
  })
})
