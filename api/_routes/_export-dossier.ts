/**
 * Export Dossier API — Aggregates all data for PDF generation
 * Returns: patrimony, canvas, checklist, documents, family info
 */

import type { VercelRequest, VercelResponse } from '@vercel/node'
import { and, desc, eq } from 'drizzle-orm'
import { db, schema } from '../_lib/db.js'
import { getAuthUser } from '../_lib/auth.js'
import { handleCors } from '../_lib/cors.js'
import { canEditFamily, getUserFamilyId } from '../_lib/family.js'
import { addCanvasAgreementStatus } from '../_lib/canvas-agreement.js'
import { ensureSuccessionScenarioTable } from '../_lib/succession-scenarios.js'

function isScenarioSnapshot(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false
  const snapshot = value as Record<string, unknown>
  const result = snapshot.result as Record<string, unknown> | undefined
  const assumptions = snapshot.assumptions as Record<string, unknown> | undefined
  const heirTypes = new Set(['conjoint', 'enfant', 'petit_enfant', 'arriere_petit_enfant', 'frere_soeur', 'neveu_niece', 'autre'])
  const isMember = (member: unknown) => Boolean(member && typeof member === 'object'
    && typeof (member as Record<string, unknown>).id === 'string'
    && typeof (member as Record<string, unknown>).name === 'string'
    && typeof (member as Record<string, unknown>).relationship === 'string')
  const isGiftHistory = (history: unknown) => Array.isArray(history) && history.every(gift => {
    if (!gift || typeof gift !== 'object') return false
    const donation = gift as Record<string, unknown>
    return ['ordinaire', '790G', '790Abis'].includes(String(donation.regime))
      && typeof donation.date === 'string'
      && typeof donation.montant === 'number'
      && Number.isFinite(donation.montant)
      && donation.montant > 0
      && (donation.droitsPayes === null || (typeof donation.droitsPayes === 'number' && Number.isFinite(donation.droitsPayes) && donation.droitsPayes >= 0))
  })
  const isMapOf = (map: unknown, validate: (item: unknown) => boolean) => Boolean(map && typeof map === 'object'
    && !Array.isArray(map) && Object.values(map as Record<string, unknown>).every(validate))
  const validDate = typeof snapshot.dateReference === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(snapshot.dateReference)
    && !Number.isNaN(new Date(`${snapshot.dateReference}T00:00:00.000Z`).getTime())
    && new Date(`${snapshot.dateReference}T00:00:00.000Z`).toISOString().slice(0, 10) === snapshot.dateReference
  const validHeirs = Boolean(result && Array.isArray(result.heirs) && result.heirs.length > 0 && result.heirs.length <= 100
    && result.heirs.every(heir => {
      if (!heir || typeof heir !== 'object') return false
      const row = heir as Record<string, unknown>
      return typeof row.type === 'string' && heirTypes.has(row.type)
        && typeof row.label === 'string'
        && typeof row.partBrute === 'number' && Number.isFinite(row.partBrute) && row.partBrute >= 0
        && typeof row.droitsTotal === 'number' && Number.isFinite(row.droitsTotal) && row.droitsTotal >= 0
    }))
  return snapshot.version === 1
    && typeof snapshot.referencePersonName === 'string'
    && snapshot.referencePersonName.trim().length > 0
    && snapshot.referencePersonName.length <= 255
    && snapshot.referencePersonNeedsReview === false
    && (snapshot.taxRulesVerifiedAt === undefined || (typeof snapshot.taxRulesVerifiedAt === 'string' && snapshot.taxRulesVerifiedAt.length <= 100))
    && assumptions !== undefined
    && assumptions.conjointOption === 'pleine_propriete'
    && assumptions.conjointAge === 65
    && assumptions.allChildrenCommon === false
    && validDate
    && typeof snapshot.patrimoineNet === 'number'
    && Number.isFinite(snapshot.patrimoineNet)
    && snapshot.patrimoineNet > 0
    && Array.isArray(snapshot.members)
    && snapshot.members.length <= 100
    && snapshot.members.every(isMember)
    && Array.isArray(snapshot.beneficiaries)
    && snapshot.beneficiaries.length <= 100
    && snapshot.beneficiaries.every(isMember)
    && Array.isArray(snapshot.includedOtherHeirIds)
    && snapshot.includedOtherHeirIds.every(id => typeof id === 'string')
    && isMapOf(snapshot.childHistoriesByMember, isGiftHistory)
    && isMapOf(snapshot.otherHeirHistoriesByMember, isGiftHistory)
    && isMapOf(snapshot.childDisabilityByMember, value => typeof value === 'boolean')
    && isMapOf(snapshot.otherHeirDisabilityByMember, value => typeof value === 'boolean')
    && isMapOf(snapshot.otherHeirExemptionByMember, value => value === 'oui' || value === 'non' || value === 'incertain')
    && result !== undefined
    && typeof result.totalDroits === 'number'
    && Number.isFinite(result.totalDroits)
    && result.totalDroits >= 0
    && validHeirs
}

