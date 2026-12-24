import type { VercelRequest, VercelResponse } from '@vercel/node'
import { desc, eq } from 'drizzle-orm'
import { db, schema } from '../_lib/db.js'
import { getAuthUser } from '../_lib/auth.js'
import { handleCors } from '../_lib/cors.js'
import { getUserFamilyId } from '../_lib/family.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) return
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })

  const auth = getAuthUser(req)
  if (!auth) return res.status(401).json({ error: 'Non authentifié.' })

  try {
    const familyId = await getUserFamilyId(auth.userId)
    if (!familyId) return res.status(404).json({ error: 'Famille introuvable.' })

    const events = await db
      .select({
        id: schema.familyActivity.id,
        action: schema.familyActivity.action,
        entityType: schema.familyActivity.entityType,
        entityId: schema.familyActivity.entityId,
        createdAt: schema.familyActivity.createdAt,
        actorName: schema.users.name,
      })
      .from(schema.familyActivity)
      .leftJoin(schema.users, eq(schema.familyActivity.actorId, schema.users.id))
      .where(eq(schema.familyActivity.familyId, familyId))
      .orderBy(desc(schema.familyActivity.createdAt))
      .limit(50)

    return res.status(200).json(events.map((event) => ({
      ...event,
      actorName: event.actorName ?? 'Compte supprimé',
    })))
  } catch (error) {
    console.error('Activity error:', error)
    return res.status(500).json({ error: 'Erreur serveur.' })
  }
}
