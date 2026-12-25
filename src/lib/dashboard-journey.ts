export type DashboardMilestoneId = 'family' | 'patrimony' | 'canvas' | 'documents' | 'checklist' | 'estimate'

export interface DashboardJourneyInput {
  familyCount: number
  familyReferenceNeedsReview?: boolean
  canEditFamily?: boolean
  assetCount: number
  canvasAnswered: number
  canvasTotal: number
  canEditSharedCanvas?: boolean
  canvasPersonalAnswered?: number
  canvasNeedsDiscussion?: number
  canvasDiscussionLabels?: string[]
  canvasOpenQuestionCount?: number
  canvasOpenQuestionLabels?: string[]
  canvasOpenQuestionId?: string | null
  docsObtained: number
  docsNotApplicable?: number
  docsTotal: number
  checklistDone: number
  checklistTotal: number
  estimateReviewed: boolean
  unavailableMilestones?: DashboardMilestoneId[]
}

export interface DashboardMilestone {
  id: DashboardMilestoneId
  title: string
  route: string
  complete: boolean
  progressLabel: string
}

export interface DashboardNextAction {
  id: DashboardMilestoneId | 'dossier' | 'refresh'
  title: string
  detail: string
  cta: string
  route: string
}

function getNextActionDetail(id: DashboardMilestoneId, input: DashboardJourneyInput): string {
  if (id === 'family' && input.familyReferenceNeedsReview) {
    return 'Relisez le nom de la personne de référence et les liens familiaux avant de reprendre ces informations dans une estimation.'
  }

  if (id === 'canvas') {
    const openQuestionCount = input.canvasOpenQuestionCount ?? input.canvasNeedsDiscussion ?? 0
    if (openQuestionCount > 0) {
      const questionLabels = input.canvasOpenQuestionLabels ?? input.canvasDiscussionLabels ?? []
      const labels = questionLabels.slice(0, 2).join(' · ')
      const more = openQuestionCount > 2 ? '…' : ''
      const openQuestions = `${openQuestionCount} sujet${openQuestionCount === 1 ? '' : 's'} à clarifier${labels ? ` : ${labels}${more}` : ''}`
      return input.canEditSharedCanvas === false
        ? `${openQuestions} dans les réponses partagées. Vous pouvez ajouter votre point de vue séparément; seuls le propriétaire et les éditeurs modifient ces réponses.`
        : `${openQuestions}.`
    }
    if (input.canEditSharedCanvas === false) {
      const personalCount = input.canvasPersonalAnswered ?? 0
      return `La famille a renseigné ${input.canvasAnswered} sur ${input.canvasTotal} réponses partagées. Votre point de vue est facultatif et reste distinct${personalCount > 0 ? `; vous en avez déjà partagé ${personalCount}` : ''}.`
    }
    return input.canvasTotal > 0
      ? `${input.canvasAnswered} sur ${input.canvasTotal} réponses partagées sont renseignées. Vous pouvez aussi ajouter votre point de vue séparément.`
      : 'Ouvrez le Canvas pour découvrir les questions de préparation.'
  }

  if (id === 'documents') {
    const pending = Math.max(0, input.docsTotal - input.docsObtained - (input.docsNotApplicable ?? 0))
    return input.docsTotal > 0
      ? `${input.docsObtained} obtenue${input.docsObtained === 1 ? '' : 's'} · ${input.docsNotApplicable ?? 0} déclarée${(input.docsNotApplicable ?? 0) === 1 ? '' : 's'} non concernée${(input.docsNotApplicable ?? 0) === 1 ? '' : 's'} · ${pending} à suivre.`
      : 'Ouvrez votre liste de documents et ajoutez les premières pièces utiles.'
  }

  if (id === 'checklist') {
    return input.checklistTotal > 0
      ? `${input.checklistDone} sur ${input.checklistTotal} étapes terminées.`
      : 'Ouvrez la checklist pour afficher les étapes de préparation.'
  }

  if (id === 'estimate') {
    return 'Explorez une estimation indicative à partir des informations que vous saisissez dans le simulateur.'
  }

  return 'Cette étape prépare les informations nécessaires pour la suite.'
}

function getNextActionCta(id: DashboardMilestoneId, input: DashboardJourneyInput): string {
  if (id === 'family') return input.familyReferenceNeedsReview ? 'Relire les liens familiaux' : 'Structurer ma famille'
  if (id === 'patrimony') return 'Inventorier mes biens'
  if (id === 'canvas') {
    const hasOpenQuestions = (input.canvasOpenQuestionCount ?? input.canvasNeedsDiscussion ?? 0) > 0
    if (hasOpenQuestions) return 'Revoir les points à clarifier'
    if (input.canEditSharedCanvas === false) return 'Ouvrir le Canvas'
    return 'Continuer le Canvas'
  }
  if (id === 'documents') return 'Voir les documents'
  if (id === 'checklist') return 'Continuer la checklist'
  return 'Explorer une estimation'
}

