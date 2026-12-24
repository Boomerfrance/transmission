import { and, desc, eq, inArray } from 'drizzle-orm'
import { db, schema } from './db.js'

export type CanvasAgreementStatus = 'not_reviewed' | 'needs_discussion' | 'agreed'
type CanvasAnswerRow = typeof schema.canvasAnswers.$inferSelect
interface CanvasAnswerWithActor extends CanvasAnswerRow {
  answerActorName?: string | null
}

export interface CanvasAnswerWithAgreement extends CanvasAnswerRow {
  answerActorName: string | null
  agreementStatus: CanvasAgreementStatus
  agreementActorName: string | null
  agreementAt: Date | null
}

/** Attach the latest family discussion marker to each saved Canvas answer. */
export async function addCanvasAgreementStatus(
  familyId: string,
  answers: CanvasAnswerWithActor[],
): Promise<CanvasAnswerWithAgreement[]> {
  if (answers.length === 0) return []

  // Agreement markers live in the family's append-only activity stream.
  // The newest Canvas event wins; an answer edit naturally reopens the marker.
  const events = await db.select({
    entityId: schema.familyActivity.entityId,
    action: schema.familyActivity.action,
    createdAt: schema.familyActivity.createdAt,
    actorName: schema.users.name,
  })
    .from(schema.familyActivity)
    .leftJoin(schema.users, eq(schema.familyActivity.actorId, schema.users.id))
    .where(and(
      eq(schema.familyActivity.familyId, familyId),
      eq(schema.familyActivity.entityType, 'canvas_answer'),
      inArray(schema.familyActivity.entityId, answers.map((answer) => answer.id)),
    ))
    .orderBy(desc(schema.familyActivity.createdAt), desc(schema.familyActivity.id))

  const latestEventByAnswer = new Map<string, (typeof events)[number]>()
  for (const event of events) {
    if (event.entityId && !latestEventByAnswer.has(event.entityId)) {
      latestEventByAnswer.set(event.entityId, event)
    }
  }

  return answers.map((answer) => {
    const event = latestEventByAnswer.get(answer.id)
    const eventIsCurrent = Boolean(event && event.createdAt > answer.updatedAt)
    const agreementStatus: CanvasAgreementStatus = event?.action === 'agreement_confirmed' && eventIsCurrent
      ? 'agreed'
      : event?.action === 'agreement_needs_discussion' && eventIsCurrent
        ? 'needs_discussion'
        : 'not_reviewed'
    const isAgreementEvent = eventIsCurrent && (event?.action === 'agreement_confirmed' || event?.action === 'agreement_needs_discussion')

    return {
      ...answer,
      answerActorName: answer.answerActorName ?? null,
      agreementStatus,
      agreementActorName: isAgreementEvent ? event?.actorName ?? 'Compte supprimé' : null,
      agreementAt: isAgreementEvent ? event?.createdAt ?? null : null,
    }
  })
}
