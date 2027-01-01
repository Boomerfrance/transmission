import { describe, expect, it } from 'vitest'
import {
  buildNotaryBrief,
  buildNotaryQuestions,
  createDefaultAppointmentState,
  getAppointmentReadiness,
  getSuggestedNotaryQuestions,
  NOTARY_APPOINTMENT_DISCLAIMER,
  parseNotaryAppointmentState,
  type NotaryAppointmentState,
  type NotaryDossierData,
} from '../../src/lib/notary-appointment.js'

const emptyDossier: NotaryDossierData = {
  family: {
    id: 'family-1',
    name: 'Famille Martin',
    referencePersonName: 'Camille Martin',
    referencePersonNeedsReview: false,
  },
  patrimoine: { assets: [], total: 0, totalActif: 0, totalPassif: 0 },
  familyMembers: [],
  canvas: [],
  canvasResponses: [],
  checklist: { items: [], completed: 0, total: 0, progress: 0 },
  documents: { items: [], obtained: 0, total: 0 },
}

const richDossier: NotaryDossierData = {
  family: {
    id: 'family-1',
    name: 'Famille Martin',
    referencePersonName: 'Camille Martin',
    referencePersonNeedsReview: true,
  },
  patrimoine: {
    assets: [
      { id: 'a1', category: 'immobilier', label: 'Résidence principale', value: '450000' },
      { id: 'a2', category: 'financier', label: 'Assurance-vie Generali', value: '120000' },
      { id: 'a3', category: 'professionnel', label: 'Parts SARL Martin', value: '80000' },
      { id: 'a4', category: 'dette', label: 'Prêt immobilier', value: '90000' },
    ],
    total: 560000,
    totalActif: 650000,
    totalPassif: 90000,
  },
  familyMembers: [
    { id: 'm1', name: 'Claire Martin', relationship: 'fille', birthYear: 1990 },
    { id: 'm2', name: 'Lucas Martin', relationship: 'fils', birthYear: 1994 },
    { id: 'm3', name: 'Paul Bernard', relationship: 'cousin', birthYear: 1985 },
  ],
  canvas: [
    { sectionId: 'values', questionId: 'core_values', answer: 'Solidarité', agreementStatus: 'needs_discussion' },
    { sectionId: 'protection', questionId: 'existing_donations', answer: 'Oui, des donations simples', agreementStatus: 'agreed' },
    { sectionId: 'family', questionId: 'special_situations', answer: 'Enfant à l’étranger', agreementStatus: 'agreed' },
    { sectionId: 'housing', questionId: 'main_residence', answer: "Oui, c'est prioritaire", agreementStatus: 'agreed' },
    { sectionId: 'protection', questionId: 'protection_priority', answer: 'Un enfant en particulier', agreementStatus: 'agreed' },
  ],
  canvasResponses: [
    { sectionId: 'values', questionId: 'core_values', answer: 'Prudence financière' },
  ],
  checklist: {
    items: [{ isCompleted: true }, { isCompleted: false }],
    completed: 1,
    total: 2,
    progress: 50,
  },
  documents: {
    items: [
      { id: 'd1', name: 'Livret de famille', category: 'identite', status: 'obtenu' },
      { id: 'd2', name: 'Titre de propriété', category: 'patrimoine', status: 'a_fournir' },
      { id: 'd3', name: 'Acte ancien', category: 'juridique', status: 'non_concerne' },
    ],
    obtained: 1,
    total: 3,
  },
}

