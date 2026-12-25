/**
 * Consolidated Auth API
 * GET  /api/auth                    — Get current user (me)
 * POST /api/auth?action=login       — Login
 * POST /api/auth?action=signup      — Signup
 * POST /api/auth?action=forgot      — Request password reset
 * POST /api/auth?action=reset       — Reset password with token
 */

import type { VercelRequest, VercelResponse } from '@vercel/node'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { and, eq, ne, sql } from 'drizzle-orm'
import { db, schema } from '../_lib/db.js'
import { signToken, getAuthUser, verifyAuth0Token, getJwtSecret, isJwtSecretConfigured } from '../_lib/auth.js'
import { handleCors } from '../_lib/cors.js'
import { sendPasswordResetEmail } from '../_lib/email.js'
import { getUserFamilyId, getUserFamilyRole } from '../_lib/family.js'
import { ensureSuccessionScenarioTable } from '../_lib/succession-scenarios.js'

const APP_URL = process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:5173'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) return
  if (!isJwtSecretConfigured()) {
    return res.status(503).json({ error: 'Le service d’authentification est temporairement indisponible.' })
  }

  // GET = me
  if (req.method === 'GET') {
    const auth = getAuthUser(req)
    if (!auth) return res.status(401).json({ error: 'Non authentifié.' })

    try {
      if (req.query.action === 'export') {
        res.setHeader('Cache-Control', 'private, no-store, max-age=0')
        const [user] = await db.select({ id: schema.users.id, name: schema.users.name, email: schema.users.email, role: schema.users.role })
          .from(schema.users).where(eq(schema.users.id, auth.userId)).limit(1)
        if (!user) return res.status(404).json({ error: 'Utilisateur introuvable.' })

        const familyId = await getUserFamilyId(auth.userId)
        const [family] = familyId
          ? await db.select().from(schema.families).where(eq(schema.families.id, familyId)).limit(1)
          : []
        if (familyId) await ensureSuccessionScenarioTable()
        const [familyMembers, assets, canvasAnswers, canvasResponses, documents, checklist, conversations, sentInvitations, receivedInvitations, notifications, activity, savedScenarios] = familyId
          ? await Promise.all([
              db.select().from(schema.familyMembers).where(eq(schema.familyMembers.familyId, familyId)),
              db.select().from(schema.assets).where(eq(schema.assets.familyId, familyId)),
              db.select().from(schema.canvasAnswers).where(eq(schema.canvasAnswers.familyId, familyId)),
              db.select({
                id: schema.canvasResponses.id,
                familyId: schema.canvasResponses.familyId,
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
                .where(eq(schema.canvasResponses.familyId, familyId)),
              db.select({ id: schema.documents.id, familyId: schema.documents.familyId, name: schema.documents.name, category: schema.documents.category, status: schema.documents.status, notes: schema.documents.notes, fileName: schema.documents.fileName, fileType: schema.documents.fileType, fileSize: schema.documents.fileSize, uploadedBy: schema.documents.uploadedBy, createdAt: schema.documents.createdAt, updatedAt: schema.documents.updatedAt }).from(schema.documents).where(eq(schema.documents.familyId, familyId)),
              db.select().from(schema.checklistItems).where(eq(schema.checklistItems.familyId, familyId)),
              db.select().from(schema.conversations).where(eq(schema.conversations.userId, auth.userId)),
              db.select({ id: schema.invitations.id, familyId: schema.invitations.familyId, invitedBy: schema.invitations.invitedBy, inviteeEmail: schema.invitations.inviteeEmail, role: schema.invitations.role, status: schema.invitations.status, acceptedBy: schema.invitations.acceptedBy, createdAt: schema.invitations.createdAt, updatedAt: schema.invitations.updatedAt }).from(schema.invitations).where(eq(schema.invitations.familyId, familyId)),
              db.select({ id: schema.invitations.id, familyId: schema.invitations.familyId, invitedBy: schema.invitations.invitedBy, inviteeEmail: schema.invitations.inviteeEmail, role: schema.invitations.role, status: schema.invitations.status, acceptedBy: schema.invitations.acceptedBy, createdAt: schema.invitations.createdAt, updatedAt: schema.invitations.updatedAt }).from(schema.invitations).where(eq(schema.invitations.inviteeEmail, user.email)),
              db.select().from(schema.notifications).where(eq(schema.notifications.userId, auth.userId)),
              db.select().from(schema.familyActivity).where(eq(schema.familyActivity.familyId, familyId)),
              db.select({ id: schema.successionScenarios.id, familyId: schema.successionScenarios.familyId, createdBy: schema.successionScenarios.createdBy, name: schema.successionScenarios.name, snapshot: schema.successionScenarios.snapshot, createdAt: schema.successionScenarios.createdAt }).from(schema.successionScenarios).where(eq(schema.successionScenarios.familyId, familyId)),
            ])
          : [[], [], [], [], [], [], [], [], [], [], [], []]

        return res.status(200).json({
          exportedAt: new Date().toISOString(),
          user,
          family: family || null,
          familyMembers,
          assets,
          canvasAnswers,
          canvasResponses: canvasResponses.map((response) => ({
            ...response,
            respondentName: response.respondentName ?? 'Compte supprimé',
          })),
          documents,
          checklist,
          conversations,
          invitations: { sent: sentInvitations, received: receivedInvitations },
          notifications,
          activity,
          savedScenarios,
          note: 'Les métadonnées des documents sont exportées ici. Téléchargez les pièces jointes séparément depuis la page Documents.',
        })
      }

      const [user] = await db
        .select({ id: schema.users.id, name: schema.users.name, email: schema.users.email, role: schema.users.role, passwordHash: schema.users.passwordHash })
        .from(schema.users)
        .where(eq(schema.users.id, auth.userId))
        .limit(1)

      if (!user) return res.status(404).json({ error: 'Utilisateur introuvable.' })

      const familyId = await getUserFamilyId(user.id)
      const [family] = familyId
        ? await db.select({ id: schema.families.id, name: schema.families.name })
            .from(schema.families).where(eq(schema.families.id, familyId)).limit(1)
        : []
      const familyRole = await getUserFamilyRole(user.id, family?.id)

      const { passwordHash, ...publicUser } = user
      return res.status(200).json({ user: { ...publicUser, authProvider: passwordHash.startsWith('AUTH0:') ? 'auth0' : 'password' }, family: family || null, familyRole })
    } catch (err) {
      console.error('Me error:', err)
      return res.status(500).json({ error: 'Erreur serveur.' })
    }
  }

  if (req.method === 'DELETE') {
    const auth = getAuthUser(req)
    if (!auth) return res.status(401).json({ error: 'Non authentifié.' })

    const { confirmationEmail, password, idToken } = req.body || {}
    try {
      const [user] = await db.select().from(schema.users).where(eq(schema.users.id, auth.userId)).limit(1)
      if (!user || confirmationEmail !== user.email) {
        return res.status(400).json({ error: 'Saisissez exactement l’adresse email de votre compte.' })
      }

      if (user.passwordHash.startsWith('AUTH0:')) {
        if (typeof idToken !== 'string') return res.status(401).json({ error: 'Reconnectez-vous avec Auth0 avant de supprimer votre compte.' })
        try {
          const verified = await verifyAuth0Token(idToken)
          const payload = jwt.decode(idToken) as { auth_time?: number } | null
          const authenticationAgeSeconds = typeof payload?.auth_time === 'number' ? Date.now() / 1000 - payload.auth_time : Infinity
          const isFreshAuthentication = authenticationAgeSeconds >= 0 && authenticationAgeSeconds <= 300
          if (verified.email !== user.email || `AUTH0:${verified.sub}` !== user.passwordHash || !verified.emailVerified || !isFreshAuthentication) {
            return res.status(401).json({ error: 'Reconnectez-vous avec Auth0, puis réessayez dans les cinq minutes.' })
          }
        } catch {
          return res.status(401).json({ error: 'Reconnectez-vous avec Auth0 avant de supprimer votre compte.' })
        }
      } else if (typeof password !== 'string' || !(await bcrypt.compare(password, user.passwordHash))) {
        return res.status(401).json({ error: 'Mot de passe incorrect.' })
      }

      const [ownedFamily] = await db.select({ id: schema.families.id }).from(schema.families)
        .where(eq(schema.families.ownerId, user.id)).limit(1)
      if (ownedFamily) {
        const [otherMember] = await db.select({ id: schema.familyAccess.id }).from(schema.familyAccess)
          .where(and(eq(schema.familyAccess.familyId, ownedFamily.id), ne(schema.familyAccess.userId, user.id))).limit(1)
        if (otherMember) {
          return res.status(409).json({
            error: 'Vous êtes propriétaire d’un espace partagé. Transférez sa propriété ou retirez ses autres membres avant de supprimer ce compte.',
          })
        }
      }

      // This one PostgreSQL statement is atomic. UUIDs come from the database,
      // and the strict format check keeps raw SQL interpolation constrained.
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(user.id)) {
        throw new Error('Invalid database user id')
      }
      const ownerFamilyId = ownedFamily?.id
      if (ownerFamilyId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(ownerFamilyId)) {
        throw new Error('Invalid database family id')
      }
      const deletionSql = `DO $delete_account$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM family_access
          WHERE family_id = '${ownerFamilyId || '00000000-0000-4000-8000-000000000000'}'::uuid
            AND user_id <> '${user.id}'::uuid
        ) THEN
          RAISE EXCEPTION 'shared_family_has_members' USING ERRCODE = 'P0001';
        END IF;
        UPDATE canvas_answers SET answered_by = NULL WHERE answered_by = '${user.id}'::uuid;
        UPDATE canvas_responses SET respondent_user_id = NULL WHERE respondent_user_id = '${user.id}'::uuid;
        UPDATE documents SET uploaded_by = NULL WHERE uploaded_by = '${user.id}'::uuid;
        UPDATE checklist_items SET completed_by = NULL WHERE completed_by = '${user.id}'::uuid;
        UPDATE llm_config SET updated_by = NULL WHERE updated_by = '${user.id}'::uuid;
        UPDATE invitations SET accepted_by = NULL WHERE accepted_by = '${user.id}'::uuid;
        UPDATE family_activity SET actor_id = NULL WHERE actor_id = '${user.id}'::uuid;
        DELETE FROM invitations WHERE invited_by = '${user.id}'::uuid;
        DELETE FROM conversations WHERE user_id = '${user.id}'::uuid;
        DELETE FROM notifications WHERE user_id = '${user.id}'::uuid;
        DELETE FROM family_access WHERE user_id = '${user.id}'::uuid;
        DELETE FROM assets WHERE family_id = '${ownerFamilyId || '00000000-0000-4000-8000-000000000000'}'::uuid;
        DELETE FROM canvas_answers WHERE family_id = '${ownerFamilyId || '00000000-0000-4000-8000-000000000000'}'::uuid;
        DELETE FROM canvas_responses WHERE family_id = '${ownerFamilyId || '00000000-0000-4000-8000-000000000000'}'::uuid;
        DELETE FROM documents WHERE family_id = '${ownerFamilyId || '00000000-0000-4000-8000-000000000000'}'::uuid;
        DELETE FROM checklist_items WHERE family_id = '${ownerFamilyId || '00000000-0000-4000-8000-000000000000'}'::uuid;
        DELETE FROM conversations WHERE family_id = '${ownerFamilyId || '00000000-0000-4000-8000-000000000000'}'::uuid;
        DELETE FROM invitations WHERE family_id = '${ownerFamilyId || '00000000-0000-4000-8000-000000000000'}'::uuid;
        DELETE FROM family_activity WHERE family_id = '${ownerFamilyId || '00000000-0000-4000-8000-000000000000'}'::uuid;
        DELETE FROM family_members WHERE family_id = '${ownerFamilyId || '00000000-0000-4000-8000-000000000000'}'::uuid;
        DELETE FROM families WHERE id = '${ownerFamilyId || '00000000-0000-4000-8000-000000000000'}'::uuid;
        DELETE FROM users WHERE id = '${user.id}'::uuid;
      END $delete_account$;`
      await db.execute(sql.raw(deletionSql))
      return res.status(200).json({ success: true })
    } catch (err) {
      console.error('Account deletion error:', err)
      if (typeof err === 'object' && err !== null && 'code' in err && err.code === 'P0001') {
        return res.status(409).json({
          error: 'Vous êtes propriétaire d’un espace partagé. Transférez sa propriété ou retirez ses autres membres avant de supprimer ce compte.',
        })
      }
      return res.status(500).json({ error: 'La demande de suppression a échoué. Vérifiez si vous pouvez encore vous connecter avant de réessayer.' })
    }
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const action = req.query.action as string

  if (action === 'transfer-ownership') {
    const auth = getAuthUser(req)
    if (!auth) return res.status(401).json({ error: 'Non authentifié.' })
    const { targetUserId, password, idToken } = req.body || {}
    if (typeof targetUserId !== 'string') return res.status(400).json({ error: 'Choisissez un membre de l’espace.' })
    try {
      const [user] = await db.select().from(schema.users).where(eq(schema.users.id, auth.userId)).limit(1)
      const [family] = await db.select({ id: schema.families.id }).from(schema.families)
        .where(eq(schema.families.ownerId, auth.userId)).limit(1)
      if (!user || !family) return res.status(403).json({ error: 'Seul le propriétaire peut transférer cet espace.' })

      if (user.passwordHash.startsWith('AUTH0:')) {
        if (typeof idToken !== 'string') return res.status(401).json({ error: 'Reconnectez-vous avec Auth0 avant de transférer la propriété.' })
        try {
          const verified = await verifyAuth0Token(idToken)
          const payload = jwt.decode(idToken) as { auth_time?: number } | null
          const age = typeof payload?.auth_time === 'number' ? Date.now() / 1000 - payload.auth_time : Infinity
          if (verified.email !== user.email || `AUTH0:${verified.sub}` !== user.passwordHash || !verified.emailVerified || age < 0 || age > 300) {
            return res.status(401).json({ error: 'Reconnectez-vous avec Auth0, puis réessayez dans les cinq minutes.' })
          }
        } catch {
          return res.status(401).json({ error: 'Reconnectez-vous avec Auth0 avant de transférer la propriété.' })
        }
      } else if (typeof password !== 'string' || !(await bcrypt.compare(password, user.passwordHash))) {
        return res.status(401).json({ error: 'Mot de passe incorrect.' })
      }

      const isUuid = (value: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
      if (!isUuid(auth.userId) || !isUuid(targetUserId) || !isUuid(family.id) || targetUserId === auth.userId) {
        return res.status(400).json({ error: 'Membre destinataire invalide.' })
      }

      const transferSql = `DO $transfer_owner$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM family_access WHERE family_id = '${family.id}'::uuid AND user_id = '${targetUserId}'::uuid) THEN
          RAISE EXCEPTION 'target_not_family_member' USING ERRCODE = 'P0001';
        END IF;
        IF NOT EXISTS (SELECT 1 FROM families WHERE id = '${family.id}'::uuid AND owner_id = '${auth.userId}'::uuid) THEN
          RAISE EXCEPTION 'owner_changed' USING ERRCODE = 'P0001';
        END IF;
        INSERT INTO family_activity (family_id, actor_id, action, entity_type)
        VALUES ('${family.id}'::uuid, '${auth.userId}'::uuid, 'transferred', 'ownership');
        INSERT INTO family_access (family_id, user_id, role)
        SELECT '${family.id}'::uuid, '${auth.userId}'::uuid, 'editor'
        WHERE NOT EXISTS (SELECT 1 FROM family_access WHERE family_id = '${family.id}'::uuid AND user_id = '${auth.userId}'::uuid);
        UPDATE family_access SET role = 'owner' WHERE family_id = '${family.id}'::uuid AND user_id = '${targetUserId}'::uuid;
        UPDATE families SET owner_id = '${targetUserId}'::uuid WHERE id = '${family.id}'::uuid AND owner_id = '${auth.userId}'::uuid;
      END $transfer_owner$;`
      await db.execute(sql.raw(transferSql))
      return res.status(200).json({ success: true })
    } catch (err) {
      console.error('Ownership transfer error:', err)
      if (typeof err === 'object' && err !== null && 'code' in err && err.code === 'P0001') {
        return res.status(409).json({ error: 'La famille ou le membre destinataire a changé. Actualisez la page et réessayez.' })
      }
      return res.status(500).json({ error: 'Le transfert a échoué. Réessayez.' })
    }
  }

  // POST action=signup
  if (action === 'signup') {
    const { name, email, password } = req.body

    if (!name || !email || !password) {
      return res.status(400).json({ error: 'Nom, email et mot de passe sont requis.' })
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Le mot de passe doit faire au moins 8 caractères.' })
    }

    try {
      const existing = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1)
      if (existing.length > 0) {
        return res.status(409).json({ error: 'Un compte avec cet email existe déjà.' })
      }

      const passwordHash = await bcrypt.hash(password, 12)
      const [user] = await db
        .insert(schema.users)
        .values({ name, email, passwordHash, role: 'user' })
        .returning({ id: schema.users.id, email: schema.users.email, name: schema.users.name, role: schema.users.role })

      const [family] = await db
        .insert(schema.families)
        .values({ name: `Famille ${name.split(' ').pop() || name}`, ownerId: user.id, referencePersonName: name })
        .returning({ id: schema.families.id })

      const token = signToken({ userId: user.id, email: user.email, role: user.role })

      return res.status(201).json({
        token,
        user: { id: user.id, name: user.name, email: user.email, role: user.role },
        familyId: family.id,
        familyRole: 'owner',
      })
    } catch (err) {
      console.error('Signup error:', err)
      return res.status(500).json({ error: 'Erreur serveur. Réessayez plus tard.' })
    }
  }

  // POST action=auth0-login — Login via Auth0 ID token
  if (action === 'auth0-login') {
    const { idToken } = req.body
    if (!idToken) return res.status(400).json({ error: 'ID token requis.' })

    try {
      const auth0User = await verifyAuth0Token(idToken)

      // Find existing user by email
      let [user] = await db
        .select()
        .from(schema.users)
        .where(eq(schema.users.email, auth0User.email))
        .limit(1)

      if (!user) {
        // Create new user (passwordHash is a placeholder — Auth0 handles auth)
        const [newUser] = await db
          .insert(schema.users)
          .values({
            name: auth0User.name,
            email: auth0User.email,
            passwordHash: `AUTH0:${auth0User.sub}`,
            role: 'user',
          })
          .returning()
        user = newUser

        // Create a family for the new user
        await db.insert(schema.families).values({
          name: `Famille ${auth0User.name.split(' ').pop() || auth0User.name}`,
          ownerId: user.id,
          referencePersonName: auth0User.name,
        })
      }

      const familyId = await getUserFamilyId(user.id)
      const familyRole = await getUserFamilyRole(user.id, familyId)

      const token = signToken({ userId: user.id, email: user.email, role: user.role })

      return res.status(200).json({
        token,
        user: { id: user.id, name: user.name, email: user.email, role: user.role },
        familyId,
        familyRole,
      })
    } catch (err) {
      console.error('Auth0 login error:', err)
      return res.status(401).json({ error: 'Authentification Auth0 échouée.' })
    }
  }

  // POST action=forgot — request password reset
  if (action === 'forgot') {
    const { email } = req.body
    if (!email) return res.status(400).json({ error: 'Email requis.' })

    try {
      const [user] = await db
        .select({ id: schema.users.id, email: schema.users.email, name: schema.users.name })
        .from(schema.users)
        .where(eq(schema.users.email, email))
        .limit(1)

      // Always return success (don't reveal if email exists)
      if (!user) {
        return res.status(200).json({ success: true, message: 'Si un compte existe avec cet email, un lien de réinitialisation a été envoyé.' })
      }

      // Generate a short-lived reset token (1 hour)
      const resetToken = jwt.sign(
        { userId: user.id, email: user.email, purpose: 'password_reset' },
        getJwtSecret(),
        { expiresIn: '1h' }
      )

      const resetLink = `${APP_URL}/reinitialiser-mot-de-passe?token=${resetToken}`

      // Send reset email (falls back to console.log if RESEND_API_KEY not set)
      await sendPasswordResetEmail({
        to: user.email,
        resetUrl: resetLink,
        userName: user.name,
      })

      return res.status(200).json({
        success: true,
        message: 'Si un compte existe avec cet email, un lien de réinitialisation a été envoyé.',
      })
    } catch (err) {
      console.error('Forgot password error:', err)
      return res.status(500).json({ error: 'Erreur serveur.' })
    }
  }

  // POST action=reset — reset password with token
  if (action === 'reset') {
    const { token, newPassword } = req.body
    if (!token || !newPassword) {
      return res.status(400).json({ error: 'Token et nouveau mot de passe requis.' })
    }
    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'Le mot de passe doit faire au moins 8 caractères.' })
    }

    try {
      const payload = jwt.verify(token, getJwtSecret()) as { userId: string; purpose: string }
      if (payload.purpose !== 'password_reset') {
        return res.status(400).json({ error: 'Token invalide.' })
      }

      const passwordHash = await bcrypt.hash(newPassword, 12)
      await db
        .update(schema.users)
        .set({ passwordHash, updatedAt: new Date() })
        .where(eq(schema.users.id, payload.userId))

      return res.status(200).json({ success: true, message: 'Mot de passe mis à jour avec succès.' })
    } catch (err: unknown) {
      const errorName = err instanceof Error ? err.name : ''
      if (errorName === 'TokenExpiredError') {
        return res.status(400).json({ error: 'Le lien a expiré. Demandez un nouveau lien de réinitialisation.' })
      }
      if (errorName === 'JsonWebTokenError') {
        return res.status(400).json({ error: 'Lien invalide.' })
      }
      console.error('Reset password error:', err)
      return res.status(500).json({ error: 'Erreur serveur.' })
    }
  }

  // POST action=login (default)
  const { email, password } = req.body

  if (!email || !password) {
    return res.status(400).json({ error: 'Email et mot de passe sont requis.' })
  }

  try {
    const [user] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, email))
      .limit(1)

    if (!user) {
      return res.status(401).json({ error: 'Email ou mot de passe incorrect.' })
    }

    if (user.blocked) {
      return res.status(403).json({ error: 'Votre compte a été bloqué. Contactez un administrateur.' })
    }

    const valid = await bcrypt.compare(password, user.passwordHash)
    if (!valid) {
      return res.status(401).json({ error: 'Email ou mot de passe incorrect.' })
    }

    const familyId = await getUserFamilyId(user.id)
    const familyRole = await getUserFamilyRole(user.id, familyId)

    const token = signToken({ userId: user.id, email: user.email, role: user.role })

    return res.status(200).json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      familyId,
      familyRole,
    })
  } catch (err) {
    console.error('Login error:', err)
    return res.status(500).json({ error: 'Erreur serveur. Réessayez plus tard.' })
  }
}
