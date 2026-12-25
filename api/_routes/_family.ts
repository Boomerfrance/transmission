/**
 * Family API — Members CRUD + Invitations
 * 
 * Members:
 *   GET    /api/family              — List family members
 *   POST   /api/family              — Add member
 *   PUT    /api/family              — Update member
 *   DELETE /api/family              — Delete member
 * 
 * Invitations (via ?section=invitations):
 *   GET    /api/family?section=invitations            — List invitations
 *   POST   /api/family?section=invitations            — Create invitation
 *   POST   /api/family?section=invitations&action=accept  — Accept invitation
 *   PATCH  /api/family?section=invitations            — Cancel/decline invitation
 */

import type { VercelRequest, VercelResponse } from '@vercel/node'
import { eq, and, desc } from 'drizzle-orm'
import { db, schema } from '../_lib/db.js'
import { getAuthUser, verifyAuth0Token } from '../_lib/auth.js'
import { handleCors } from '../_lib/cors.js'
import { canEditFamily, getUserFamilyId } from '../_lib/family.js'
import { recordFamilyActivity } from '../_lib/activity.js'
import { sendInvitationEmail, APP_URL } from '../_lib/email.js'
import { isFamilyRelationship } from '../../src/lib/family-relationships.js'
import crypto from 'crypto'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) return

  const auth = getAuthUser(req)
  if (!auth) return res.status(401).json({ error: 'Non authentifié.' })

  const section = req.query.section as string

  if (section === 'access') {
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })
    const [ownedFamily] = await db.select({ id: schema.families.id }).from(schema.families)
      .where(eq(schema.families.ownerId, auth.userId)).limit(1)
    if (!ownedFamily) return res.status(403).json({ error: 'Réservé au propriétaire de l’espace.' })
    const members = await db.select({ userId: schema.familyAccess.userId, name: schema.users.name, email: schema.users.email, role: schema.familyAccess.role })
      .from(schema.familyAccess).innerJoin(schema.users, eq(schema.familyAccess.userId, schema.users.id))
      .where(eq(schema.familyAccess.familyId, ownedFamily.id))
    return res.status(200).json(members)
  }

  if (section === 'reference-person') {
    const familyId = await getUserFamilyId(auth.userId)
    if (!familyId) return res.status(404).json({ error: 'Famille introuvable.' })
    const [family] = await db.select({ id: schema.families.id, referencePersonName: schema.families.referencePersonName, needsReview: schema.families.referencePersonNeedsReview })
      .from(schema.families).where(eq(schema.families.id, familyId)).limit(1)
    if (!family) return res.status(404).json({ error: 'Famille introuvable.' })
    if (!family.referencePersonName.trim()) {
      return res.status(409).json({ error: 'La personne de référence de l’arbre familial doit être vérifiée.' })
    }
    if (req.method === 'GET') return res.status(200).json({ name: family.referencePersonName, needsReview: family.needsReview })
    if (req.method !== 'PATCH') return res.status(405).json({ error: 'Method not allowed' })
    if (!(await canEditFamily(auth.userId, familyId))) return res.status(403).json({ error: 'Accès en lecture seule.' })
    if (req.body?.action === 'update-name') {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : ''
      if (!name || name.length > 255) return res.status(400).json({ error: 'Saisissez un nom de référence de 1 à 255 caractères.' })
      if (name === family.referencePersonName.trim()) {
        return res.status(200).json({ name: family.referencePersonName, needsReview: family.needsReview })
      }
      await db.update(schema.families).set({
        referencePersonName: name,
        referencePersonNeedsReview: true,
        updatedAt: new Date(),
      }).where(eq(schema.families.id, familyId))
      await recordFamilyActivity(familyId, auth.userId, 'updated', 'family_reference')
      return res.status(200).json({ name, needsReview: true })
    }
    if (req.body?.action !== 'confirm-review') return res.status(400).json({ error: 'Action de vérification invalide.' })
    await db.update(schema.families).set({ referencePersonNeedsReview: false, updatedAt: new Date() })
      .where(eq(schema.families.id, familyId))
    await recordFamilyActivity(familyId, auth.userId, 'reviewed', 'family_reference')
    return res.status(200).json({ success: true })
  }

  if (section === 'canvas-participants') {
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' })
    try {
      const familyId = await getUserFamilyId(auth.userId)
      if (!familyId) return res.status(404).json({ error: 'Famille introuvable.' })

      const [family] = await db.select({ ownerId: schema.families.ownerId })
        .from(schema.families).where(eq(schema.families.id, familyId)).limit(1)
      if (!family) return res.status(404).json({ error: 'Famille introuvable.' })

      const accessMembers = await db.select({ userId: schema.familyAccess.userId, name: schema.users.name })
        .from(schema.familyAccess)
        .innerJoin(schema.users, eq(schema.familyAccess.userId, schema.users.id))
        .where(eq(schema.familyAccess.familyId, familyId))
      const [owner] = await db.select({ id: schema.users.id, name: schema.users.name })
        .from(schema.users).where(eq(schema.users.id, family.ownerId)).limit(1)

      const participants = new Map(accessMembers.map((member) => [member.userId, {
        userId: member.userId,
        name: member.name ?? 'Membre de la famille',
      }]))
      if (owner) participants.set(owner.id, { userId: owner.id, name: owner.name ?? 'Propriétaire' })

      return res.status(200).json([...participants.values()])
    } catch (error) {
      console.error('Canvas participants error:', error)
      return res.status(500).json({ error: 'Les membres de l’espace familial n’ont pas pu être chargés.' })
    }
  }

  if (section === 'invitations') {
    return handleInvitations(req, res, auth)
  }

  if (section === 'activity') {
    return handleActivity(res, auth.userId)
  }

  return handleMembers(req, res, auth)
}

