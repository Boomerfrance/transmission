/**
 * Dossier Payment API — One-shot payment for the complete dossier (~49-79 €).
 *
 * POST   /api/dossier-payment        — Create a Stripe payment intent (auth required)
 * POST   /api/dossier-payment/webhook — Stripe webhook to confirm payment (no auth)
 * GET    /api/dossier-payment/status  — Check if family has paid (auth required)
 *
 * If STRIPE_SECRET_KEY is not set, runs in simulated mode: payment intents are
 * created as "paid" immediately, allowing the feature to be tested without
 * real Stripe credentials.
 */

import type { VercelRequest, VercelResponse } from '@vercel/node'
import { eq } from 'drizzle-orm'
import { db, schema } from '../_lib/db.js'
import { getAuthUser } from '../_lib/auth.js'
import { handleCors } from '../_lib/cors.js'
import { canEditFamily, getUserFamilyId } from '../_lib/family.js'
import { recordFamilyActivity } from '../_lib/activity.js'

const STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY
const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET

// Dossier complet price: 59 € (one-shot)
const DOSSIER_PRICE_CENTS = 5900
const DOSSIER_PRICE_DISPLAY = '59 €'

let stripe: ReturnType<typeof import('stripe')> | null = null
if (STRIPE_SECRET_KEY) {
  const Stripe = (await import('stripe')).default
  stripe = new Stripe(STRIPE_SECRET_KEY, { apiVersion: '2024-12-18.acacia' })
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (handleCors(req, res)) return

  // ── Webhook: Stripe payment confirmation (no auth) ────────

  if (req.method === 'POST' && req.url?.includes('/webhook')) {
    if (!stripe || !STRIPE_WEBHOOK_SECRET) {
      return res.status(501).json({ error: 'Stripe webhook not configured.' })
    }

    const sig = req.headers['stripe-signature'] as string | undefined
    let event: Stripe.Event

    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        sig,
        STRIPE_WEBHOOK_SECRET
      ) as Stripe.Event
    } catch (err) {
      console.error('Webhook signature verification failed:', err)
      return res.status(400).json({ error: 'Invalid webhook signature.' })
    }

    if (event.type === 'payment_intent.succeeded') {
      const paymentIntent = event.data.object as Stripe.PaymentIntent
      await markPaymentPaid(paymentIntent.id)
    } else if (event.type === 'payment_intent.payment_failed') {
      const paymentIntent = event.data.object as Stripe.PaymentIntent
      await markPaymentFailed(paymentIntent.id)
    }

    return res.status(200).json({ received: true })
  }

  // ── Authenticated endpoints ───────────────────────────────

  const auth = getAuthUser(req)
  if (!auth) return res.status(401).json({ error: 'Non authentifié.' })

  const familyId = await getUserFamilyId(auth.userId)
  if (!familyId) return res.status(400).json({ error: 'Aucune famille trouvée.' })

  // GET — check payment status for the family
  if (req.method === 'GET') {
    const purchase = await db
      .select()
      .from(schema.dossierPurchases)
      .where(eq(schema.dossierPurchases.familyId, familyId))
      .limit(1)

    const isPaid = purchase.length > 0 && purchase[0].status === 'paid'

    return res.status(200).json({
      isPaid,
      purchase: purchase[0] || null,
      priceCents: DOSSIER_PRICE_CENTS,
      priceDisplay: DOSSIER_PRICE_DISPLAY,
      stripeConfigured: Boolean(stripe),
    })
  }

  // POST — create a payment intent
  if (req.method === 'POST') {
    if (!(await canEditFamily(auth.userId, familyId))) {
      return res.status(403).json({ error: 'Accès en lecture seule.' })
    }

    // Check if already paid
    const existing = await db
      .select()
      .from(schema.dossierPurchases)
      .where(eq(schema.dossierPurchases.familyId, familyId))
      .limit(1)

    if (existing.length > 0 && existing[0].status === 'paid') {
      return res.status(400).json({ error: 'Le dossier est déjà payé pour cette famille.' })
    }

    try {
      let clientSecret: string
      let paymentIntentId: string

      if (stripe) {
        // Real Stripe integration
        const paymentIntent = await stripe.paymentIntents.create({
          amount: DOSSIER_PRICE_CENTS,
          currency: 'eur',
          metadata: {
            familyId,
            userId: auth.userId,
            product: 'dossier_complet',
          },
          automatic_payment_methods: { enabled: true },
        })
        clientSecret = paymentIntent.client_secret!
        paymentIntentId = paymentIntent.id
      } else {
        // Simulated mode: create a fake payment intent that's immediately paid
        paymentIntentId = `sim_${Math.random().toString(36).slice(2)}`
        clientSecret = `sim_${paymentIntentId}_secret`

        // Record the purchase as paid immediately (simulated)
        await db.insert(schema.dossierPurchases).values({
          familyId,
          userId: auth.userId,
          stripePaymentIntentId: paymentIntentId,
          amountCents: DOSSIER_PRICE_CENTS,
          currency: 'eur',
          status: 'paid',
          paidAt: new Date(),
        })

        await recordFamilyActivity(familyId, auth.userId, 'created', 'dossier_purchase', paymentIntentId)
      }

      // Record pending purchase (for real Stripe, webhook will mark as paid)
      if (!stripe) {
        // Already inserted as paid above
      } else {
        await db.insert(schema.dossierPurchases).values({
          familyId,
          userId: auth.userId,
          stripePaymentIntentId: paymentIntentId,
          amountCents: DOSSIER_PRICE_CENTS,
          currency: 'eur',
          status: 'pending',
        })
      }

      return res.status(200).json({
        clientSecret,
        paymentIntentId,
        amountCents: DOSSIER_PRICE_CENTS,
        currency: 'eur',
        simulated: !stripe,
      })
    } catch (err) {
      console.error('Payment intent creation error:', err)
      return res.status(500).json({ error: 'Impossible de créer le paiement.' })
    }
  }

  return res.status(405).json({ error: 'Méthode non autorisée.' })
}

async function markPaymentPaid(paymentIntentId: string) {
  await db
    .update(schema.dossierPurchases)
    .set({ status: 'paid', paidAt: new Date(), updatedAt: new Date() })
    .where(eq(schema.dossierPurchases.stripePaymentIntentId, paymentIntentId))
}

async function markPaymentFailed(paymentIntentId: string) {
  await db
    .update(schema.dossierPurchases)
    .set({ status: 'failed', updatedAt: new Date() })
    .where(eq(schema.dossierPurchases.stripePaymentIntentId, paymentIntentId))
}
