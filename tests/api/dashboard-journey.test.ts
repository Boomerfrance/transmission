import { describe, expect, it } from 'vitest'
import { getDashboardJourney } from '../../src/lib/dashboard-journey.js'

describe('dashboard preparation journey', () => {
  it('points a new workspace to the family tree first', () => {
    const journey = getDashboardJourney({
      familyCount: 0,
      assetCount: 0,
      canvasAnswered: 0,
      canvasTotal: 15,
      docsObtained: 0,
      docsTotal: 8,
      checklistDone: 0,
      checklistTotal: 10,
      estimateReviewed: false,
    })

    expect(journey.nextAction).toMatchObject({ id: 'family', route: '/arbre-familial', cta: 'Structurer ma famille' })
    expect(journey.progress).toBe(0)
  })

  it('selects the first incomplete preparation step and reports its real count', () => {
    const journey = getDashboardJourney({
      familyCount: 3,
      assetCount: 2,
      canvasAnswered: 7,
      canvasTotal: 15,
      docsObtained: 4,
      docsTotal: 8,
      checklistDone: 2,
      checklistTotal: 10,
      estimateReviewed: false,
    })

    expect(journey.nextAction).toMatchObject({
      id: 'canvas',
      detail: '7 sur 15 réponses partagées sont renseignées. Vous pouvez aussi ajouter votre point de vue séparément.',
    })
    expect(journey.completedCount).toBe(2)
    expect(journey.progress).toBe(33)
  })

  it('explains shared-answer permissions and keeps personal views optional for members', () => {
    const journey = getDashboardJourney({
      familyCount: 3,
      assetCount: 2,
      canvasAnswered: 7,
      canvasTotal: 15,
      canEditSharedCanvas: false,
      canvasPersonalAnswered: 3,
      docsObtained: 8,
      docsTotal: 8,
      checklistDone: 10,
      checklistTotal: 10,
      estimateReviewed: false,
    })

    expect(journey.nextAction).toMatchObject({
      id: 'canvas',
      cta: 'Ouvrir le Canvas',
      detail: 'La famille a renseigné 7 sur 15 réponses partagées. Votre point de vue est facultatif et reste distinct; vous en avez déjà partagé 3.',
    })
  })

  it('describes unresolved shared Canvas topics clearly for members', () => {
    const journey = getDashboardJourney({
      familyCount: 3,
      assetCount: 2,
      canvasAnswered: 7,
      canvasTotal: 15,
      canEditSharedCanvas: false,
      canvasOpenQuestionCount: 1,
      canvasOpenQuestionLabels: ['Situation matrimoniale'],
      canvasOpenQuestionId: 'family_situation',
      docsObtained: 0,
      docsTotal: 0,
      checklistDone: 0,
      checklistTotal: 0,
      estimateReviewed: false,
    })

    expect(journey.nextAction).toMatchObject({
      id: 'canvas',
      cta: 'Revoir les points à clarifier',
      route: '/canvas-familial?question=family_situation',
      detail: '1 sujet à clarifier : Situation matrimoniale dans les réponses partagées. Vous pouvez ajouter votre point de vue séparément; seuls le propriétaire et les éditeurs modifient ces réponses.',
    })
  })

  it('does not claim completion for empty document or checklist lists', () => {
    const journey = getDashboardJourney({
      familyCount: 1,
      assetCount: 1,
      canvasAnswered: 15,
      canvasTotal: 15,
      docsObtained: 0,
      docsTotal: 0,
      checklistDone: 0,
      checklistTotal: 0,
      estimateReviewed: false,
    })

    expect(journey.nextAction.id).toBe('documents')
    expect(journey.nextAction.detail).toContain('ajoutez les premières pièces utiles')
  })

  it('offers the estimate before the dossier when the preparation steps are complete', () => {
    const journey = getDashboardJourney({
      familyCount: 3,
      assetCount: 5,
      canvasAnswered: 15,
      canvasTotal: 15,
      docsObtained: 8,
      docsTotal: 8,
      checklistDone: 10,
      checklistTotal: 10,
      estimateReviewed: false,
    })

    expect(journey.nextAction).toMatchObject({ id: 'estimate', route: '/simulateur', cta: 'Explorer une estimation' })
    expect(journey.progress).toBe(83)
  })

  it('offers the dossier after an estimate has been explored', () => {
    const journey = getDashboardJourney({
      familyCount: 3,
      assetCount: 5,
      canvasAnswered: 15,
      canvasTotal: 15,
      docsObtained: 8,
      docsTotal: 8,
      checklistDone: 10,
      checklistTotal: 10,
      estimateReviewed: true,
    })

    expect(journey.nextAction).toMatchObject({
      id: 'dossier',
      title: 'Étapes suivies renseignées',
      detail: expect.stringContaining('avec votre notaire'),
      route: '/dossier',
      cta: 'Relire mon dossier',
    })
    expect(journey.progress).toBe(100)
  })
})
