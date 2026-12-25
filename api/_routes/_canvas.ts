import type { VercelRequest, VercelResponse } from '@vercel/node'
import { eq, and, sql } from 'drizzle-orm'
import { db, schema } from '../_lib/db.js'
import { addCanvasAgreementStatus } from '../_lib/canvas-agreement.js'
import { getAuthUser } from '../_lib/auth.js'
import { handleCors } from '../_lib/cors.js'
import { canEditFamily, getUserFamilyId } from '../_lib/family.js'
import { recordFamilyActivity } from '../_lib/activity.js'
import { getCanvasQuestion, isValidCanvasAnswer } from '../../src/lib/canvas-questionnaire.js'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) return

  const auth = getAuthUser(req)
  if (!auth) return res.status(401).json({ error: 'Non authentifié.' })

  const familyId = await getUserFamilyId(auth.userId)
  if (!familyId) return res.status(404).json({ error: 'Famille introuvable.' })
  if (req.method !== 'GET' && !(await canEditFamily(auth.userId, familyId))) return res.status(403).json({ error: 'Accès en lecture seule.' })

  try {
    // GET — list all answers for this family
    if (req.method === 'GET') {
      const answers = await db.select({
        id: schema.canvasAnswers.id,
        familyId: schema.canvasAnswers.familyId,
        sectionId: schema.canvasAnswers.sectionId,
        questionId: schema.canvasAnswers.questionId,
        answer: schema.canvasAnswers.answer,
        answeredBy: schema.canvasAnswers.answeredBy,
        createdAt: schema.canvasAnswers.createdAt,
        updatedAt: schema.canvasAnswers.updatedAt,
        answerActorName: schema.users.name,
      }).from(schema.canvasAnswers)
        .leftJoin(schema.users, eq(schema.canvasAnswers.answeredBy, schema.users.id))
        .where(eq(schema.canvasAnswers.familyId, familyId))
      return res.status(200).json(await addCanvasAgreementStatus(familyId, answers))
    }

    // PATCH — record the family's current discussion marker for one answer.
    if (req.method === 'PATCH') {
      const { answerId, expectedUpdatedAt, status } = req.body || {}
      if (!answerId || typeof expectedUpdatedAt !== 'string' || !['not_reviewed', 'needs_discussion', 'agreed'].includes(status)) {
        return res.status(400).json({ error: 'Réponse et statut de discussion requis.' })
      }

      const expectedTimestamp = new Date(expectedUpdatedAt)
      if (!Number.isFinite(expectedTimestamp.getTime())) {
        return res.status(400).json({ error: 'Version de réponse invalide.' })
      }

      const [answer] = await db.select({ id: schema.canvasAnswers.id, updatedAt: schema.canvasAnswers.updatedAt }).from(schema.canvasAnswers)
        .where(and(eq(schema.canvasAnswers.id, answerId), eq(schema.canvasAnswers.familyId, familyId))).limit(1)
      if (!answer) return res.status(404).json({ error: 'Réponse introuvable.' })
      if (answer.updatedAt.getTime() !== expectedTimestamp.getTime()) {
        return res.status(409).json({ error: 'Cette réponse a changé depuis son affichage. Rechargez le Canvas avant de noter son statut.' })
      }

      const action = status === 'agreed'
        ? 'agreement_confirmed'
        : status === 'needs_discussion'
          ? 'agreement_needs_discussion'
          : 'agreement_reset'
      const [event] = await db.insert(schema.familyActivity).values({
        familyId,
        actorId: auth.userId,
        action,
        entityType: 'canvas_answer',
        entityId: answer.id,
      }).returning({ createdAt: schema.familyActivity.createdAt })
      const [actor] = await db.select({ name: schema.users.name }).from(schema.users)
        .where(eq(schema.users.id, auth.userId)).limit(1)

      return res.status(200).json({
        status,
        actorName: actor?.name ?? 'Compte supprimé',
        createdAt: event.createdAt,
      })
    }

    // POST — save/update an answer
    if (req.method === 'POST') {
      const { sectionId, questionId, answer } = req.body || {}
      if (typeof sectionId !== 'string' || typeof questionId !== 'string' || typeof answer !== 'string') {
        return res.status(400).json({ error: 'sectionId, questionId et answer sont requis.' })
      }
      const question = getCanvasQuestion(sectionId, questionId)
      if (!question) return res.status(400).json({ error: 'Cette question ne fait pas partie du Canvas.' })
      if (!isValidCanvasAnswer(question, answer)) {
        return res.status(400).json({ error: 'La réponse ne correspond pas aux choix proposés pour cette question.' })
      }

      // Upsert: check if answer exists
      const [existing] = await db.select().from(schema.canvasAnswers).where(
        and(
          eq(schema.canvasAnswers.familyId, familyId),
          eq(schema.canvasAnswers.sectionId, sectionId),
          eq(schema.canvasAnswers.questionId, questionId)
        )
      ).limit(1)

      if (existing) {
        if (existing.answer === answer) return res.status(200).json(existing)
        const [updated] = await db.update(schema.canvasAnswers).set({ answer, answeredBy: auth.userId, updatedAt: sql`now()` }).where(and(eq(schema.canvasAnswers.id, existing.id), eq(schema.canvasAnswers.familyId, familyId))).returning()
        await recordFamilyActivity(familyId, auth.userId, 'updated', 'canvas_answer', updated.id)
        const [actor] = await db.select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, auth.userId)).limit(1)
        return res.status(200).json({ ...updated, answerActorName: actor?.name ?? null })
      }

      const [created] = await db.insert(schema.canvasAnswers).values({
        familyId,
        sectionId,
        questionId,
        answer,
        answeredBy: auth.userId,
      }).returning()
      await recordFamilyActivity(familyId, auth.userId, 'created', 'canvas_answer', created.id)
      const [actor] = await db.select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, auth.userId)).limit(1)
      return res.status(201).json({ ...created, answerActorName: actor?.name ?? null })
    }

    return res.status(405).json({ error: 'Method not allowed' })
  } catch (err) {
    console.error('Canvas error:', err)
    return res.status(500).json({ error: 'Erreur serveur.' })
  }
}
