import { and, eq } from 'drizzle-orm'
import { db, schema } from './db.js'

/** Return the family a user owns or has been granted access to. */
export async function getUserFamilyId(userId: string): Promise<string | null> {
  const [access] = await db
    .select({ familyId: schema.familyAccess.familyId })
    .from(schema.familyAccess)
    .where(eq(schema.familyAccess.userId, userId))
    .limit(1)

  if (access) return access.familyId

  const [family] = await db
    .select({ id: schema.families.id })
    .from(schema.families)
    .where(eq(schema.families.ownerId, userId))
    .limit(1)

  return family?.id ?? null
}

export type FamilyRole = 'owner' | 'editor' | 'member'

export async function getUserFamilyRole(userId: string, familyId?: string | null): Promise<FamilyRole | null> {
  const resolvedFamilyId = familyId ?? await getUserFamilyId(userId)
  if (!resolvedFamilyId) return null

  const [family] = await db.select({ ownerId: schema.families.ownerId }).from(schema.families)
    .where(eq(schema.families.id, resolvedFamilyId)).limit(1)
  if (!family) return null
  if (family.ownerId === userId) return 'owner'

  const [access] = await db.select({ role: schema.familyAccess.role }).from(schema.familyAccess)
    .where(and(eq(schema.familyAccess.userId, userId), eq(schema.familyAccess.familyId, resolvedFamilyId))).limit(1)
  return access?.role === 'editor' ? 'editor' : access?.role === 'member' ? 'member' : null
}

/** Owners can edit; invited users need the editor role. */
export async function canEditFamily(userId: string, familyId: string): Promise<boolean> {
  const [family] = await db.select({ id: schema.families.id }).from(schema.families)
    .where(eq(schema.families.ownerId, userId)).limit(1)
  if (family?.id === familyId) return true

  const [access] = await db.select({ role: schema.familyAccess.role }).from(schema.familyAccess)
    .where(and(eq(schema.familyAccess.userId, userId), eq(schema.familyAccess.familyId, familyId))).limit(1)
  return access?.role === 'editor'
}