async function handleActivity(res: VercelResponse, userId: string) {
  try {
    const familyId = await getUserFamilyId(userId)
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

async function getFamilyId(userId: string): Promise<string | null> {
  // Check family_access first, then fall back to owned families
  const [access] = await db
    .select({ familyId: schema.familyAccess.familyId })
    .from(schema.familyAccess)
    .where(eq(schema.familyAccess.userId, userId))
    .limit(1)
  
  if (access) return access.familyId

  const [family] = await db
    .select({ id: schema.families.id })
    .from(schema.families)
    .where(eq(schema.families.ownerId, userId))
    .limit(1)

  return family?.id || null
}

async function confirmsInviteeEmail(userId: string, accountEmail: string, storedToken: string, token: unknown, idToken: unknown) {
  if (typeof token === 'string' && token === storedToken) return true
  if (typeof idToken !== 'string') return false

  try {
    const verified = await verifyAuth0Token(idToken)
    const [user] = await db.select({ passwordHash: schema.users.passwordHash }).from(schema.users)
      .where(eq(schema.users.id, userId)).limit(1)
    return user?.passwordHash === `AUTH0:${verified.sub}`
      && verified.email === accountEmail
      && verified.emailVerified
  } catch {
    return false
  }
}

async function hasValidFamilyParent(familyId: string, parentId: unknown, childId?: string): Promise<boolean> {
  if (parentId === null || parentId === undefined || parentId === '') return true
  if (typeof parentId !== 'string') return false

  const members = await db.select({ id: schema.familyMembers.id, parentId: schema.familyMembers.parentId })
    .from(schema.familyMembers)
    .where(eq(schema.familyMembers.familyId, familyId))
  const byId = new Map(members.map((member) => [member.id, member.parentId]))
  if (!byId.has(parentId) || parentId === childId) return false

  const seen = new Set<string>()
  let currentId: string | null = parentId
  while (currentId) {
    if (currentId === childId || seen.has(currentId)) return false
    seen.add(currentId)
    currentId = byId.get(currentId) ?? null
  }
  return true
}

async function handleMembers(req: VercelRequest, res: VercelResponse, auth: { userId: string; email: string; role: string }) {
  const familyId = await getFamilyId(auth.userId)
  if (!familyId) return res.status(404).json({ error: 'Aucune famille trouvée.' })
  if (req.method !== 'GET' && !(await canEditFamily(auth.userId, familyId))) return res.status(403).json({ error: 'Accès en lecture seule.' })

  if (req.method === 'GET') {
    try {
      const members = await db
        .select()
        .from(schema.familyMembers)
        .where(eq(schema.familyMembers.familyId, familyId))
        .orderBy(schema.familyMembers.createdAt)

      return res.status(200).json(members)
    } catch (err) {
      console.error('Family members GET error:', err)
      return res.status(500).json({ error: 'Erreur serveur.' })
    }
  }

  if (req.method === 'POST') {
    const { name, relationship, birthYear, notes, parentId } = req.body
    if (typeof name !== 'string' || name.trim().length === 0 || !isFamilyRelationship(relationship)) {
      return res.status(400).json({ error: 'Nom et lien de parenté sont requis.' })
    }
    if (!(await hasValidFamilyParent(familyId, parentId))) {
      return res.status(400).json({ error: 'Le parent doit appartenir à cet espace familial.' })
    }

    try {
      const [member] = await db
        .insert(schema.familyMembers)
        .values({ familyId, name, relationship, birthYear, notes, parentId: parentId || null })
        .returning()

      // Create notification for family members
      await createNotification(auth.userId, 'system', 'Membre ajouté', `${name} a été ajouté à l'arbre familial.`, '/arbre-familial')
      await recordFamilyActivity(familyId, auth.userId, 'created', 'family_member', member.id)

      return res.status(201).json(member)
    } catch (err) {
      console.error('Family member POST error:', err)
      return res.status(500).json({ error: 'Erreur serveur.' })
    }
  }

  if (req.method === 'PUT') {
    const { id, name, relationship, birthYear, notes, parentId } = req.body
    if (!id) return res.status(400).json({ error: 'id est requis.' })
    if (relationship !== undefined && !isFamilyRelationship(relationship)) {
      return res.status(400).json({ error: 'Lien de parenté invalide.' })
    }

    try {
      const updates: Record<string, unknown> = {}
      if (name !== undefined) updates.name = name
      if (relationship !== undefined) updates.relationship = relationship
      if (birthYear !== undefined) updates.birthYear = birthYear
      if (notes !== undefined) updates.notes = notes
      if (parentId !== undefined) {
        if (!(await hasValidFamilyParent(familyId, parentId, id))) {
          return res.status(400).json({ error: 'Le parent doit appartenir à cet espace familial et ne pas créer de boucle.' })
        }
        updates.parentId = parentId || null
      }

      const [updated] = await db
        .update(schema.familyMembers)
        .set(updates)
        .where(and(eq(schema.familyMembers.id, id), eq(schema.familyMembers.familyId, familyId)))
        .returning()

      if (!updated) return res.status(404).json({ error: 'Membre non trouvé.' })
      await recordFamilyActivity(familyId, auth.userId, 'updated', 'family_member', updated.id)
      return res.status(200).json(updated)
    } catch (err) {
      console.error('Family member PUT error:', err)
      return res.status(500).json({ error: 'Erreur serveur.' })
    }
  }

  if (req.method === 'DELETE') {
    const { id } = req.body
    if (!id) return res.status(400).json({ error: 'id est requis.' })

    try {
      // Clear parentId references to this member
      await db
        .update(schema.familyMembers)
        .set({ parentId: null })
        .where(and(eq(schema.familyMembers.parentId, id), eq(schema.familyMembers.familyId, familyId)))

      const [deleted] = await db
        .delete(schema.familyMembers)
        .where(and(eq(schema.familyMembers.id, id), eq(schema.familyMembers.familyId, familyId)))
        .returning()

      if (!deleted) return res.status(404).json({ error: 'Membre non trouvé.' })
      await recordFamilyActivity(familyId, auth.userId, 'deleted', 'family_member', deleted.id)
      return res.status(200).json({ success: true })
    } catch (err) {
      console.error('Family member DELETE error:', err)
      return res.status(500).json({ error: 'Erreur serveur.' })
    }
  }

  return res.status(405).json({ error: 'Method not allowed' })
}

async function handleInvitations(req: VercelRequest, res: VercelResponse, auth: { userId: string; email: string; role: string }) {
  if (req.method === 'GET') {
    try {
      // Get sent invitations (for family owner)
      const familyId = await getFamilyId(auth.userId)
      const canInvite = familyId ? await canEditFamily(auth.userId, familyId) : false
      const sent = familyId && canInvite
        ? await db.select({
            id: schema.invitations.id,
            familyId: schema.invitations.familyId,
            invitedBy: schema.invitations.invitedBy,
            inviteeEmail: schema.invitations.inviteeEmail,
            role: schema.invitations.role,
            status: schema.invitations.status,
            createdAt: schema.invitations.createdAt,
          }).from(schema.invitations).where(eq(schema.invitations.familyId, familyId)).orderBy(schema.invitations.createdAt)
        : []

      // Get received invitations
      const received = await db
        .select({
          id: schema.invitations.id,
          familyId: schema.invitations.familyId,
          invitedBy: schema.invitations.invitedBy,
          inviteeEmail: schema.invitations.inviteeEmail,
          role: schema.invitations.role,
          status: schema.invitations.status,
          createdAt: schema.invitations.createdAt,
          familyName: schema.families.name,
          inviterName: schema.users.name,
        })
        .from(schema.invitations)
        .leftJoin(schema.families, eq(schema.families.id, schema.invitations.familyId))
        .leftJoin(schema.users, eq(schema.users.id, schema.invitations.invitedBy))
        .where(and(eq(schema.invitations.inviteeEmail, auth.email), eq(schema.invitations.status, 'pending')))
        .orderBy(schema.invitations.createdAt)

      const requestedInvitationId = typeof req.query.invitation === 'string' ? req.query.invitation : null
      const [linkedInvitation] = requestedInvitationId
        ? await db.select({ id: schema.invitations.id }).from(schema.invitations).where(and(
            eq(schema.invitations.id, requestedInvitationId),
            eq(schema.invitations.inviteeEmail, auth.email),
            eq(schema.invitations.status, 'pending'),
          )).limit(1)
        : []

      return res.status(200).json({ sent, received, canInvite, linkedInvitationId: linkedInvitation?.id ?? null })
    } catch (err) {
      console.error('Invitations GET error:', err)
      return res.status(500).json({ error: 'Erreur serveur.' })
    }
  }

  if (req.method === 'POST') {
    const action = req.query.action as string

    // Accept invitation
    if (action === 'accept') {
      const { invitationId, token, idToken } = req.body || {}
      if (!invitationId) return res.status(400).json({ error: 'invitationId requis.' })

      try {
        const [candidate] = await db.select({
          id: schema.invitations.id,
          token: schema.invitations.token,
        }).from(schema.invitations).where(and(
          eq(schema.invitations.id, invitationId),
          eq(schema.invitations.inviteeEmail, auth.email),
          eq(schema.invitations.status, 'pending'),
        )).limit(1)

        if (!candidate) return res.status(404).json({ error: 'Invitation non trouvée ou déjà traitée.' })

        if (!(await confirmsInviteeEmail(auth.userId, auth.email, candidate.token, token, idToken))) {
          return res.status(403).json({ error: 'Ce lien ne confirme pas l’adresse invitée. Ouvrez le dernier email d’invitation ou demandez à la personne invitante d’annuler puis de renvoyer l’invitation.' })
        }

        const [invitation] = await db
          .update(schema.invitations)
          .set({ status: 'accepted', acceptedBy: auth.userId, updatedAt: new Date() })
          .where(and(
            eq(schema.invitations.id, invitationId),
            eq(schema.invitations.inviteeEmail, auth.email),
            eq(schema.invitations.status, 'pending')
          ))
          .returning()

        if (!invitation) return res.status(404).json({ error: 'Invitation non trouvée ou déjà traitée.' })

        // Grant family access
        const [existingAccess] = await db.select({ id: schema.familyAccess.id }).from(schema.familyAccess)
          .where(and(eq(schema.familyAccess.familyId, invitation.familyId), eq(schema.familyAccess.userId, auth.userId))).limit(1)
        if (!existingAccess) await db.insert(schema.familyAccess).values({
          familyId: invitation.familyId, userId: auth.userId, role: invitation.role,
        })
        await recordFamilyActivity(invitation.familyId, auth.userId, 'accepted', 'invitation', invitation.id)

        // Notify the inviter
        await createNotification(
          invitation.invitedBy,
          'invitation',
          'Invitation acceptée',
          `${auth.email} a rejoint votre espace familial.`,
          '/arbre-familial'
        )

        return res.status(200).json({ success: true, familyId: invitation.familyId })
      } catch (err) {
        console.error('Accept invitation error:', err)
        return res.status(500).json({ error: 'Erreur serveur.' })
      }
    }

    if (action === 'resend') {
      const { invitationId } = req.body || {}
      if (!invitationId) return res.status(400).json({ error: 'invitationId requis.' })

      try {
        const familyId = await getFamilyId(auth.userId)
        if (!familyId) return res.status(404).json({ error: 'Aucune famille trouvée.' })
        if (!(await canEditFamily(auth.userId, familyId))) {
          return res.status(403).json({ error: 'Seuls le propriétaire et les éditeurs peuvent renvoyer une invitation.' })
        }

        const [invitation] = await db.select({
          id: schema.invitations.id,
          token: schema.invitations.token,
          inviteeEmail: schema.invitations.inviteeEmail,
          role: schema.invitations.role,
          familyName: schema.families.name,
        }).from(schema.invitations)
          .innerJoin(schema.families, eq(schema.families.id, schema.invitations.familyId))
          .where(and(
            eq(schema.invitations.id, invitationId),
            eq(schema.invitations.familyId, familyId),
            eq(schema.invitations.status, 'pending'),
          ))
          .limit(1)

        if (!invitation) return res.status(404).json({ error: 'Invitation en attente introuvable.' })

        const [inviter] = await db.select({ name: schema.users.name })
          .from(schema.users)
          .where(eq(schema.users.id, auth.userId))
          .limit(1)
        const acceptUrl = `${APP_URL}/invitations?invitation=${invitation.id}&token=${invitation.token}`
        const emailSent = await sendInvitationEmail({
          to: invitation.inviteeEmail,
          inviterName: inviter?.name || 'Un membre',
          familyName: invitation.familyName || 'Famille',
          role: invitation.role === 'editor' ? 'editor' : 'member',
          acceptUrl,
        })

        if (!emailSent) {
          return res.status(502).json({ error: 'L’invitation reste en attente, mais le courriel n’a pas pu être envoyé. Réessayez plus tard.' })
        }
        return res.status(200).json({ success: true })
      } catch (err) {
        console.error('Resend invitation error:', err)
        return res.status(500).json({ error: 'Impossible de renvoyer le courriel. Réessayez plus tard.' })
      }
    }

    // Create invitation
    const { email, role } = req.body
    if (!email) return res.status(400).json({ error: 'Email est requis.' })
    if (role !== undefined && role !== 'member' && role !== 'editor') return res.status(400).json({ error: 'Rôle invalide.' })

    const familyId = await getFamilyId(auth.userId)
    if (!familyId) return res.status(404).json({ error: 'Aucune famille trouvée.' })
    if (!(await canEditFamily(auth.userId, familyId))) return res.status(403).json({ error: 'Seuls le propriétaire et les éditeurs peuvent inviter.' })

    // Check if already invited
    const [existing] = await db
      .select()
      .from(schema.invitations)
      .where(and(
        eq(schema.invitations.familyId, familyId),
        eq(schema.invitations.inviteeEmail, email),
        eq(schema.invitations.status, 'pending')
      ))
      .limit(1)

    if (existing) {
      return res.status(409).json({ error: 'Une invitation est déjà en attente pour cet email.' })
    }

    try {
      const token = crypto.randomBytes(32).toString('hex')

      const [invitation] = await db
        .insert(schema.invitations)
        .values({
          familyId,
          invitedBy: auth.userId,
          inviteeEmail: email,
          role: role || 'member',
          token,
        })
        .returning({
          id: schema.invitations.id,
          familyId: schema.invitations.familyId,
          invitedBy: schema.invitations.invitedBy,
          inviteeEmail: schema.invitations.inviteeEmail,
          role: schema.invitations.role,
          status: schema.invitations.status,
          createdAt: schema.invitations.createdAt,
        })
      await recordFamilyActivity(familyId, auth.userId, 'created', 'invitation', invitation.id)

      // Create notification for the invitee if they have an account
      const [inviteeUser] = await db
        .select({ id: schema.users.id })
        .from(schema.users)
        .where(eq(schema.users.email, email))
        .limit(1)

      if (inviteeUser) {
        await createNotification(
          inviteeUser.id,
          'invitation',
          'Invitation reçue',
          `Vous avez été invité(e) à rejoindre un espace familial sur Lègue Facile.`,
          `/invitations?invitation=${invitation.id}&token=${token}`
        )
      }

      // Send invitation email
      const [inviter] = await db.select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, auth.userId)).limit(1)
      const [familyInfo] = await db.select({ name: schema.families.name }).from(schema.families).where(eq(schema.families.id, familyId)).limit(1)
      const acceptUrl = `${APP_URL}/invitations?invitation=${invitation.id}&token=${token}`

      const emailSent = await sendInvitationEmail({
        to: email,
        inviterName: inviter?.name || 'Un membre',
        familyName: familyInfo?.name || 'Famille',
        role: invitation.role === 'editor' ? 'editor' : 'member',
        acceptUrl,
      })

      return res.status(201).json({ ...invitation, emailSent })
    } catch (err) {
      console.error('Create invitation error:', err)
      return res.status(500).json({ error: 'Erreur serveur.' })
    }
  }

  if (req.method === 'PATCH') {
    const { invitationId, action, token, idToken } = req.body || {}
    if (!invitationId) return res.status(400).json({ error: 'invitationId requis.' })

    try {
      let scope
      if (action === 'decline') {
        const [candidate] = await db.select({ token: schema.invitations.token }).from(schema.invitations).where(and(
          eq(schema.invitations.id, invitationId),
          eq(schema.invitations.inviteeEmail, auth.email),
          eq(schema.invitations.status, 'pending'),
        )).limit(1)
        if (!candidate) return res.status(404).json({ error: 'Invitation non trouvée.' })
        if (!(await confirmsInviteeEmail(auth.userId, auth.email, candidate.token, token, idToken))) {
          return res.status(403).json({ error: 'Ouvrez le dernier email d’invitation pour confirmer cette action.' })
        }
        scope = and(eq(schema.invitations.id, invitationId), eq(schema.invitations.inviteeEmail, auth.email), eq(schema.invitations.status, 'pending'))
      } else if (action === 'cancel') {
        const familyId = await getFamilyId(auth.userId)
        if (!familyId || !(await canEditFamily(auth.userId, familyId))) return res.status(403).json({ error: 'Seuls le propriétaire et les éditeurs peuvent annuler.' })
        scope = and(eq(schema.invitations.id, invitationId), eq(schema.invitations.familyId, familyId), eq(schema.invitations.status, 'pending'))
      } else return res.status(400).json({ error: 'Action invalide.' })

      const [updated] = await db.update(schema.invitations)
        .set({ status: action === 'decline' ? 'declined' : 'cancelled', updatedAt: new Date() })
        .where(scope).returning()

      if (!updated) return res.status(404).json({ error: 'Invitation non trouvée.' })
      await recordFamilyActivity(updated.familyId, auth.userId, action === 'decline' ? 'declined' : 'cancelled', 'invitation', updated.id)
      return res.status(200).json(updated)
    } catch (err) {
      console.error('Update invitation error:', err)
      return res.status(500).json({ error: 'Erreur serveur.' })
    }
  }

  return res.status(405).json({ error: 'Method not allowed' })
}

async function createNotification(userId: string, type: string, title: string, message: string, linkTo?: string) {
  try {
    await db.insert(schema.notifications).values({
      userId,
      type,
      title,
      message,
      linkTo,
    })
  } catch (err) {
    console.error('Create notification error:', err)
  }
}
