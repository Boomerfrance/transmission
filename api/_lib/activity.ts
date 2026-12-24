import { db, schema } from './db.js'

/**
 * Record a generic family event. Callers must never include personal values in
 * action/entityType, and this table intentionally stores no event payload.
 * Events live until their family is deleted; deleting a user nulls actor
 * attribution while retaining the event.
 */
export async function recordFamilyActivity(
  familyId: string,
  actorId: string | null,
  action: string,
  entityType: string,
  entityId?: string,
): Promise<void> {
  try {
    await db.insert(schema.familyActivity).values({
      familyId,
      actorId,
      action,
      entityType,
      ...(entityId ? { entityId } : {}),
    })
  } catch (error) {
    // Activity is supplementary and must not break the underlying mutation.
    console.error('Family activity recording failed:', error)
  }
}
