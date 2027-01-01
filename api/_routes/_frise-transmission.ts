/**
 * Frise de transmission API — family-scoped ordinary manual gifts.
 *
 * GET    /api/frise-transmission       — list ordinary gifts for the family
 * POST   /api/frise-transmission       — add a gift (editor+)
 * PATCH  /api/frise-transmission?id=   — update a gift (editor+)
 * DELETE /api/frise-transmission?id=   — delete a gift (editor+)
 *
 * Only ordinary gifts are stored here: they are the ones recalled for 15 years
 * against the €100,000 per-child allowance. 790 G / 790 A bis gifts have
 * separate caps and are deliberately excluded from this timeline.
 */

import type { VercelRequest, VercelResponse } from '@vercel/node'
import { and, asc, eq } from 'drizzle-orm'
import { db, schema } from '../_lib/db.js'
import { getAuthUser } from '../_lib/auth.js'
import { handleCors } from '../_lib/cors.js'
import { canEditFamily, getUserFamilyId } from '../_lib/family.js'
import { recordFamilyActivity } from '../_lib/activity.js'

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const MAX_EUROS = 100_000_000

interface GiftFields {
  beneficiaryName: string
  giftDate: string
  montant: number
  droitsPayes: number
}

function isValidIsoDate(value: unknown): value is string {
  if (typeof value !== 'string' || !ISO_DATE_PATTERN.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day
}

/** One-day tolerance so a French calendar day is accepted near UTC midnight. */
function getLatestAllowedDate(): string {
  return new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

function validateGiftBody(
  body: Record<string, unknown>,
  partial: boolean,
): { fields?: Partial<GiftFields>; error?: string } {
  const fields: Partial<GiftFields> = {}
  const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key)

  if (!partial || has('beneficiaryName')) {
    const raw = body.beneficiaryName
    if (typeof raw !== 'string' || raw.trim().length === 0) {
      return { error: 'Le bénéficiaire est requis.' }
    }
    if (raw.trim().length > 150) {
      return { error: 'Le nom du bénéficiaire est trop long (150 caractères maximum).' }
    }
    fields.beneficiaryName = raw.trim()
  }

  if (!partial || has('giftDate')) {
    const raw = body.giftDate
    if (!isValidIsoDate(raw)) return { error: 'Date du don invalide.' }
    if (raw > getLatestAllowedDate()) {
      return { error: 'La date du don ne peut pas être dans le futur.' }
    }
    fields.giftDate = raw
  }

  if (!partial || has('montant')) {
    const raw = body.montant
    if (typeof raw !== 'number' || !Number.isInteger(raw) || raw <= 0 || raw > MAX_EUROS) {
      return { error: 'Montant du don invalide (nombre entier positif en euros).' }
    }
    fields.montant = raw
  }

  if (!partial || has('droitsPayes')) {
    if (partial) {
      const raw = body.droitsPayes
      if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 0 || raw > MAX_EUROS) {
        return { error: 'Droits payés invalides (nombre entier positif ou nul en euros).' }
      }
      fields.droitsPayes = raw
    } else {
      const raw = body.droitsPayes === undefined || body.droitsPayes === null ? 0 : body.droitsPayes
      if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 0 || raw > MAX_EUROS) {
        return { error: 'Droits payés invalides (nombre entier positif ou nul en euros).' }
      }
      fields.droitsPayes = raw
    }
  }

  if (partial && Object.keys(fields).length === 0) {
    return { error: 'Aucune modification fournie.' }
  }

  return { fields }
}

function getGiftId(raw: unknown): string | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) return

  const auth = getAuthUser(req)
  if (!auth) return res.status(401).json({ error: 'Non authentifié.' })

  const familyId = await getUserFamilyId(auth.userId)
  if (!familyId) return res.status(400).json({ error: 'Aucune famille trouvée.' })

  if (req.method === 'GET') {
    try {
      const gifts = await db
        .select()
        .from(schema.transmissionGifts)
        .where(eq(schema.transmissionGifts.familyId, familyId))
        .orderBy(asc(schema.transmissionGifts.giftDate), asc(schema.transmissionGifts.createdAt))

      return res.status(200).json({ gifts })
    } catch (err) {
      console.error(err)
      return res.status(500).json({ error: 'Erreur serveur.' })
    }
  }

  if (
    req.method !== 'POST'
    && req.method !== 'PATCH'
    && req.method !== 'DELETE'
  ) {
    return res.status(405).json({ error: 'Méthode non autorisée.' })
  }

  if (!(await canEditFamily(auth.userId, familyId))) {
    return res.status(403).json({ error: 'Accès en lecture seule.' })
  }

  if (req.method === 'POST') {
    try {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>
      const validation = validateGiftBody(body, false)
      if (!validation.fields || validation.error) {
        return res.status(400).json({ error: validation.error || 'Données invalides.' })
      }
      const fields = validation.fields as GiftFields

      const [gift] = await db
        .insert(schema.transmissionGifts)
        .values({
          familyId,
          beneficiaryName: fields.beneficiaryName,
          giftDate: fields.giftDate,
          montant: fields.montant,
          droitsPayes: fields.droitsPayes,
          createdBy: auth.userId,
        })
        .returning()

      await recordFamilyActivity(familyId, auth.userId, 'created', 'transmission_gift', gift.id)

      return res.status(201).json({ gift })
    } catch (err) {
      console.error(err)
      return res.status(500).json({ error: 'Erreur serveur.' })
    }
  }

  const giftId = getGiftId(req.query.id)
  if (!giftId) return res.status(400).json({ error: 'ID de don requis.' })

  try {
    const existing = await db
      .select()
      .from(schema.transmissionGifts)
      .where(eq(schema.transmissionGifts.id, giftId))
      .limit(1)

    if (existing.length === 0) return res.status(404).json({ error: 'Don introuvable.' })
    if (existing[0].familyId !== familyId) return res.status(403).json({ error: 'Accès interdit.' })

    if (req.method === 'PATCH') {
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, unknown>
      const validation = validateGiftBody(body, true)
      if (!validation.fields || validation.error) {
        return res.status(400).json({ error: validation.error || 'Données invalides.' })
      }

      const [gift] = await db
        .update(schema.transmissionGifts)
        .set({ ...validation.fields, updatedAt: new Date() })
        .where(and(
          eq(schema.transmissionGifts.id, giftId),
          eq(schema.transmissionGifts.familyId, familyId),
        ))
        .returning()

      await recordFamilyActivity(familyId, auth.userId, 'updated', 'transmission_gift', giftId)

      return res.status(200).json({ gift })
    }

    await db.delete(schema.transmissionGifts).where(and(
      eq(schema.transmissionGifts.id, giftId),
      eq(schema.transmissionGifts.familyId, familyId),
    ))
    await recordFamilyActivity(familyId, auth.userId, 'deleted', 'transmission_gift', giftId)

    return res.status(200).json({ success: true })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ error: 'Erreur serveur.' })
  }
}
