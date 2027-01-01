/**
 * API client for Transmission backend.
 */

import type { HeirType, PriorDonation } from './tax-engine'

const API_BASE = import.meta.env.VITE_API_URL || '/api'

function getToken(): string | null {
  return localStorage.getItem('transmission_token')
}

export function setToken(token: string) {
  localStorage.setItem('transmission_token', token)
}

export function clearToken() {
  localStorage.removeItem('transmission_token')
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers as Record<string, string> || {}),
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers })
  const data = await res.json()

  if (!res.ok) {
    throw new Error(data.error || `Erreur ${res.status}`)
  }

  return data as T
}

// ── Auth ──────────────────────────────────────────────

export interface AuthResponse {
  token: string
  user: { id: string; name: string; email: string; role: string; authProvider?: 'auth0' | 'password' }
  familyId: string | null
  familyRole: 'owner' | 'editor' | 'member' | null
}

export const auth = {
  me: () => request<{ user: AuthResponse['user']; family: { id: string; name: string } | null; familyRole: AuthResponse['familyRole'] }>('/auth'),

  deleteAccount: (data: { confirmationEmail: string; password?: string; idToken?: string }) =>
    request<{ success: boolean }>('/auth', { method: 'DELETE', body: JSON.stringify(data) }),

  transferOwnership: (data: { targetUserId: string; password?: string; idToken?: string }) =>
    request<{ success: boolean }>('/auth?action=transfer-ownership', { method: 'POST', body: JSON.stringify(data) }),

  exportData: () => request<Record<string, unknown>>('/auth?action=export'),

  auth0Login: (idToken: string) =>
    request<AuthResponse>('/auth?action=auth0-login', { method: 'POST', body: JSON.stringify({ idToken }) }),
}

export interface FamilyActivityEvent {
  id: string
  action: 'created' | 'updated' | 'deleted' | 'accepted' | 'declined' | 'cancelled' | string
  entityType: 'asset' | 'canvas_answer' | 'checklist_item' | 'document' | 'family_member' | 'invitation' | string
  entityId: string | null
  createdAt: string
  actorName: string
}

export const activity = {
  list: () => request<FamilyActivityEvent[]>('/family?section=activity'),
}

// ── Assets ────────────────────────────────────────────

export interface Asset {
  id: string
  familyId: string
  category: string
  label: string
  value: string
  notes: string | null
  createdAt: string
  updatedAt: string
}

