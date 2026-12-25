export interface CanvasQuestionAnswer {
  sectionId: string
  questionId: string
  answer: string
}

export interface CanvasQuestionReference {
  sectionId: string
  questionId: string
}

export interface CanvasPersonalQuestionReference {
  questionId: string
  sectionIndex: number
}

export interface CanvasPersonalResponse {
  questionId: string
  answer: string
}

export interface CanvasPersonalPerspectiveProgress {
  answeredCount: number
  isComplete: boolean
  target: CanvasPersonalQuestionReference | null
}

export function getPersonalPerspectiveProgress(
  questions: readonly CanvasPersonalQuestionReference[],
  personalResponses: readonly CanvasPersonalResponse[],
): CanvasPersonalPerspectiveProgress {
  const answeredQuestionIds = new Set(personalResponses
    .filter((response) => response.answer.trim().length > 0)
    .map((response) => response.questionId))
  const unansweredQuestion = questions.find((question) => !answeredQuestionIds.has(question.questionId))
  const target = unansweredQuestion ?? questions.find((question) => answeredQuestionIds.has(question.questionId)) ?? null

  return {
    answeredCount: questions.filter((question) => answeredQuestionIds.has(question.questionId)).length,
    isComplete: questions.length > 0 && !unansweredQuestion,
    target,
  }
}

export function getDifferingCanvasQuestions(
  sharedAnswers: readonly CanvasQuestionAnswer[],
  personalResponses: readonly CanvasQuestionAnswer[],
): CanvasQuestionReference[] {
  const answersByQuestion = new Map<string, {
    sectionId: string
    questionId: string
    answers: Set<string>
  }>()

  for (const answer of [...sharedAnswers, ...personalResponses]) {
    const normalized = answer.answer.trim().toLocaleLowerCase('fr-FR')
    if (!normalized) continue

    const key = `${answer.sectionId}-${answer.questionId}`
    const question = answersByQuestion.get(key) ?? {
      sectionId: answer.sectionId,
      questionId: answer.questionId,
      answers: new Set<string>(),
    }
    question.answers.add(normalized)
    answersByQuestion.set(key, question)
  }

  return [...answersByQuestion.values()]
    .filter((question) => question.answers.size > 1)
    .map(({ sectionId, questionId }) => ({ sectionId, questionId }))
}
