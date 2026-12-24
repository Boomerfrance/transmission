export interface DashboardJourneyInput {
  familyCount: number
  assetCount: number
  canvasAnswered: number
  canvasTotal: number
  docsObtained: number
  docsTotal: number
  checklistDone: number
  checklistTotal: number
}

export type DashboardMilestoneId = 'family' | 'patrimony' | 'canvas' | 'documents' | 'checklist'

export interface DashboardMilestone {
  id: DashboardMilestoneId
  title: string
  route: string
  complete: boolean
}

export interface DashboardNextAction {
  id: DashboardMilestoneId | 'dossier'
  title: string
  detail: string
  cta: string
  route: string
}

export function getDashboardJourney(input: DashboardJourneyInput) {
  const milestones: DashboardMilestone[] = [
    { id: 'family', title: 'Structure familiale', route: '/arbre-familial', complete: input.familyCount > 0 },
    { id: 'patrimony', title: 'Inventorier le patrimoine', route: '/patrimoine', complete: input.assetCount > 0 },
    { id: 'canvas', title: 'Exprimer vos intentions', route: '/canvas-familial', complete: input.canvasTotal > 0 && input.canvasAnswered >= input.canvasTotal },
    { id: 'documents', title: 'Rassembler les documents', route: '/documents', complete: input.docsTotal > 0 && input.docsObtained >= input.docsTotal },
    { id: 'checklist', title: 'Terminer la checklist', route: '/checklist', complete: input.checklistTotal > 0 && input.checklistDone >= input.checklistTotal },
  ]
  const nextMilestone = milestones.find(milestone => !milestone.complete)
  const completedCount = milestones.filter(milestone => milestone.complete).length
  const nextAction: DashboardNextAction = nextMilestone
    ? {
        id: nextMilestone.id,
        title: nextMilestone.title,
        detail: nextMilestone.id === 'canvas'
          ? input.canvasTotal > 0
            ? `${input.canvasAnswered} sur ${input.canvasTotal} réponses complétées.`
            : 'Ouvrez le Canvas pour découvrir les questions de préparation.'
          : nextMilestone.id === 'documents'
            ? input.docsTotal > 0
              ? `${input.docsObtained} sur ${input.docsTotal} documents rassemblés.`
              : 'Ouvrez votre liste de documents et ajoutez les premières pièces utiles.'
            : nextMilestone.id === 'checklist'
              ? input.checklistTotal > 0
                ? `${input.checklistDone} sur ${input.checklistTotal} étapes terminées.`
                : 'Ouvrez la checklist pour afficher les étapes de préparation.'
              : 'Cette étape prépare les informations nécessaires pour la suite.',
        cta: nextMilestone.id === 'family'
          ? 'Structurer ma famille'
          : nextMilestone.id === 'patrimony'
            ? 'Inventorier mes biens'
            : nextMilestone.id === 'canvas'
              ? 'Continuer le Canvas'
              : nextMilestone.id === 'documents'
                ? 'Voir les documents'
                : 'Continuer la checklist',
        route: nextMilestone.route,
      }
    : {
        id: 'dossier',
        title: 'Préparation complète',
        detail: 'Relisez votre dossier avant de le partager avec votre notaire.',
        cta: 'Relire mon dossier',
        route: '/dossier',
      }

  return {
    milestones,
    completedCount,
    totalCount: milestones.length,
    progress: Math.round((completedCount / milestones.length) * 100),
    nextAction,
  }
}