export function getDashboardJourney(input: DashboardJourneyInput) {
  const canvasNeedsDiscussion = input.canvasNeedsDiscussion ?? 0
  const canvasOpenQuestionCount = input.canvasOpenQuestionCount ?? canvasNeedsDiscussion
  const unavailableMilestones = new Set(input.unavailableMilestones ?? [])
  const milestones: DashboardMilestone[] = [
    {
      id: 'family', title: input.familyReferenceNeedsReview ? 'Relire les liens familiaux' : 'Structure familiale', route: '/arbre-familial',
      complete: input.familyCount > 0 && !input.familyReferenceNeedsReview,
      progressLabel: input.familyReferenceNeedsReview
        ? input.canEditFamily === false ? 'Relecture requise par le propriétaire ou un éditeur' : 'Relecture requise avant une estimation'
        : input.familyCount > 0
          ? `${input.familyCount} personne${input.familyCount === 1 ? '' : 's'} enregistrée${input.familyCount === 1 ? '' : 's'}`
          : input.canEditFamily === false ? 'À structurer par le propriétaire ou un éditeur' : 'À commencer',
    },
    {
      id: 'patrimony', title: 'Inventorier le patrimoine', route: '/patrimoine', complete: input.assetCount > 0,
      progressLabel: input.assetCount > 0 ? `${input.assetCount} élément${input.assetCount === 1 ? '' : 's'} inventorié${input.assetCount === 1 ? '' : 's'}` : 'À commencer',
    },
    {
      id: 'canvas',
      title: 'Exprimer vos intentions',
      route: '/canvas-familial',
      complete: input.canvasTotal > 0 && input.canvasAnswered >= input.canvasTotal && canvasOpenQuestionCount === 0,
      progressLabel: `${input.canvasAnswered} / ${input.canvasTotal} réponses partagées${canvasOpenQuestionCount > 0 ? ` · ${canvasOpenQuestionCount} à clarifier` : ''}`,
    },
    {
      id: 'documents', title: 'Rassembler les documents', route: '/documents',
      complete: input.docsTotal > 0 && input.docsObtained + (input.docsNotApplicable ?? 0) >= input.docsTotal,
      progressLabel: input.docsTotal > 0
        ? `${input.docsObtained} obtenue${input.docsObtained === 1 ? '' : 's'} · ${input.docsNotApplicable ?? 0} déclarée${(input.docsNotApplicable ?? 0) === 1 ? '' : 's'} non concernée${(input.docsNotApplicable ?? 0) === 1 ? '' : 's'} · ${Math.max(0, input.docsTotal - input.docsObtained - (input.docsNotApplicable ?? 0))} à suivre`
        : 'Aucune pièce suivie',
    },
    {
      id: 'checklist', title: 'Terminer la checklist', route: '/checklist',
      complete: input.checklistTotal > 0 && input.checklistDone >= input.checklistTotal,
      progressLabel: input.checklistTotal > 0 ? `${input.checklistDone} / ${input.checklistTotal} étapes cochées` : 'Aucune étape suivie',
    },
    {
      id: 'estimate', title: 'Explorer une estimation', route: '/simulateur', complete: input.estimateReviewed,
      progressLabel: input.estimateReviewed ? 'Consultée' : 'À explorer',
    },
  ]
  for (const milestone of milestones) {
    if (unavailableMilestones.has(milestone.id)) {
      milestone.complete = false
      milestone.progressLabel = 'Données indisponibles — à recharger'
    }
  }
  const memberEditableMilestones = new Set<DashboardMilestoneId>(['canvas', 'estimate'])
  const nextMilestone = milestones.find((milestone) =>
    !milestone.complete && (input.canEditFamily !== false || memberEditableMilestones.has(milestone.id)),
  )
  const completedCount = milestones.filter((milestone) => milestone.complete).length
  const memberHasSharedWorkRemaining = input.canEditFamily === false && milestones.some((milestone) =>
    !milestone.complete && !memberEditableMilestones.has(milestone.id),
  )
  const nextAction: DashboardNextAction = nextMilestone && unavailableMilestones.has(nextMilestone.id)
    ? {
        id: 'refresh',
        title: 'Avancement partiellement indisponible',
        detail: 'Certaines informations n’ont pas pu être chargées. Rechargez le tableau de bord avant de poursuivre cette étape.',
        cta: 'Recharger le tableau de bord',
        route: '/tableau-de-bord',
      }
    : nextMilestone
    ? {
        id: nextMilestone.id,
        title: nextMilestone.title,
        detail: getNextActionDetail(nextMilestone.id, input),
        cta: getNextActionCta(nextMilestone.id, input),
        route: nextMilestone.id === 'canvas'
          && canvasOpenQuestionCount > 0
          && input.canvasOpenQuestionId
          ? `${nextMilestone.route}?question=${encodeURIComponent(input.canvasOpenQuestionId)}`
          : nextMilestone.route,
      }
    : memberHasSharedWorkRemaining
    ? {
        id: 'dossier',
        title: 'Suivre la préparation familiale',
        detail: 'Les autres étapes partagées sont à compléter par le propriétaire ou un éditeur. Vous pouvez relire le dossier et votre point de vue personnel.',
        cta: 'Consulter le dossier',
        route: '/dossier',
      }
    : {
        id: 'dossier',
        title: 'Étapes suivies renseignées',
        detail: 'Les étapes suivies dans l’application sont renseignées. Relisez le dossier avec votre notaire pour vérifier les informations et les pièces nécessaires.',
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