async function handleScenarioRequest(req: VercelRequest, res: VercelResponse, familyId: string, userId: string) {
  await ensureSuccessionScenarioTable()

  if (req.method === 'GET') {
    const saved = await db.select({
      id: schema.successionScenarios.id,
      name: schema.successionScenarios.name,
      snapshot: schema.successionScenarios.snapshot,
      createdAt: schema.successionScenarios.createdAt,
      createdByName: schema.users.name,
    })
      .from(schema.successionScenarios)
      .leftJoin(schema.users, eq(schema.successionScenarios.createdBy, schema.users.id))
      .where(eq(schema.successionScenarios.familyId, familyId))
      .orderBy(desc(schema.successionScenarios.createdAt))
      .limit(20)
    return res.status(200).json(saved)
  }

  if (!(await canEditFamily(userId, familyId))) {
    return res.status(403).json({ error: 'Accès en lecture seule.' })
  }

  if (req.method === 'POST') {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
    const snapshot = req.body?.snapshot
    if (!name || name.length > 100 || !isScenarioSnapshot(snapshot)) {
      return res.status(400).json({ error: 'Nom et résultat de scénario valide requis.' })
    }
    if (JSON.stringify(snapshot).length > 100_000) {
      return res.status(413).json({ error: 'Cet instantané est trop volumineux.' })
    }

    const existing = await db.select({ id: schema.successionScenarios.id })
      .from(schema.successionScenarios)
      .where(eq(schema.successionScenarios.familyId, familyId))
      .limit(20)
    if (existing.length >= 20) {
      return res.status(409).json({ error: 'La famille a atteint la limite de 20 scénarios enregistrés.' })
    }

    const [created] = await db.insert(schema.successionScenarios)
      .values({ familyId, createdBy: userId, name, snapshot })
      .returning({
        id: schema.successionScenarios.id,
        name: schema.successionScenarios.name,
        snapshot: schema.successionScenarios.snapshot,
        createdAt: schema.successionScenarios.createdAt,
      })
    const [creator] = await db.select({ name: schema.users.name })
      .from(schema.users)
      .where(eq(schema.users.id, userId))
      .limit(1)
    return res.status(201).json({ ...created, createdByName: creator?.name ?? null })
  }

  if (req.method === 'DELETE') {
    const id = typeof req.body?.id === 'string' ? req.body.id : ''
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
      return res.status(400).json({ error: 'Identifiant de scénario invalide.' })
    }
    const deleted = await db.delete(schema.successionScenarios)
      .where(and(
        eq(schema.successionScenarios.id, id),
        eq(schema.successionScenarios.familyId, familyId),
      ))
      .returning({ id: schema.successionScenarios.id })
    if (!deleted[0]) return res.status(404).json({ error: 'Scénario introuvable.' })
    return res.status(200).json({ success: true })
  }

  return res.status(405).json({ error: 'Method not allowed' })
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) return

  const auth = getAuthUser(req)
  if (!auth) return res.status(401).json({ error: 'Non authentifié.' })

  const familyId = await getUserFamilyId(auth.userId)
  if (!familyId) return res.status(400).json({ error: 'Aucune famille trouvée.' })

  if (req.query.scenarios === '1') {
    try {
      return await handleScenarioRequest(req, res, familyId, auth.userId)
    } catch (err) {
      console.error('Succession scenarios error:', err)
      return res.status(500).json({ error: 'Impossible de charger ou enregistrer les scénarios.' })
    }
  }

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  try {
    // Get user info
    const [user] = await db
      .select({ id: schema.users.id, name: schema.users.name, email: schema.users.email })
      .from(schema.users)
      .where(eq(schema.users.id, auth.userId))
      .limit(1)

    // Get family
    const [family] = await db
      .select()
      .from(schema.families)
      .where(eq(schema.families.id, familyId))
      .limit(1)

    if (!family) {
      return res.status(400).json({ error: 'Aucune famille trouvée.' })
    }
    if (!family.referencePersonName.trim()) {
      return res.status(409).json({ error: 'La personne de référence de l’arbre familial doit être configurée avant l’export.' })
    }

    // Fetch all data in parallel
    const [assetsList, canvasList, canvasResponsesList, checklistList, documentsList, membersList] = await Promise.all([
      db.select().from(schema.assets).where(eq(schema.assets.familyId, family.id)).orderBy(schema.assets.category),
      db.select({
        id: schema.canvasAnswers.id,
        familyId: schema.canvasAnswers.familyId,
        sectionId: schema.canvasAnswers.sectionId,
        questionId: schema.canvasAnswers.questionId,
        answer: schema.canvasAnswers.answer,
        answeredBy: schema.canvasAnswers.answeredBy,
        answerActorName: schema.users.name,
        createdAt: schema.canvasAnswers.createdAt,
        updatedAt: schema.canvasAnswers.updatedAt,
      })
        .from(schema.canvasAnswers)
        .leftJoin(schema.users, eq(schema.canvasAnswers.answeredBy, schema.users.id))
        .where(eq(schema.canvasAnswers.familyId, family.id)),
      db.select({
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
        .where(eq(schema.canvasResponses.familyId, family.id)),
      db.select().from(schema.checklistItems).where(eq(schema.checklistItems.familyId, family.id)).orderBy(schema.checklistItems.sortOrder),
      db.select().from(schema.documents).where(eq(schema.documents.familyId, family.id)).orderBy(schema.documents.category),
      db.select().from(schema.familyMembers).where(eq(schema.familyMembers.familyId, family.id)),
    ])

    // Compute totals (actif − passif)
    const actifList = assetsList.filter(a => a.category !== 'dette')
    const debtList = assetsList.filter(a => a.category === 'dette')
    const totalActif = actifList.reduce((sum, a) => sum + parseFloat(a.value as string), 0)
    const totalPassif = debtList.reduce((sum, a) => sum + parseFloat(a.value as string), 0)
    const totalPatrimoine = totalActif - totalPassif
    const checklistDone = checklistList.filter((c) => c.isCompleted).length
    const checklistTotal = checklistList.length
    const docsObtenu = documentsList.filter((d) => d.status === 'obtenu').length
    const docsTotal = documentsList.length
    const canvasWithAgreements = await addCanvasAgreementStatus(family.id, canvasList)

    return res.status(200).json({
      user: { name: user.name, email: user.email },
      family: {
        id: family.id,
        name: family.name,
        referencePersonName: family.referencePersonName,
        referencePersonNeedsReview: family.referencePersonNeedsReview,
      },
      patrimoine: {
        assets: assetsList,
        total: totalPatrimoine,
        totalActif,
        totalPassif,
      },
      familyMembers: membersList,
      canvas: canvasWithAgreements,
      canvasResponses: canvasResponsesList.map((response) => ({
        ...response,
        respondentName: response.respondentName ?? 'Compte supprimé',
      })),
      checklist: {
        items: checklistList,
        completed: checklistDone,
        total: checklistTotal,
        progress: checklistTotal > 0 ? Math.round((checklistDone / checklistTotal) * 100) : 0,
      },
      documents: {
        items: documentsList,
        obtained: docsObtenu,
        total: docsTotal,
      },
      generatedAt: new Date().toISOString(),
    })
  } catch (err) {
    console.error('Export dossier error:', err)
    return res.status(500).json({ error: 'Erreur serveur.' })
  }
}
