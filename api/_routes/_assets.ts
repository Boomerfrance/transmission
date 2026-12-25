import type { VercelRequest, VercelResponse } from '@vercel/node'
import { eq, and } from 'drizzle-orm'
import { db, schema } from '../_lib/db.js'
import { getAuthUser } from '../_lib/auth.js'
import { handleCors } from '../_lib/cors.js'
import { canEditFamily, getUserFamilyId } from '../_lib/family.js'
import { recordFamilyActivity } from '../_lib/activity.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) return

  const auth = getAuthUser(req)
  if (!auth) return res.status(401).json({ error: 'Non authentifié.' })

  // Get user's family
  const familyId = await getUserFamilyId(auth.userId)
  if (!familyId) return res.status(404).json({ error: 'Famille introuvable.' })
  if (req.method !== 'GET' && !(await canEditFamily(auth.userId, familyId))) return res.status(403).json({ error: 'Accès en lecture seule.' })

  try {
    // GET — list assets
    if (req.method === 'GET') {
      const items = await db.select().from(schema.assets).where(eq(schema.assets.familyId, familyId))
      return res.status(200).json(items)
    }

    // POST — create asset
    if (req.method === 'POST') {
      const { category, label, value, notes } = req.body
      if (!category || !label || value === undefined) {
        return res.status(400).json({ error: 'category, label et value sont requis.' })
      }
      const [asset] = await db.insert(schema.assets).values({ familyId, category, label, value: String(value), notes: notes || null }).returning()
      await recordFamilyActivity(familyId, auth.userId, 'created', 'asset', asset.id)
      return res.status(201).json(asset)
    }

    // PUT — update asset
    if (req.method === 'PUT') {
      const { id, category, label, value, notes } = req.body
      if (!id) return res.status(400).json({ error: 'id est requis.' })
      const [updated] = await db.update(schema.assets).set({
        ...(category && { category }),
        ...(label && { label }),
        ...(value !== undefined && { value: String(value) }),
        ...(notes !== undefined && { notes }),
        updatedAt: new Date(),
      }).where(and(eq(schema.assets.id, id), eq(schema.assets.familyId, familyId))).returning()
      if (!updated) return res.status(404).json({ error: 'Bien non trouvé.' })
      await recordFamilyActivity(familyId, auth.userId, 'updated', 'asset', updated.id)
      return res.status(200).json(updated)
    }

    // DELETE — remove asset
    if (req.method === 'DELETE') {
      const { id } = req.body || req.query
      if (!id) return res.status(400).json({ error: 'id est requis.' })
      const [deleted] = await db.delete(schema.assets).where(and(eq(schema.assets.id, id as string), eq(schema.assets.familyId, familyId))).returning({ id: schema.assets.id })
      if (deleted) await recordFamilyActivity(familyId, auth.userId, 'deleted', 'asset', deleted.id)
      return res.status(200).json({ success: true })
    }

    return res.status(405).json({ error: 'Method not allowed' })
  } catch (err) {
    console.error('Assets error:', err)
    return res.status(500).json({ error: 'Erreur serveur.' })
  }
}
