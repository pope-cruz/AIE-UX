import { useState } from 'react'
import type { ReactNode } from 'react'
import { BAND_LABEL, scoreBand } from '../detect'
import type { CheckStatus, ReviewStatus, Role } from '../types'

export const CHECK_LABEL: Record<CheckStatus, string> = {
  queued: 'Queued',
  checking: 'Checking…',
  checked: 'Checked',
  failed: 'Failed',
}

export const REVIEW_LABEL: Record<ReviewStatus, string> = {
  needs_review: 'Needs review',
  follow_up: 'Follow up',
  reviewed: 'Reviewed',
}

export function CheckPill({ status }: { status: CheckStatus }) {
  return (
    <span className={`pill pill-check-${status}`}>
      {status === 'checking' && <span className="spinner" aria-hidden />}
      {CHECK_LABEL[status]}
    </span>
  )
}

export function ReviewPill({ status }: { status: ReviewStatus }) {
  return <span className={`pill pill-review-${status}`}>{REVIEW_LABEL[status]}</span>
}

export function ScoreBadge({ score, size = 'sm' }: { score: number; size?: 'sm' | 'lg' }) {
  const band = scoreBand(score)
  return (
    <span className={`score score-${band} score-${size}`} title={BAND_LABEL[band]}>
      <strong>{score}%</strong>
      {size === 'lg' && <span>{BAND_LABEL[band]}</span>}
    </span>
  )
}

export function Bar({ value, tone = 'accent' }: { value: number; tone?: string }) {
  return (
    <span className="bar" aria-hidden>
      <span className={`bar-fill tone-${tone}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </span>
  )
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`card ${className}`}>{children}</section>
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      {children}
    </div>
  )
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="btn-icon" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

export function fmtDate(iso?: string) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}

export function fmtRelative(iso?: string) {
  if (!iso) return '—'
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.round(diff / 60000)
  if (m < 1) return 'just now'
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h ago`
  const d = Math.round(h / 24)
  return `${d} day${d === 1 ? '' : 's'} ago`
}

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text)
        } catch {
          window.prompt('Copy this link:', text)
        }
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      }}
    >
      {copied ? 'Copied ✓' : label}
    </button>
  )
}

export const joinUrl = (token: string) =>
  `${window.location.origin}${window.location.pathname}#/join/${token}`

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Administrator',
  lecturer: 'Lecturer',
  grader: 'Grader',
}