export const assets = {
  list: () => request<Asset[]>('/assets'),
  create: (data: { category: string; label: string; value: number; notes?: string }) =>
    request<Asset>('/assets', { method: 'POST', body: JSON.stringify(data) }),
  update: (data: { id: string; category?: string; label?: string; value?: number; notes?: string }) =>
    request<Asset>('/assets', { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: string) =>
    request<{ success: boolean }>('/assets', { method: 'DELETE', body: JSON.stringify({ id }) }),
}

// ── Canvas ────────────────────────────────────────────

export interface CanvasAnswer {
  id: string
  sectionId: string
  questionId: string
  answer: string
  createdAt: string
  updatedAt: string
  answerActorName?: string | null
  agreementStatus?: CanvasAgreementStatus
  agreementActorName?: string | null
  agreementAt?: string | null
}

export interface CanvasResponse {
  id: string
  sectionId: string
  questionId: string
  answer: string
  respondentUserId: string | null
  respondentName: string
  createdAt: string
  updatedAt: string
}

export interface CanvasParticipant {
  userId: string
  name: string
}

export type CanvasAgreementStatus = 'not_reviewed' | 'needs_discussion' | 'agreed'

export const canvas = {
  list: () => request<CanvasAnswer[]>('/canvas'),
  save: (data: { sectionId: string; questionId: string; answer: string }) =>
    request<CanvasAnswer>('/canvas', { method: 'POST', body: JSON.stringify(data) }),
  setAgreement: (answerId: string, expectedUpdatedAt: string, status: CanvasAgreementStatus) =>
    request<{ status: CanvasAgreementStatus; actorName: string; createdAt: string }>('/canvas', {
      method: 'PATCH',
      body: JSON.stringify({ answerId, expectedUpdatedAt, status }),
    }),
  listResponses: () => request<CanvasResponse[]>('/canvas/responses'),
  listParticipants: () => request<CanvasParticipant[]>('/family?section=canvas-participants'),
  saveResponse: (data: { sectionId: string; questionId: string; answer: string }) =>
    request<CanvasResponse>('/canvas/responses', { method: 'POST', body: JSON.stringify(data) }),
  deleteResponse: (questionId: string) =>
    request<{ success: boolean }>('/canvas/responses', { method: 'DELETE', body: JSON.stringify({ questionId }) }),
}

// ── Chat ──────────────────────────────────────────────

export interface Conversation {
  id: string
  title: string
  createdAt: string
  updatedAt: string
}

export interface ConversationFull extends Conversation {
  messages: Array<{ role: 'user' | 'assistant'; content: string; timestamp: string }>
}

export interface ChatResponse {
  reply: string
  model: string
  conversationId: string
}

export const chat = {
  list: () => request<Conversation[]>('/chat'),
  get: (id: string) => request<ConversationFull>(`/chat?id=${id}`),
  send: (message: string, conversationId?: string, includeFamilyContext = false) =>
    request<ChatResponse>('/chat', {
      method: 'POST',
      body: JSON.stringify({ message, conversationId, includeFamilyContext }),
    }),
  delete: (id: string) =>
    request<{ success: boolean }>('/chat', { method: 'DELETE', body: JSON.stringify({ id }) }),
}

// ── Admin ─────────────────────────────────────────────

export interface LlmConfig {
  model: string
  temperature: number
  systemPrompt: string
}

export interface AdminUser {
  id: string
  email: string
  name: string
  role: string
  blocked: boolean
  createdAt: string
}

export const admin = {
  getLlmConfig: () => request<LlmConfig>('/admin?section=llm'),
  setLlmConfig: (config: Partial<LlmConfig>) =>
    request<{ success: boolean; config: LlmConfig }>('/admin?section=llm', { method: 'POST', body: JSON.stringify(config) }),
  getUsers: () => request<AdminUser[]>('/admin?section=users'),
  updateUser: (userId: string, data: { role?: string; blocked?: boolean }) =>
    request<AdminUser>('/admin?section=users', { method: 'PATCH', body: JSON.stringify({ userId, ...data }) }),
}

// ── Family Members ────────────────────────────────────

export interface FamilyMember {
  id: string
  familyId: string
  name: string
  relationship: string
  birthYear: number | null
  notes: string | null
  parentId: string | null
  createdAt: string
}

export const family = {
  listMembers: () => request<FamilyMember[]>('/family'),
  getReferencePerson: () => request<{ name: string; needsReview: boolean }>('/family?section=reference-person'),
  updateReferencePersonName: (name: string) => request<{ name: string; needsReview: boolean }>('/family?section=reference-person', { method: 'PATCH', body: JSON.stringify({ action: 'update-name', name }) }),
  confirmReferenceReview: () => request<{ success: boolean }>('/family?section=reference-person', { method: 'PATCH', body: JSON.stringify({ action: 'confirm-review' }) }),
  listAccessMembers: () => request<{ userId: string; name: string; email: string; role: string }[]>('/family?section=access'),
  addMember: (data: { name: string; relationship: string; birthYear?: number; notes?: string; parentId?: string }) =>
    request<FamilyMember>('/family', { method: 'POST', body: JSON.stringify(data) }),
  updateMember: (data: { id: string; name?: string; relationship?: string; birthYear?: number; notes?: string; parentId?: string }) =>
    request<FamilyMember>('/family', { method: 'PUT', body: JSON.stringify(data) }),
  deleteMember: (id: string) =>
    request<{ success: boolean }>('/family', { method: 'DELETE', body: JSON.stringify({ id }) }),
}

// ── Invitations ───────────────────────────────────────

export interface Invitation {
  id: string
  familyId: string
  invitedBy: string
  inviteeEmail: string
  role: string
  status: string
  createdAt: string
  familyName?: string | null
  inviterName?: string | null
}

export interface CreatedInvitation extends Invitation {
  emailSent: boolean
}

export const invitations = {
  list: (params: { invitationId?: string } = {}) => {
    const query = new URLSearchParams({ section: 'invitations' })
    if (params.invitationId) query.set('invitation', params.invitationId)
    return request<{ sent: Invitation[]; received: Invitation[]; canInvite: boolean; linkedInvitationId: string | null }>(`/family?${query}`)
  },
  create: (email: string, role?: string) =>
    request<CreatedInvitation>('/family?section=invitations', { method: 'POST', body: JSON.stringify({ email, role }) }),
  resend: (invitationId: string) =>
    request<{ success: boolean }>('/family?section=invitations&action=resend', { method: 'POST', body: JSON.stringify({ invitationId }) }),
  accept: (invitationId: string, proof: { token?: string; idToken?: string } = {}) =>
    request<{ success: boolean }>('/family?section=invitations&action=accept', {
      method: 'POST',
      body: JSON.stringify({ invitationId, ...proof }),
    }),
  decline: (invitationId: string, proof: { token?: string; idToken?: string } = {}) =>
    request<Invitation>('/family?section=invitations', {
      method: 'PATCH',
      body: JSON.stringify({ invitationId, action: 'decline', ...proof }),
    }),
  cancel: (invitationId: string) =>
    request<Invitation>('/family?section=invitations', {
      method: 'PATCH',
      body: JSON.stringify({ invitationId, action: 'cancel' }),
    }),
}

// ── Notifications ─────────────────────────────────────

export interface Notification {
  id: string
  userId: string
  type: string
  title: string
  message: string
  isRead: boolean
  linkTo: string | null
  createdAt: string
}

export const notifications = {
  list: () => request<Notification[]>('/notifications'),
  unreadCount: () => request<{ count: number }>('/notifications?unread=1'),
  markRead: (id: string) =>
    request<Notification>('/notifications', { method: 'PATCH', body: JSON.stringify({ id }) }),
  markAllRead: () =>
    request<{ success: boolean }>('/notifications', { method: 'PATCH', body: JSON.stringify({ markAll: true }) }),
  delete: (id: string) =>
    request<{ success: boolean }>('/notifications', { method: 'DELETE', body: JSON.stringify({ id }) }),
}

// ── Documents ─────────────────────────────────────────

export interface Document {
  id: string
  familyId: string
  name: string
  category: string
  status: string
  notes: string | null
  fileName: string | null
  fileType: string | null
  fileSize: number | null
  createdAt: string
  updatedAt: string
}

export const documents = {
  list: () => request<Document[]>('/documents'),
  create: (data: { name: string; category: string; status?: string; notes?: string; fileName?: string; fileType?: string; fileSize?: number; fileData?: string }) =>
    request<Document>('/documents', { method: 'POST', body: JSON.stringify(data) }),
  update: (data: { id: string; name?: string; category?: string; status?: string; notes?: string; fileName?: string; fileType?: string; fileSize?: number; fileData?: string }) =>
    request<Document>('/documents', { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: string) =>
    request<{ success: boolean }>('/documents', { method: 'DELETE', body: JSON.stringify({ id }) }),
  download: (id: string) =>
    request<{ fileName: string; fileType: string; fileData: string }>(`/documents?download=${id}`),
}

// ── Checklist ─────────────────────────────────────────

export interface ChecklistItem {
  id: string
  familyId: string
  title: string
  description: string | null
  category: string
  isCompleted: boolean
  isDefault: boolean
  sortOrder: number
  completedAt: string | null
  createdAt: string
}

export const checklist = {
  list: () => request<ChecklistItem[]>('/checklist'),
  create: (data: { title: string; category: string; description?: string }) =>
    request<ChecklistItem>('/checklist', { method: 'POST', body: JSON.stringify(data) }),
  toggle: (id: string, isCompleted: boolean) =>
    request<ChecklistItem>('/checklist', { method: 'PATCH', body: JSON.stringify({ id, isCompleted }) }),
  delete: (id: string) =>
    request<{ success: boolean }>('/checklist', { method: 'DELETE', body: JSON.stringify({ id }) }),
}

// ── Échéancier fiscal ─────────────────────────────────────────

export interface EcheancierDeclaration {
  id: string
  familyId: string
  dateDece: string
  dateDeclarationLimite: string
  status: 'en_cours' | 'declaree' | 'en_retard'
  declareeAt: string | null
  declareeBy: string | null
  createdBy: string | null
  createdAt: string
  updatedAt: string
}

export interface EcheancierReminder {
  id: string
  declarationId: string
  familyMemberId: string | null
  title: string
  description: string | null
  dueAt: string | null
  isCompleted: boolean
  completedAt: string | null
  completedBy: string | null
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export interface EcheancierData {
  declaration: EcheancierDeclaration | null
  reminders: EcheancierReminder[]
}

export const echeancier = {
  list: () => request<EcheancierData>('/echeancier'),
  create: (data: { dateDece: string }) =>
    request<EcheancierData>('/echeancier', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: { status?: 'en_cours' | 'declaree' | 'en_retard'; dateDece?: string; reminders?: EcheancierReminder[] }) =>
    request<EcheancierData>(`/echeancier?id=${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: string) =>
    request<{ success: boolean }>(`/echeancier?id=${id}`, { method: 'DELETE' }),
}

// ── Blog ──────────────────────────────────────────────

export interface BlogArticle {
  id: string
  slug: string
  title: string
  summary: string
  category: string
  published: boolean
  authorName: string
  createdAt: string
}

export interface BlogArticleFull extends BlogArticle {
  content: string
  updatedAt: string
}

export const blog = {
  list: () => request<BlogArticle[]>('/blog'),
  listAll: () => request<BlogArticle[]>('/blog?all=true'),
  get: (slug: string) => request<BlogArticleFull>(`/blog?slug=${encodeURIComponent(slug)}`),
  create: (data: { title: string; slug: string; summary: string; content: string; category: string; published?: boolean; authorName?: string }) =>
    request<BlogArticleFull>('/blog', { method: 'POST', body: JSON.stringify(data) }),
  update: (data: { id: string; title?: string; slug?: string; summary?: string; content?: string; category?: string; published?: boolean; authorName?: string }) =>
    request<BlogArticleFull>('/blog', { method: 'PUT', body: JSON.stringify(data) }),
  delete: (id: string) =>
    request<{ success: boolean }>('/blog', { method: 'DELETE', body: JSON.stringify({ id }) }),
}

// ── Export ─────────────────────────────────────────────

export interface DossierExport {
  user: { name: string; email: string }
  family: { id: string; name: string; referencePersonName: string; referencePersonNeedsReview: boolean }
  patrimoine: { assets: Asset[]; total: number; totalActif: number; totalPassif: number }
  familyMembers: { id: string; name: string; relationship: string; birthYear: number | null }[]
  canvas: CanvasAnswer[]
  canvasResponses: CanvasResponse[]
  checklist: { items: ChecklistItem[]; completed: number; total: number; progress: number }
  documents: { items: Document[]; obtained: number; total: number }
  generatedAt: string
}

export interface SavedDossierScenarioSnapshot {
  version: 1
  dateReference: string
  referencePersonName?: string
  referencePersonNeedsReview?: boolean
  taxRulesVerifiedAt?: string
  patrimoineNet: number
  assumptions: {
    conjointOption: 'pleine_propriete'
    conjointAge: 65
    allChildrenCommon: false
  }
  members: { id: string; name: string; relationship: string }[]
  beneficiaries: { id: string; name: string; relationship: string }[]
  childHistoriesByMember: Record<string, PriorDonation[]>
  childDisabilityByMember: Record<string, boolean>
  includedOtherHeirIds: string[]
  otherHeirHistoriesByMember: Record<string, PriorDonation[]>
  otherHeirDisabilityByMember: Record<string, boolean>
  otherHeirExemptionByMember: Record<string, 'oui' | 'non' | 'incertain'>
  result: {
    totalDroits: number
    heirs: { type: HeirType; label: string; partBrute: number; droitsTotal: number }[]
  }
}

export interface SavedDossierScenario {
  id: string
  name: string
  snapshot: SavedDossierScenarioSnapshot
  createdAt: string
  createdByName: string | null
}

export const exportApi = {
  getDossier: () => request<DossierExport>('/export/dossier'),
  listScenarios: () => request<SavedDossierScenario[]>('/export/dossier?scenarios=1'),
  saveScenario: (data: { name: string; snapshot: SavedDossierScenarioSnapshot }) =>
    request<SavedDossierScenario>('/export/dossier?scenarios=1', { method: 'POST', body: JSON.stringify(data) }),
  deleteScenario: (id: string) =>
    request<{ success: boolean }>('/export/dossier?scenarios=1', { method: 'DELETE', body: JSON.stringify({ id }) }),
}

// ── Dossier share links (notary-facing) ───────────────────────

export interface DossierShareLink {
  id: string
  familyId: string
  token: string
  title: string | null
  expiresAt: string | null
  accessCount: number
  lastAccessedAt: string | null
  createdBy: string | null
  createdAt: string
  updatedAt: string
}

export interface DossierShareData {
  share: {
    id: string
    title: string | null
    createdAt: string
    expiresAt: string | null
    accessCount: number
  }
  data: {
    family: { id: string; name: string; referencePersonNeedsReview: boolean; createdAt: string; updatedAt: string }
    members: Array<{ id: string; name: string; relationship: string; birthYear: number | null; notes: string | null; parentId: string | null; createdAt: string }>
    assets: Array<{ id: string; familyId: string; name: string; category: string; status: string; notes: string | null; fileName: string | null; fileType: string | null; fileSize: number | null; uploadedBy: string | null; createdAt: string; updatedAt: string }>
    documents: Array<{ id: string; familyId: string; name: string; category: string; status: string; notes: string | null; fileName: string | null; fileType: string | null; fileSize: number | null; uploadedBy: string | null; createdAt: string; updatedAt: string }>
    checklistItems: Array<{ id: string; familyId: string; title: string; description: string | null; category: string; isCompleted: boolean; isDefault: boolean; sortOrder: number; completedAt: string | null; completedBy: string | null; createdAt: string; updatedAt: string }>
    successionScenarios: Array<{ id: string; familyId: string; createdBy: string | null; name: string; snapshot: unknown; createdAt: string }>
    echeancier: { id: string; familyId: string; dateDece: string; dateDeclarationLimite: string; status: string; declareeAt: string | null; declareeBy: string | null; createdBy: string | null; createdAt: string; updatedAt: string } | null
    echeancierReminders: Array<{ id: string; declarationId: string; familyMemberId: string | null; title: string; description: string | null; dueAt: string | null; isCompleted: boolean; completedAt: string | null; completedBy: string | null; sortOrder: number; createdAt: string; updatedAt: string }>
    generatedAt: string
  }
}

export const dossierShare = {
  list: () => request<DossierShareLink[]>('/dossier-share'),
  create: (data: { title?: string; expiresAt?: string }) =>
    request<{ id: string; token: string; title: string | null; url: string; expiresAt: string | null }>('/dossier-share', { method: 'POST', body: JSON.stringify(data) }),
  revoke: (id: string) =>
    request<{ success: boolean }>(`/dossier-share?id=${id}`, { method: 'DELETE' }),
  fetchPublic: (token: string) =>
    request<DossierShareData>(`/dossier-share?token=${encodeURIComponent(token)}`),
}

// ── Dossier payment (one-shot purchase) ───────────────────────

export interface DossierPaymentStatus {
  isPaid: boolean
  purchase: {
    id: string
    familyId: string
    userId: string
    stripePaymentIntentId: string
    amountCents: number
    currency: string
    status: 'pending' | 'paid' | 'failed' | 'refunded'
    paidAt: string | null
    createdAt: string
    updatedAt: string
  } | null
  priceCents: number
  priceDisplay: string
  stripeConfigured: boolean
}

export interface DossierPaymentIntent {
  clientSecret: string
  paymentIntentId: string
  amountCents: number
  currency: string
  simulated: boolean
}

export const dossierPayment = {
  status: () => request<DossierPaymentStatus>('/dossier-payment'),
  createIntent: () =>
    request<DossierPaymentIntent>('/dossier-payment', { method: 'POST' }),
}

// ── Frise de transmission (dons manuels ordinaires) ───────────

export interface TransmissionGiftRecord {
  id: string
  familyId: string
  beneficiaryName: string
  giftDate: string
  montant: number
  droitsPayes: number
  createdBy: string | null
  createdAt: string
  updatedAt: string
}

export interface TransmissionGiftInput {
  beneficiaryName: string
  giftDate: string
  montant: number
  droitsPayes?: number
}

export const friseTransmission = {
  list: () => request<{ gifts: TransmissionGiftRecord[] }>('/frise-transmission'),
  create: (data: TransmissionGiftInput) =>
    request<{ gift: TransmissionGiftRecord }>('/frise-transmission', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: Partial<TransmissionGiftInput>) =>
    request<{ gift: TransmissionGiftRecord }>(`/frise-transmission?id=${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  delete: (id: string) =>
    request<{ success: boolean }>(`/frise-transmission?id=${encodeURIComponent(id)}`, { method: 'DELETE' }),
}