describe('notary appointment preparation', () => {
  it('derives suggested questions from the dossier with stable ids and reasons', () => {
    const questions = getSuggestedNotaryQuestions(richDossier)

    expect(questions.map((question) => question.id)).toEqual([
      'reference-review',
      'canvas-discussion',
      'canvas-differences',
      'prior-gifts',
      'special-situation',
      'main-residence',
      'protect-one-child',
      'real-estate',
      'life-insurance',
      'business-assets',
      'unclassified-family',
      'pending-documents',
    ])
    expect(questions[0].text).toContain('Camille Martin')
    expect(questions[1].text).toContain('1 point Canvas marqué « à discuter »')
    expect(questions[1].reason).toContain('Valeurs familiales')
    expect(questions[2].reason).toContain('Valeurs familiales')
    expect(questions[10].reason).toContain('Paul Bernard (cousin)')
    expect(questions[11].text).toContain('Titre de propriété')
    expect(questions[11].text).not.toContain('Acte ancien')
    expect(buildNotaryQuestions(richDossier)).toEqual(questions.map((question) => question.text))
  })

  it('falls back to a general question when the dossier has no specific signal', () => {
    const questions = getSuggestedNotaryQuestions(emptyDossier)
    expect(questions).toHaveLength(1)
    expect(questions[0].id).toBe('general')
    expect(questions[0].category).toBe('organisation')
  })

  it('reports missing, attention and ready readiness checks', () => {
    const empty = getAppointmentReadiness(emptyDossier)
    expect(empty.map((item) => [item.id, item.status])).toEqual([
      ['family', 'missing'],
      ['patrimoine', 'missing'],
      ['documents', 'missing'],
      ['canvas', 'missing'],
      ['checklist', 'missing'],
    ])

    const rich = getAppointmentReadiness(richDossier)
    expect(rich.map((item) => [item.id, item.status])).toEqual([
      ['family', 'attention'],
      ['patrimoine', 'ready'],
      ['documents', 'attention'],
      ['canvas', 'attention'],
      ['checklist', 'attention'],
    ])
    expect(rich[1].detail).toContain('560')
    expect(rich[2].detail).toContain('1 pièce à réunir ou demander')
    expect(rich[3].detail).toContain('points de vue différents')
  })

  it('builds default selections from suggestions and tracked documents', () => {
    const state = createDefaultAppointmentState(richDossier)
    expect(state.goal).toBe('options')
    expect(state.selectedQuestionIds).toHaveLength(12)
    expect(state.documentsToBringIds).toEqual(['d1', 'd2'])
    expect(state.questionNotes).toEqual({})
  })

  it('round-trips a saved appointment and rejects malformed storage', () => {
    const state: NotaryAppointmentState = {
      ...createDefaultAppointmentState(richDossier),
      date: '2027-03-14',
      time: '14:30',
      notaryName: 'Me Durand',
      goal: 'donation',
      customQuestions: [{ id: 'custom-1', text: 'Quel est l’impact de la vente ?' }],
      questionNotes: { 'real-estate': 'Apporter les titres' },
      voicedQuestionIds: ['real-estate'],
      decisions: 'Conserver la maison',
      updatedAt: '2027-03-01T10:00:00.000Z',
    }

    expect(parseNotaryAppointmentState(JSON.stringify(state))).toEqual(state)
    expect(parseNotaryAppointmentState('not json')).toBeNull()
    expect(parseNotaryAppointmentState(JSON.stringify({ ...state, version: 2 }))).toBeNull()
    expect(parseNotaryAppointmentState(JSON.stringify({ ...state, goal: 'optimiser' }))).toBeNull()
    expect(parseNotaryAppointmentState(JSON.stringify({ ...state, date: '2027-02-30' }))).toBeNull()
    expect(parseNotaryAppointmentState(JSON.stringify({ ...state, time: '25:00' }))).toBeNull()
    expect(parseNotaryAppointmentState(JSON.stringify({ ...state, questionNotes: { a: 1 } }))).toBeNull()
    expect(parseNotaryAppointmentState(JSON.stringify({
      ...state,
      customQuestions: [{ id: 'custom-1', text: '   ' }],
    }))).toBeNull()
  })

  it('composes a brief with selected questions, notes, documents and stats', () => {
    const state: NotaryAppointmentState = {
      ...createDefaultAppointmentState(richDossier),
      date: '2027-03-14',
      time: '14:30',
      notaryName: ' Me Durand ',
      place: 'Lyon',
      participants: 'Camille et Claire',
      goal: 'autre',
      customGoal: 'Clarifier la maison de famille',
      selectedQuestionIds: ['real-estate'],
      customQuestions: [{ id: 'custom-1', text: 'Quel est l’impact de la vente ?' }],
      questionNotes: {
        'real-estate': ' Apporter les titres ',
        'custom-1': 'Note personnelle',
      },
      voicedQuestionIds: ['real-estate'],
      documentsToBringIds: ['d1', 'd2'],
      decisions: 'Conserver la maison',
      nextSteps: 'Envoyer les titres',
      nextAppointmentDate: '2027-04-02',
    }

    const brief = buildNotaryBrief(richDossier, state, new Date('2027-03-01T10:00:00.000Z'))

    expect(brief.familyName).toBe('Famille Martin')
    expect(brief.generatedAt).toBe('2027-03-01T10:00:00.000Z')
    expect(brief.dateLabel).toContain('14 mars 2027')
    expect(brief.timeLabel).toBe('14:30')
    expect(brief.notaryName).toBe('Me Durand')
    expect(brief.goalLabel).toBe('Clarifier la maison de famille')
    expect(brief.nextAppointmentLabel).toContain('2 avril 2027')
    expect(brief.familyReference).toBe('Camille Martin')
    expect(brief.familyMembers.map((member) => member.relationshipLabel)).toEqual(['Fille', 'Fils', 'Cousin'])
    expect(brief.patrimoine.total).toBe(560000)
    expect(brief.patrimoine.assets).toHaveLength(4)
    expect(brief.patrimoine.assets[3]).toMatchObject({ name: 'Prêt immobilier', isDebt: true, value: 90000 })

    expect(brief.questions.map((question) => question.id)).toEqual(['real-estate', 'custom-1'])
    expect(brief.questions[0]).toMatchObject({
      asked: true,
      custom: false,
      notes: 'Apporter les titres',
      categoryLabel: 'Patrimoine',
    })
    expect(brief.questions[1]).toMatchObject({
      asked: false,
      custom: true,
      notes: 'Note personnelle',
      categoryLabel: null,
    })

    expect(brief.documents.map((document) => document.id)).toEqual(['d1', 'd2'])
    expect(brief.documents[0]).toMatchObject({ statusLabel: 'Obtenu', ready: true })
    expect(brief.documents[1]).toMatchObject({ statusLabel: 'À fournir', ready: false })

    expect(brief.stats).toEqual({
      readyCount: 1,
      readinessCount: 5,
      questionCount: 2,
      askedCount: 1,
      documentCount: 2,
      pendingDocumentCount: 1,
    })
    expect(brief.decisions).toBe('Conserver la maison')
    expect(brief.nextSteps).toBe('Envoyer les titres')
    expect(brief.disclaimer).toBe(NOTARY_APPOINTMENT_DISCLAIMER)
  })

  it('falls back to the generic other-goal label and omits unselected questions', () => {
    const state: NotaryAppointmentState = {
      ...createDefaultAppointmentState(emptyDossier),
      goal: 'autre',
      customGoal: '   ',
      selectedQuestionIds: [],
    }
    const brief = buildNotaryBrief(emptyDossier, state, new Date('2027-03-01T10:00:00.000Z'))
    expect(brief.goalLabel).toBe('Autre objectif')
    expect(brief.questions).toEqual([])
    expect(brief.dateLabel).toBeNull()
    expect(brief.timeLabel).toBeNull()
    expect(brief.nextAppointmentLabel).toBeNull()
    expect(brief.documents).toEqual([])
  })
})
