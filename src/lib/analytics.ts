/**
 * Privacy-friendly analytics for Transmission.
 *
 * Sends event-only hits (no personal data, no cookies) to:
 *   - Plausible (`window.plausible`)
 *   - Umami (`window.umami`)
 *
 * Falls back to console.log in development so events are visible
 * without any third-party script installed.
 *
 * Events tracked by the product:
 *   - simulator_start      user opens the simulator
 *   - simulator_complete   user computes a result (montant + heirs)
 *   - signup               user creates an account
 *   - invite_sent          user sends a family invitation
 */

type AnalyticsEvent =
  | { name: 'simulator_start'; properties?: Record<string, unknown> }
  | { name: 'simulator_complete'; properties?: Record<string, unknown> }
  | { name: 'signup'; properties?: Record<string, unknown> }
  | { name: 'invite_sent'; properties?: Record<string, unknown> }
  | { name: 'echeancier_created'; properties?: Record<string, unknown> }
  | { name: 'echeancier_updated'; properties?: Record<string, unknown> }
  | { name: 'echeancier_declared'; properties?: Record<string, unknown> }
  | { name: 'echeancier_reminder_completed'; properties?: Record<string, unknown> }
  | { name: 'frise_gift_saved'; properties?: Record<string, unknown> }
  | { name: 'frise_simulated'; properties?: Record<string, unknown> }
  | { name: 'comparator_simulated'; properties?: Record<string, unknown> }
  | { name: 'notary_appointment_opened'; properties?: Record<string, unknown> }
  | { name: 'notary_appointment_exported'; properties?: Record<string, unknown> }

let enabled = false
const queue: AnalyticsEvent[] = []

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof window.document !== 'undefined'
}

function plausibleAvailable(): boolean {
  return isBrowser() && typeof (window as Window & { plausible?: (event: string, props?: Record<string, unknown>) => void }).plausible === 'function'
}

function umamiAvailable(): boolean {
  return (
    isBrowser() &&
    typeof (window as Window & { umami?: (event: string, data?: Record<string, unknown>) => void }).umami === 'function'
  )
}

function sendToProviders(event: AnalyticsEvent): void {
  const { name, properties } = event

  if (plausibleAvailable()) {
    ;(window as Window & { plausible?: (event: string, props?: Record<string, unknown>) => void }).plausible!(name, { props: properties })
  }
  if (umamiAvailable()) {
    ;(window as Window & { umami?: (event: string, data?: Record<string, unknown>) => void }).umami!(name, properties)
  }

  if (import.meta.env.DEV && !plausibleAvailable() && !umamiAvailable()) {
    console.log('[analytics]', name, properties || '')
  }
}

function flushQueue(): void {
  if (!enabled) return
  while (queue.length > 0) {
    sendToProviders(queue.shift() as AnalyticsEvent)
  }
}

/** Initialize analytics. Call once at app root. */
export function initAnalytics(opts?: { enabled?: boolean }): void {
  enabled = opts?.enabled !== false
  flushQueue()
}

/** Track an event. Safe to call before initAnalytics — events are queued. */
export function track(event: AnalyticsEvent): void {
  if (!enabled) {
    queue.push(event)
    return
  }
  sendToProviders(event)
}

/** Convenience helpers for the product's canonical events. */
export const analytics = {
  simulatorStart: (properties?: Record<string, unknown>) =>
    track({ name: 'simulator_start', properties }),
  simulatorComplete: (properties?: Record<string, unknown>) =>
    track({ name: 'simulator_complete', properties }),
  signup: (properties?: Record<string, unknown>) => track({ name: 'signup', properties }),
  inviteSent: (properties?: Record<string, unknown>) => track({ name: 'invite_sent', properties }),
  echeancierCreated: (properties?: Record<string, unknown>) =>
    track({ name: 'echeancier_created', properties }),
  echeancierUpdated: (properties?: Record<string, unknown>) =>
    track({ name: 'echeancier_updated', properties }),
  echeancierDeclared: (properties?: Record<string, unknown>) =>
    track({ name: 'echeancier_declared', properties }),
  echeancierReminderCompleted: (properties?: Record<string, unknown>) =>
    track({ name: 'echeancier_reminder_completed', properties }),
  friseGiftSaved: (properties?: Record<string, unknown>) =>
    track({ name: 'frise_gift_saved', properties }),
  friseSimulated: (properties?: Record<string, unknown>) =>
    track({ name: 'frise_simulated', properties }),
  comparatorSimulated: (properties?: Record<string, unknown>) =>
    track({ name: 'comparator_simulated', properties }),
  notaryAppointmentOpened: (properties?: Record<string, unknown>) =>
    track({ name: 'notary_appointment_opened', properties }),
  notaryAppointmentExported: (properties?: Record<string, unknown>) =>
    track({ name: 'notary_appointment_exported', properties }),
}
