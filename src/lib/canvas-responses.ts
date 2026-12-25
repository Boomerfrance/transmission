export interface CanvasQuestionAnswer {
  sectionId: string
  questionId: string
  answer: string
}

export interface CanvasQuestionReference {
  sectionId: string
  questionId: string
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
