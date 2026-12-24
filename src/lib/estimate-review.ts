const ESTIMATE_REVIEW_PREFIX = 'transmission_estimate_reviewed:'

function estimateReviewKey(userId: string): string {
  return `${ESTIMATE_REVIEW_PREFIX}${userId}`
}

export function hasReviewedEstimate(userId: string): boolean {
  try {
    if (localStorage.getItem(estimateReviewKey(userId)) === '1') return true
  } catch {
    // Continue with session storage when persistent storage is unavailable.
  }
  try {
    return sessionStorage.getItem(estimateReviewKey(userId)) === '1'
  } catch {
    return false
  }
}

export function markEstimateReviewed(userId: string | undefined): void {
  if (!userId) return
  try {
    localStorage.setItem(estimateReviewKey(userId), '1')
  } catch {
    try {
      sessionStorage.setItem(estimateReviewKey(userId), '1')
    } catch {
      // The estimate remains available when browser storage is disabled.
    }
  }
}
