import type { MatchConfidence } from './types'

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

/**
 * Guess which roster student a file belongs to from its file name (and the
 * first lines of the essay, where students often type their name).
 */
export function guessStudent(
  fileName: string,
  text: string,
  roster: string[],
): { student: string | null; confidence: MatchConfidence } {
  const base = norm(fileName.replace(/\.[^.]+$/, ''))
  const tokens = new Set(base.split(' '))
  const head = norm(text.slice(0, 200))

  let best: { student: string; points: number } | null = null
  let tie = false
  for (const student of roster) {
    const parts = norm(student).split(' ').filter((p) => p.length > 1)
    if (parts.length === 0) continue
    const first = parts[0]
    const last = parts[parts.length - 1]
    let points = 0
    if (tokens.has(last)) points += 2
    if (tokens.has(first)) points += 1
    if (base.replace(/ /g, '').includes((first + last).replace(/ /g, ''))) points += 2
    if (head.includes(norm(student))) points += 2
    if (points === 0) continue
    if (!best || points > best.points) {
      best = { student, points }
      tie = false
    } else if (points === best.points) {
      tie = true
    }
  }

  if (!best) return { student: null, confidence: 'none' }
  if (tie || best.points < 3) return { student: best.student, confidence: 'low' }
  return { student: best.student, confidence: 'high' }
}
