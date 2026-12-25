import { describe, expect, it } from 'vitest'
import { getPersonalPerspectiveProgress } from '../../src/lib/canvas-responses'

const questions = [
  { questionId: 'values', sectionIndex: 0 },
  { questionId: 'family', sectionIndex: 1 },
  { questionId: 'housing', sectionIndex: 2 },
]

describe('personal Canvas perspective progress', () => {
  it('targets the first unanswered question and ignores empty saved responses', () => {
    expect(getPersonalPerspectiveProgress(questions, [
      { questionId: 'values', answer: 'La solidarité' },
      { questionId: 'family', answer: '   ' },
      { questionId: 'housing', answer: 'La maison familiale' },
    ])).toEqual({
      answeredCount: 2,
      isComplete: false,
      target: { questionId: 'family', sectionIndex: 1 },
    })
  })

  it('offers the first existing response to review when every question is answered', () => {
    expect(getPersonalPerspectiveProgress(questions, [
      { questionId: 'housing', answer: 'La maison familiale' },
      { questionId: 'family', answer: 'Deux enfants' },
      { questionId: 'values', answer: 'La solidarité' },
    ])).toEqual({
      answeredCount: 3,
      isComplete: true,
      target: { questionId: 'values', sectionIndex: 0 },
    })
  })

  it('has no review target when there are no personal questions', () => {
    expect(getPersonalPerspectiveProgress([], [{ questionId: 'unlisted', answer: 'A response' }])).toEqual({
      answeredCount: 0,
      isComplete: false,
      target: null,
    })
  })
})
