/**
 * Échéancier fiscal API — succession declaration deadline tracking.
 *
 * GET    /api/echeancier        — list declarations + reminders for the family
 * POST   /api/echeancier        — create or update the family's declaration
 * PATCH  /api/echeancier/:id    — update status / date de décès
 * DELETE /api/echeancier/:id    — delete the declaration
 *
 * Requires authentication. Editor+ access for mutations.
 */

import type { VercelRequest, VercelResponse } from '@vercel/node'
import { eq, asc } from 'drizzle-orm'
import { db, schema } from '../_lib/db.js'
import { getAuthUser } from '../_lib/auth.js'
import { handleCors } from '../_lib/cors.js'
import { canEditFamily, getUserFamilyId } from '../_lib/family.js'
import { recordFamilyActivity } from '../_lib/activity.js'

interface DeclarationBody {
  dateDece?: string // ISO date
  status?: 'en_cours' | 'declaree' | 'en_retard'
}

interface ReminderBody {
  title: string
  description?: string
  dueAt?: string // ISO date
  sortOrder?: number
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) return

  const auth = getAuthUser(req)
  if (!auth) return res.status(401).json({ error: 'Non authentifié.' })

  const familyId = await getUserFamilyId(auth.userId)
  if (!familyId) return res.status(400).json({ error: 'Aucune famille trouvée.' })

  const declarationId = (req.query.id as string | undefined)

  // ── Declaration CRUD ──────────────────────────────────────────

  if (req.method === 'GET') {
    const declaration = await db.select()
      .from(schema.echeancierDeclarations)
      .where(eq(schema.echeancierDeclarations.familyId, familyId))
      .limit(1)

    if (declaration.length === 0) {
      return res.status(200).json({ declaration: null, reminders: [] })
    }

    const decl = declaration[0]
    const reminders = await db.select()
      .from(schema.echeancierReminders)
      .where(eq(schema.echeancierReminders.declarationId, decl.id))
      .orderBy(asc(schema.echeancierReminders.sortOrder))

    return res.status(200).json({ declaration: decl, reminders })
  }

  if (req.method !== 'GET' && !(await canEditFamily(auth.userId, familyId))) {
    return res.status(403).json({ error: 'Accès en lecture seule.' })
  }

  // POST — create or upsert the family's declaration
  if (req.method === 'POST') {
    try {
      const body = (req.body || {}) as DeclarationBody

      let dateDece: Date | null = null
      if (body.dateDece) {
        dateDece = new Date(body.dateDece)
        if (isNaN(dateDece.getTime())) {
          return res.status(400).json({ error: 'Date de décès invalide.' })
        }
      }

      const existing = await db.select({ id: schema.echeancierDeclarations.id })
        .from(schema.echeancierDeclarations)
        .where(eq(schema.echeancierDeclarations.familyId, familyId))
        .limit(1)

      let declaration
      if (existing.length > 0) {
        const updateData: Record<string, unknown> = { updatedAt: new Date() }
        if (dateDece) {
          const dateDeclarationLimite = new Date(dateDece)
          dateDeclarationLimite.setMonth(dateDeclarationLimite.getMonth() + 6);
          updateData.dateDece = dateDece
          updateData.dateDeclarationLimite = dateDeclarationLimite
        }
        if (body.status) updateData.status = body.status;
        if (body.status === 'declaree') updateData.declareeAt = new Date();
        if (body.status === 'declaree') updateData.declareeBy = auth.userId;

        [declaration] = await db.update(schema.echeancierDeclarations).set(updateData).where(eq(schema.echeancierDeclarations.familyId, familyId)).returning()
      } else {
        if (!dateDece) {
          return res.status(400).json({ error: 'La date de décès est requise.' })
        }
        const dateDeclarationLimite = new Date(dateDece)
        dateDeclarationLimite.setMonth(dateDeclarationLimite.getMonth() + 6);

        [declaration] = await db.insert(schema.echeancierDeclarations).values({ familyId, dateDece, dateDeclarationLimite, status: 'en_cours', createdBy: auth.userId }).returning()

        // Seed default reminders for a new declaration
        await db.insert(schema.echeancierReminders).values([
          {
            declarationId: declaration.id,
            title: 'Déclarer le décès à la mairie',
            description: 'Dans les 24 heures, auprès de la mairie du lieu de décès.',
            dueAt: new Date(dateDece.getTime() + 24 * 60 * 60 * 1000),
            sortOrder: 1,
          },
          {
            declarationId: declaration.id,
            title: 'Contacter le notaire',
            description: 'Ouvrir le dossier de succession et constituer l’acte de notoriété.',
            dueAt: new Date(dateDece.getTime() + 7 * 24 * 60 * 60 * 1000),
            sortOrder: 2,
          },
          {
            declarationId: declaration.id,
            title: 'Déclaration de succession',
            description: `Déposer la déclaration avant le ${new Date(dateDeclarationLimite).toLocaleDateString('fr-FR')} (délai de 6 mois).`,
            dueAt: dateDeclarationLimite,
            sortOrder: 3,
          },
        ])
      }

      await recordFamilyActivity(familyId, auth.userId, body.dateDece ? 'updated' : 'created', 'echeancier_declaration', declaration.id)

      const reminders = await db.select()
        .from(schema.echeancierReminders)
        .where(eq(schema.echeancierReminders.declarationId, declaration.id))
        .orderBy(asc(schema.echeancierReminders.sortOrder))

      return res.status(200).json({ declaration, reminders })
    } catch (err) {
      console.error(err)
      return res.status(500).json({ error: 'Erreur serveur.' })
    }
  }

  // PATCH — partial update (status, date de décès, reminders)
  if (req.method === 'PATCH') {
    if (!declarationId) return res.status(400).json({ error: 'ID de déclaration requis.' })

    try {
      const body = (req.body || {}) as { status?: string; dateDece?: string; reminders?: ReminderBody[] }

      const existing = await db.select()
        .from(schema.echeancierDeclarations)
        .where(eq(schema.echeancierDeclarations.id, declarationId))
        .limit(1)
      if (existing.length === 0) return res.status(404).json({ error: 'Déclaration introuvable.' })
      if (existing[0].familyId !== familyId) return res.status(403).json({ error: 'Accès interdit.' })

      const updateData: Record<string, unknown> = { updatedAt: new Date() }
      if (body.status) updateData.status = body.status
      if (body.status === 'declaree') {
        updateData.declareeAt = new Date()
        updateData.declareeBy = auth.userId
      }

      let dateDece: Date | undefined
      if (body.dateDece) {
        dateDece = new Date(body.dateDece)
        if (isNaN(dateDece.getTime())) return res.status(400).json({ error: 'Date de décès invalide.' })
        updateData.dateDece = dateDece
        const dateDeclarationLimite = new Date(dateDece)
        dateDeclarationLimite.setMonth(dateDeclarationLimite.getMonth() + 6);
        updateData.dateDeclarationLimite = dateDeclarationLimite
      }

      const [declaration] = await db.update(schema.echeancierDeclarations)
        .set(updateData)
        .where(eq(schema.echeancierDeclarations.id, declarationId))
        .returning()

      // Replace reminders if provided
      if (body.reminders) {
        await db.delete(schema.echeancierReminders).where(eq(schema.echeancierReminders.declarationId, declarationId))
        if (body.reminders.length > 0) {
          await db.insert(schema.echeancierReminders).values(
            body.reminders.map((r, i) => ({
              declarationId,
              title: r.title,
              description: r.description,
              dueAt: r.dueAt ? new Date(r.dueAt) : null,
              sortOrder: r.sortOrder ?? i + 1,
            }))
          )
        }
      }

      await recordFamilyActivity(familyId, auth.userId, 'updated', 'echeancier_declaration', declarationId)

      const reminders = await db.select()
        .from(schema.echeancierReminders)
        .where(eq(schema.echeancierReminders.declarationId, declarationId))
        .orderBy(asc(schema.echeancierReminders.sortOrder))

      return res.status(200).json({ declaration, reminders })
    } catch (err) {
      console.error(err)
      return res.status(500).json({ error: 'Erreur serveur.' })
    }
  }

  // DELETE — remove the declaration
  if (req.method === 'DELETE') {
    if (!declarationId) return res.status(400).json({ error: 'ID de déclaration requis.' })

    try {
      const existing = await db.select()
        .from(schema.echeancierDeclarations)
        .where(eq(schema.echeancierDeclarations.id, declarationId))
        .limit(1)
      if (existing.length === 0) return res.status(404).json({ error: 'Déclaration introuvable.' })
      if (existing[0].familyId !== familyId) return res.status(403).json({ error: 'Accès interdit.' })

      await db.delete(schema.echeancierDeclarations).where(eq(schema.echeancierDeclarations.id, declarationId))

      await recordFamilyActivity(familyId, auth.userId, 'deleted', 'echeancier_declaration', declarationId)

      return res.status(200).json({ ok: true })
    } catch (err) {
      console.error(err)
      return res.status(500).json({ error: 'Erreur serveur.' })
    }
  }

  return res.status(405).json({ error: 'Méthode non autorisée.' })
}
