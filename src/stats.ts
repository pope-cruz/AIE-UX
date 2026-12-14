import type { Submission } from './types'

export function batchStats(subs: Submission[]) {
  const checked = subs.filter((s) => s.status === 'checked')
  const failed = subs.filter((s) => s.status === 'failed').length
  const pending = subs.filter((s) => s.status === 'queued' || s.status === 'checking').length
  const unconfirmed = subs.filter((s) => !s.studentConfirmed).length
  const toReview = checked.filter((s) => s.reviewStatus === 'needs_review').length
  const followUp = subs.filter((s) => s.reviewStatus === 'follow_up').length
  const reviewed = subs.filter((s) => s.reviewStatus === 'reviewed').length
  const avg = checked.length
    ? Math.round(checked.reduce((n, s) => n + (s.result?.score ?? 0), 0) / checked.length)
    : null
  const high = checked.filter((s) => (s.result?.score ?? 0) >= 50).length
  return { total: subs.length, checked: checked.length, failed, pending, unconfirmed, toReview, followUp, reviewed, avg, high }
}
