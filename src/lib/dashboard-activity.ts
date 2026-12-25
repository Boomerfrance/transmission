import type { FamilyActivityEvent } from './api'

export type DashboardActivityEntityType = FamilyActivityEvent['entityType']

export interface DashboardActivityContext {
  assets: ReadonlyMap<string, string>
  canvas: ReadonlyMap<string, string>
  checklist: ReadonlyMap<string, string>
  documents: ReadonlyMap<string, string>
  familyMembers: ReadonlyMap<string, string>
  invitations: ReadonlyMap<string, string>
}

export interface DashboardActivityPresentation {
  action: string
  subject: string
  route: string
}

const entityConfig: Record<string, { noun: string; route: string; names: keyof DashboardActivityContext }> = {
  asset: { noun: 'un bien', route: '/patrimoine', names: 'assets' },
  canvas_answer: { noun: 'une réponse du Canvas', route: '/canvas-familial', names: 'canvas' },
  canvas_response: { noun: 'une réponse personnelle au Canvas', route: '/canvas-familial', names: 'canvas' },
  checklist_item: { noun: 'une étape de checklist', route: '/checklist', names: 'checklist' },
  document: { noun: 'un document', route: '/documents', names: 'documents' },
  family_member: { noun: 'un membre familial', route: '/arbre-familial', names: 'familyMembers' },
  family_reference: { noun: 'la personne de référence', route: '/arbre-familial', names: 'familyMembers' },
  invitation: { noun: 'une invitation', route: '/invitations', names: 'invitations' },
}

const actionLabels: Record<string, string> = {
  created: 'a ajouté',
  updated: 'a modifié',
  deleted: 'a supprimé',
  accepted: 'a accepté',
  declined: 'a décliné',
  cancelled: 'a annulé',
  agreement_confirmed: 'a signalé un accord pour',
  agreement_needs_discussion: 'a signalé un point à discuter pour',
  agreement_reset: 'a retiré le statut de discussion pour',
  reviewed: 'a vérifié',
}

export function getDashboardActivityPresentation(
  event: FamilyActivityEvent,
  context: DashboardActivityContext,
): DashboardActivityPresentation {
  const config = entityConfig[event.entityType]
  if (!config) {
    return { action: actionLabels[event.action] || 'a mis à jour', subject: 'un élément', route: '/dashboard' }
  }

  const subject = event.entityId
    ? context[config.names].get(event.entityId) || config.noun
    : config.noun

  return {
    action: actionLabels[event.action] || 'a mis à jour',
    subject,
    route: config.route,
  }
}
