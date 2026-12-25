export type CanvasQuestionType = 'text' | 'textarea' | 'select' | 'scale'
export type CanvasQuestionnaireIcon = 'heart' | 'users' | 'home' | 'shield' | 'message'

export interface CanvasQuestion {
  id: string
  label: string
  dashboardTitle: string
  type: CanvasQuestionType
  options?: readonly string[]
  placeholder?: string
}

export interface CanvasSection {
  id: string
  icon: CanvasQuestionnaireIcon
  title: string
  subtitle: string
  questions: readonly CanvasQuestion[]
}

export const canvasSections: readonly CanvasSection[] = [
  {
    id: 'values',
    icon: 'heart',
    title: 'Valeurs familiales',
    subtitle: 'Ce qui compte le plus pour votre famille',
    questions: [
      {
        id: 'core_values',
        label: 'Quelles sont les 3 valeurs les plus importantes de votre famille ?',
        dashboardTitle: 'Valeurs familiales',
        type: 'textarea',
        placeholder: 'Ex : solidarité, éducation, prudence financière...',
      },
      {
        id: 'transmission_goal',
        label: "Quel est l'objectif principal de votre transmission ?",
        dashboardTitle: 'Objectif de transmission',
        type: 'select',
        options: [
          'Équité entre les héritiers',
          'Protection du conjoint',
          'Préservation du patrimoine familial',
          'Soutien aux projets des enfants',
          'Optimisation fiscale',
          'Autre',
        ],
      },
      {
        id: 'family_story',
        label: "Y a-t-il une histoire familiale à préserver dans la transmission ?",
        dashboardTitle: 'Histoire familiale',
        type: 'textarea',
        placeholder: 'Maison de famille, entreprise familiale, tradition...',
      },
    ],
  },
  {
    id: 'family',
    icon: 'users',
    title: 'Structure familiale',
    subtitle: 'Les personnes concernées par la transmission',
    questions: [
      {
        id: 'family_situation',
        label: 'Situation matrimoniale',
        dashboardTitle: 'Situation matrimoniale',
        type: 'select',
        options: ['Marié(e) — Communauté réduite aux acquêts', 'Marié(e) — Séparation de biens', 'Marié(e) — Communauté universelle', 'Pacsé(e)', 'Concubin(e)', 'Célibataire', 'Veuf/Veuve', 'Divorcé(e)'],
      },
      {
        id: 'children_desc',
        label: 'Décrivez brièvement vos enfants (âge, situation)',
        dashboardTitle: 'Situation des enfants',
        type: 'textarea',
        placeholder: 'Ex : 2 enfants — Marie (32 ans, mariée, 2 enfants) et Paul (28 ans, célibataire)',
      },
      {
        id: 'children_other_union',
        label: 'Les enfants concernés sont-ils tous issus de la même union ?',
        dashboardTitle: 'Enfants issus de plusieurs unions',
        type: 'select',
        options: ['Oui', 'Non', 'Je ne sais pas', 'Sans objet'],
      },
      {
        id: 'special_situations',
        label: 'Situations particulières à prendre en compte ?',
        dashboardTitle: 'Situations particulières',
        type: 'textarea',
        placeholder: "Enfant handicapé, enfant d'un autre lit, enfant à l'étranger...",
      },
    ],
  },
  {
    id: 'housing',
    icon: 'home',
    title: 'Résidence & biens clés',
    subtitle: 'Les biens importants de votre patrimoine',
    questions: [
      {
        id: 'main_residence',
        label: 'Souhaitez-vous que le conjoint puisse rester dans la résidence principale ?',
        dashboardTitle: 'Résidence principale',
        type: 'select',
        options: ["Oui, c'est prioritaire", 'Oui, si possible', "Ce n'est pas une préoccupation", 'Non applicable'],
      },
      {
        id: 'key_assets',
        label: 'Quels biens ont une importance particulière (affective ou financière) ?',
        dashboardTitle: 'Biens importants',
        type: 'textarea',
        placeholder: "Maison de famille, portefeuille d'investissement, entreprise...",
      },
      {
        id: 'asset_wishes',
        label: 'Avez-vous des souhaits spécifiques pour certains biens ?',
        dashboardTitle: 'Souhaits sur les biens',
        type: 'textarea',
        placeholder: 'Ex : La maison de Bretagne doit rester dans la famille...',
      },
    ],
  },
  {
    id: 'protection',
    icon: 'shield',
    title: 'Protection & anticipation',
    subtitle: 'Protéger vos proches et anticiper',
    questions: [
      {
        id: 'protection_priority',
        label: 'Qui souhaitez-vous protéger en priorité ?',
        dashboardTitle: 'Priorité de protection',
        type: 'select',
        options: ['Le conjoint', 'Les enfants à parts égales', 'Un enfant en particulier', 'Les petits-enfants', 'Autre'],
      },
      {
        id: 'existing_donations',
        label: 'Avez-vous déjà réalisé des donations ?',
        dashboardTitle: 'Donations antérieures',
        type: 'select',
        options: ['Non, aucune', 'Oui, des donations simples', 'Oui, une donation-partage', "Oui, des donations avec réserve d'usufruit", 'Je ne suis pas sûr(e)'],
      },
      {
        id: 'concerns',
        label: 'Quelles sont vos principales inquiétudes concernant la transmission ?',
        dashboardTitle: 'Préoccupations',
        type: 'textarea',
        placeholder: 'Conflits entre héritiers, fiscalité, complexité administrative...',
      },
    ],
  },
  {
    id: 'communication',
    icon: 'message',
    title: 'Communication familiale',
    subtitle: 'Le dialogue autour de la transmission',
    questions: [
      {
        id: 'family_discussion',
        label: 'Avez-vous déjà abordé la transmission en famille ?',
        dashboardTitle: 'Discussion familiale',
        type: 'select',
        options: ['Oui, ouvertement', 'Partiellement, sans entrer dans les détails', "Non, c'est un sujet tabou", 'Non, mais nous souhaitons le faire'],
      },
      {
        id: 'alignment_level',
        label: 'Sur une échelle de 1 à 10, à quel point votre famille est-elle alignée sur la transmission ?',
        dashboardTitle: 'Niveau d’accord familial',
        type: 'scale',
      },
      {
        id: 'additional_notes',
        label: 'Commentaires ou précisions supplémentaires',
        dashboardTitle: 'Précisions complémentaires',
        type: 'textarea',
        placeholder: 'Tout ce qui pourrait être utile pour préparer votre dossier...',
      },
    ],
  },
]

export const canvasQuestionCount = canvasSections.reduce((count, section) => count + section.questions.length, 0)
export function getCanvasQuestion(sectionId: string, questionId: string): CanvasQuestion | undefined {
  return canvasSections.find((section) => section.id === sectionId)
    ?.questions.find((question) => question.id === questionId)
}

export function isValidCanvasAnswer(question: CanvasQuestion, answer: string): boolean {
  if (answer === '') return true
  if (question.type === 'select') return question.options?.includes(answer) ?? false
  if (question.type === 'scale') return /^(?:[1-9]|10)$/.test(answer)
  return true
}

export const canvasQuestionTitles: Readonly<Record<string, string>> = Object.fromEntries(
  canvasSections.flatMap((section) => section.questions.map((question) => [question.id, question.dashboardTitle])),
)
