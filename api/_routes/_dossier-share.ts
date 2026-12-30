/**
 * Dossier Share Link API — Notary-facing read-only dossier access.
 *
 * POST   /api/dossier-share          — Create a share link (auth required)
 * GET    /api/dossier-share?token=   — Public: fetch dossier data by token (no auth)
 * DELETE /api/dossier-share?id=      — Revoke a share link (auth required)
 *
 * The public GET returns the same aggregated dossier data as the export
 * endpoint, but gated by an unguessable token instead of authentication.
 */

import type { VercelRequest, VercelResponse } from '@vercel/node'
import { eq, desc } from 'drizzle-orm'
import { db, schema } from '../_lib/db.js'
import { getAuthUser } from '../_lib/auth.js'
import { handleCors } from '../_lib/cors.js'
import { canEditFamily, getUserFamilyId } from '../_lib/family.js'
import { crypto } from 'node:crypto'

/** Generate an unguessable share token. */
function generateToken(): string {
  return crypto.randomBytes(24).toString('hex')
}

/** Aggregate all dossier data for a family (same shape as export-dossier). */
async function getDossierData(familyId: string) {
  const [family] = await db
    .select()
    .from(schema.families)
    .where(eq(schema.families.id, familyId))
    .limit(1)

  if (!family) throw new Error('Famille introuvable')

  const members = await db
    .select()
    .from(schema.familyMembers)
    .where(eq(schema.familyMembers.familyId, familyId))
    .orderBy(schema.familyMembers.name)

  const assets = await db
    .select()
    .from(schema.assets)
    .where(eq(schema.assets.familyId, familyId))
    .orderBy(desc(schema.assets.createdAt))

  const documents = await db
    .select()
    .from(schema.documents)
    .where(eq(schema.documents.familyId, familyId))
    .orderBy(desc(schema.documents.createdAt))

  const checklistItems = await db
    .select()
    .from(schema.checklistItems)
    .where(eq(schema.checklistItems.familyId, familyId))
    .orderBy(schema.checklistItems.sortOrder, schema.checklistItems.createdAt)

  const scenarios = await db
    .select()
    .from(schema.successionScenarios)
    .where(eq(schema.successionScenarios.familyId, familyId))
    .orderBy(desc(schema.successionScenarios.createdAt))

  const echeancier = await db
    .select()
    .from(schema.echeancierDeclarations)
    .where(eq(schema.echeancierDeclarations.familyId, familyId))
    .limit(1)

  const reminders = echeancier.length > 0
    ? await db
        .select()
        .from(schema.echeancierReminders)
        .where(eq(schema.echeancierReminders.declarationId, echeancier[0].id))
        .orderBy(schema.echeancierReminders.sortOrder)
    : []

  return {
    family,
    members,
    assets,
    documents,
    checklistItems,
    successionScenarios: scenarios,
    echeancier: echeancier[0] || null,
    echeancierReminders: reminders,
    generatedAt: new Date().toISOString(),
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) return

  // ── Public: GET by token (no auth) ──────────────────────────

  if (req.method === 'GET' && req.query.token) {
    const token = String(req.query.token)

    const link = await db
      .select()
      .from(schema.dossierShareLinks)
      .where(eq(schema.dossierShareLinks.token, token))
      .limit(1)

    if (link.length === 0) {
      return res.status(404).json({ error: 'Lien de partage introuvable.' })
    }

    const share = link[0]

    // Check expiration
    if (share.expiresAt && new Date(share.expiresAt) < new Date()) {
      return res.status(410).json({ error: 'Ce lien de partage a expiré.' })
    }

    // Record access
    await db
      .update(schema.dossierShareLinks)
      .set({
        accessCount: (share.accessCount || 0) + 1,
        lastAccessedAt: new Date(),
      })
      .where(eq(schema.dossierShareLinks.id, share.id))

    try {
      const data = await getDossierData(share.familyId)
      return res.status(200).json({
        share: {
          id: share.id,
          title: share.title,
          createdAt: share.createdAt,
          expiresAt: share.expiresAt,
        },
        data,
      })
    } catch (err) {
      console.error(err)
      return res.status(500).json({ error: 'Erreur serveur.' })
    }
  }

  // ── Authenticated: CRUD ─────────────────────────────────────

  const auth = getAuthUser(req)
  if (!auth) return res.status(401).json({ error: 'Non authentifié.' })

  const familyId = await getUserFamilyId(auth.userId)
  if (!familyId) return res.status(400).json({ error: 'Aucune famille trouvée.' })

  // POST — create a share link
  if (req.method === 'POST') {
    if (!(await canEditFamily(auth.userId, familyId))) {
      return res.status(403).json({ error: 'Accès en lecture seule.' })
    }

    try {
      const body = (req.body || {}) as { title?: string; expiresAt?: string }
      const token = generateToken()

      const [link] = await db
        .insert(schema.dossierShareLinks)
        .values({
          familyId,
          token,
          title: body.title || null,
          expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
          createdBy: auth.userId,
        })
        .returning()

      return res.status(200).json({
        id: link.id,
        token: link.token,
        title: link.title,
        url: `${process.env.NEXT_PUBLIC_APP_URL || ''}/dossier-partage/${link.token}`,
        expiresAt: link.expiresAt,
      })
    } catch (err) {
      console.error(err)
      return res.status(500).json({ error: 'Erreur serveur.' })
    }
  }

  // DELETE — revoke a share link
  if (req.method === 'DELETE') {
    const id = req.query.id as string | undefined
    if (!id) return res.status(400).json({ error: 'ID de lien requis.' })

    const existing = await db
      .select()
      .from(schema.dossierShareLinks)
      .where(eq(schema.dossierShareLinks.id, id))
      .limit(1)

    if (existing.length === 0) return res.status(404).json({ error: 'Lien introuvable.' })
    if (existing[0].familyId !== familyId) return res.status(403).json({ error: 'Accès interdit.' })

    await db.delete(schema.dossierShareLinks).where(eq(schema.dossierShareLinks.id, id))

    return res.status(200).json({ ok: true })
  }

  return res.status(405).json({ error: 'Méthode non autorisée.' })
}
