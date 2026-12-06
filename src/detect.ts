/**
 * MOCK AI-generation detector.
 *
 * This is a stand-in so the UX can be exercised end to end. It scores each
 * sentence using simple stylistic markers plus deterministic noise. It is NOT
 * a real detector; swap `analyze` for a call to the real service later.
 */
import type { CheckResult, SentenceResult, SimilarSource } from './types'

const MARKERS: [RegExp, string][] = [
  [/\bdelve\b|\bdelves\b|\bdelving\b/i, 'Phrase common in AI-generated text ("delve")'],
  [/\bfurthermore\b|\bmoreover\b|\badditionally\b/i, 'Formulaic transition word'],
  [/\bin conclusion\b|\bin summary\b|\boverall,/i, 'Formulaic summary opener'],
  [/it is (important|crucial|essential) to (note|recognize|consider)/i, 'Generic hedging phrase'],
  [/\bmultifaceted\b|\btapestry\b|\bintricate\b|\bnuanced\b/i, 'Vocabulary over-represented in AI text'],
  [/\bplays? a (crucial|pivotal|vital|significant) role\b/i, 'Stock phrase ("plays a crucial role")'],
  [/\bin today'?s (rapidly )?(evolving|changing|modern|digital)\b/i, 'Stock opener ("in today\'s evolving…")'],
  [/\bnavigat(e|ing) the complexities\b|\blandscape\b|\brealm\b/i, 'Abstract framing common in AI text'],
  [/\bunderscores?\b|\bhighlights the importance\b|\bfoster(s|ing)?\b/i, 'Vocabulary over-represented in AI text'],
  [/\bnot only\b.*\bbut also\b/i, 'Balanced "not only… but also" construction'],
]

export function hash(input: string): number {
  let h = 2166136261
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Split text into paragraphs, each a list of sentences. */
export function splitText(text: string): string[][] {
  return text
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean)
    .map((p) => p.split(/(?<=[.!?]["”’)]?)\s+(?=[A-Z0-9"“‘(])/).filter(Boolean))
}

const SOURCE_TEMPLATES = [
  'AI-generated reference essay: {topic}',
  'Chatbot response sample — "{topic}"',
  'Synthetic student essay corpus #{n}: {topic}',
  'LLM-written argumentative essay on {topic}',
  'Paraphrased AI draft: {topic}',
]

export function analyze(text: string, topic: string): CheckResult {
  const paragraphs = splitText(text)
  const sentences: SentenceResult[] = []
  let totalChars = 0
  let flaggedChars = 0

  const sources: SimilarSource[] = []
  const seed = hash(text)
  const nSources = 3
  for (let i = 0; i < nSources; i++) {
    const tpl = SOURCE_TEMPLATES[(seed + i * 7) % SOURCE_TEMPLATES.length]
    sources.push({
      id: `src-${i}`,
      title: tpl.replace('{topic}', topic).replace('{n}', String(((seed >> (i * 3)) % 900) + 100)),
      similarity: 0,
    })
  }

  paragraphs.forEach((para, p) => {
    para.forEach((sentence, s) => {
      const reasons = MARKERS.filter(([re]) => re.test(sentence)).map(([, why]) => why)
      const noise = (hash(sentence) % 1000) / 1000
      let probability: number
      if (reasons.length > 0) {
        probability = Math.min(0.97, 0.58 + reasons.length * 0.12 + noise * 0.1)
      } else {
        probability = noise * 0.35
      }
      const flagged = probability >= 0.6
      totalChars += sentence.length
      if (flagged) flaggedChars += sentence.length
      sentences.push({
        p,
        s,
        probability: Math.round(probability * 100) / 100,
        flagged,
        reasons,
        sourceId: flagged ? sources[hash(sentence) % nSources].id : undefined,
      })
    })
  })

  const score = totalChars === 0 ? 0 : Math.round((flaggedChars / totalChars) * 100)

  // Similarity to each reference paper loosely tracks the overall score.
  sources.forEach((src, i) => {
    const jitter = ((seed >> (i * 5)) % 15) - 7
    src.similarity = Math.max(2, Math.min(96, Math.round(score * (1 - i * 0.2) + jitter)))
  })
  sources.sort((a, b) => b.similarity - a.similarity)

  const wordCount = text.split(/\s+/).filter(Boolean).length
  return { score, sentences, sources, wordCount }
}

export type ScoreBand = 'low' | 'moderate' | 'high'

export function scoreBand(score: number): ScoreBand {
  if (score >= 50) return 'high'
  if (score >= 20) return 'moderate'
  return 'low'
}

export const BAND_LABEL: Record<ScoreBand, string> = {
  low: 'Low similarity',
  moderate: 'Moderate similarity',
  high: 'High similarity',
}
