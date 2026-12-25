import type { VercelRequest, VercelResponse } from '@vercel/node'
import { and, eq, sql } from 'drizzle-orm'
import { db, schema } from '../_lib/db.js'
import { getAuthUser } from '../_lib/auth.js'
import { handleCors } from '../_lib/cors.js'
import { getUserFamilyId, getUserFamilyRole } from '../_lib/family.js'
import { recordFamilyActivity } from '../_lib/activity.js'
import { getCanvasQuestion } from '../../src/lib/canvas-questionnaire.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) return

  const auth = getAuthUser(req)
  if (!auth) return res.status(401).json({ error: 'Non authentifié.' })

  let familyId: string | null
  try {
    familyId = await getUserFamilyId(auth.userId)
    if (familyId && !(await getUserFamilyRole(auth.userId, familyId))) familyId = null
  } catch (error) {
    console.error('Canvas family lookup error:', error)
    return res.status(500).json({ error: 'L’espace familial n’a pas pu être chargé.' })
  }
  if (!familyId) return res.status(404).json({ error: 'Famille introuvable.' })

  if (req.method === 'GET') {
    try {
      const responses = await db.select({
        id: schema.canvasResponses.id,
        sectionId: schema.canvasResponses.sectionId,
        questionId: schema.canvasResponses.questionId,
        answer: schema.canvasResponses.answer,
        respondentUserId: schema.canvasResponses.respondentUserId,
        respondentName: schema.users.name,
        createdAt: schema.canvasResponses.createdAt,
        updatedAt: schema.canvasResponses.updatedAt,
      })
        .from(schema.canvasResponses)
        .leftJoin(schema.users, eq(schema.canvasResponses.respondentUserId, schema.users.id))
        .where(eq(schema.canvasResponses.familyId, familyId))
        .orderBy(schema.canvasResponses.createdAt)

      return res.status(200).json(responses.map((response) => ({
        ...response,
        respondentName: response.respondentName ?? 'Compte supprimé',
      })))
    } catch (error) {
      console.error('Canvas responses list error:', error)
      return res.status(500).json({ error: 'Les réponses individuelles n’ont pas pu être chargées.' })
    }
  }

  try {
    if (req.method === 'POST') {
      const { sectionId, questionId, answer } = req.body || {}
      if (typeof sectionId !== 'string' || sectionId.length < 1 || sectionId.length > 100
        || typeof questionId !== 'string' || questionId.length < 1 || questionId.length > 100
        || typeof answer !== 'string' || answer.trim().length < 1 || answer.length > 10000) {
        return res.status(400).json({ error: 'Une réponse comprise entre 1 et 10 000 caractères est requise.' })
      }
      if (!getCanvasQuestion(sectionId, questionId)) {
        return res.status(400).json({ error: 'Cette question ne fait pas partie du Canvas.' })
      }

      const [existing] = await db.select({ id: schema.canvasResponses.id })
        .from(schema.canvasResponses)
        .where(and(
          eq(schema.canvasResponses.familyId, familyId),
          eq(schema.canvasResponses.questionId, questionId),
          eq(schema.canvasResponses.respondentUserId, auth.userId),
        ))
        .limit(1)

      const [saved] = await db.insert(schema.canvasResponses).values({
        familyId,
        sectionId,
        questionId,
        answer,
        respondentUserId: auth.userId,
      }).onConflictDoUpdate({
        target: [schema.canvasResponses.familyId, schema.canvasResponses.questionId, schema.canvasResponses.respondentUserId],
        set: { sectionId, answer, updatedAt: sql`now()` },
      }).returning()

      await recordFamilyActivity(familyId, auth.userId, existing ? 'updated' : 'created', 'canvas_response', saved.id)
      const [actor] = await db.select({ name: schema.users.name }).from(schema.users)
        .where(eq(schema.users.id, auth.userId)).limit(1)
      return res.status(existing ? 200 : 201).json({
        id: saved.id,
        sectionId: saved.sectionId,
        questionId: saved.questionId,
        answer: saved.answer,
        respondentUserId: saved.respondentUserId,
        respondentName: actor?.name ?? 'Compte supprimé',
        createdAt: saved.createdAt,
        updatedAt: saved.updatedAt,
      })
    }

    if (req.method === 'DELETE') {
      const { questionId } = req.body || {}
      if (typeof questionId !== 'string' || questionId.length < 1 || questionId.length > 100) {
        return res.status(400).json({ error: 'Question invalide.' })
      }
      const [deleted] = await db.delete(schema.canvasResponses).where(and(
        eq(schema.canvasResponses.familyId, familyId),
        eq(schema.canvasResponses.questionId, questionId),
        eq(schema.canvasResponses.respondentUserId, auth.userId),
      )).returning({ id: schema.canvasResponses.id })
      if (deleted) await recordFamilyActivity(familyId, auth.userId, 'deleted', 'canvas_response', deleted.id)
      return res.status(200).json({ success: true })
    }

    return res.status(405).json({ error: 'Method not allowed' })
  } catch (error) {
    console.error('Canvas response error:', error)
    return res.status(500).json({ error: 'La réponse individuelle n’a pas pu être enregistrée.' })
  }
}
