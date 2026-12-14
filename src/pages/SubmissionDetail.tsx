import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../store'
import { splitText } from '../detect'
import { ScoreExplainer } from '../components/ScoreExplainer'
import { Bar, Card, CheckPill, Empty, REVIEW_LABEL, ScoreBadge, fmtRelative } from '../components/ui'
import type { ReviewStatus, SentenceResult, Submission } from '../types'

const key = (p: number, s: number) => `${p}-${s}`

export function SubmissionDetail() {
  const { id } = useParams()
  const { data, workspaceOf, canSeeSubmission } = useStore()
  const sub = data.submissions.find((s) => s.id === id)
  const w = workspaceOf(sub?.assignmentId)
  const assignment = data.assignments.find((a) => a.id === sub?.assignmentId)

  if (!sub || !assignment || !w || !canSeeSubmission(w, sub))
    return (
      <div className="page">
        <Empty title="Submission not found">
          <Link to="/" className="btn btn-ghost">Back to classes</Link>
        </Empty>
      </div>
    )

  const siblings = data.submissions
    .filter((s) => s.assignmentId === assignment.id && canSeeSubmission(w, s))
    .sort((a, b) => (a.student ?? '~').localeCompare(b.student ?? '~'))

  return (
    <div className="page page-wide">
      <div className="crumbs">
        <Link to="/">Classes</Link> <span>/</span>
        <Link to={`/classes/${w.id}`}>{w.name}</Link> <span>/</span>
        <Link to={`/assignments/${assignment.id}`}>{assignment.title}</Link> <span>/</span>
        <span>{sub.student ?? sub.fileName}</span>
      </div>

      <Header sub={sub} roster={w.roster.map((r) => r.name)} siblings={siblings} />

      {sub.status !== 'checked' || !sub.result ? (
        <PendingState sub={sub} />
      ) : (
        <Review sub={sub} />
      )}
    </div>
  )
}

function Header({ sub, roster, siblings }: { sub: Submission; roster: string[]; siblings: Submission[] }) {
  const { confirmStudent } = useStore()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [pick, setPick] = useState(sub.student ?? '')

  const idx = siblings.findIndex((s) => s.id === sub.id)
  const prev = siblings[idx - 1]
  const next = siblings[idx + 1]
  const nextToReview =
    siblings.slice(idx + 1).find((s) => s.reviewStatus === 'needs_review' && s.status === 'checked') ??
    siblings.slice(0, idx).find((s) => s.reviewStatus === 'needs_review' && s.status === 'checked')

  return (
    <div className="sub-head">
      <div>
        {editing ? (
          <div className="row">
            <select value={pick} onChange={(e) => setPick(e.target.value)} autoFocus>
              <option value="">Select student…</option>
              {roster.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
            <button
              className="btn btn-primary btn-sm"
              disabled={!pick}
              onClick={() => {
                confirmStudent(sub.id, pick)
                setEditing(false)
              }}
            >
              Save
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>
              Cancel
            </button>
          </div>
        ) : (
          <h1 className="row">
            {sub.student ?? 'Unassigned file'}
            <button className="btn btn-link btn-sm" onClick={() => setEditing(true)}>
              {sub.studentConfirmed ? 'Change student' : 'Confirm student'}
            </button>
          </h1>
        )}
        <p className="muted small">
          <span className="file">{sub.fileName}</span> · uploaded {fmtRelative(sub.uploadedAt)}
          {sub.result && ` · ${sub.result.wordCount} words`}
        </p>
        {!sub.studentConfirmed && (
          <div className="notice notice-warn small mt-xs">
            This file’s student hasn’t been confirmed
            {sub.student ? ` (best guess: ${sub.student})` : ''}. Confirm it before acting on the result.
          </div>
        )}
      </div>
      <div className="pager">
        <button className="btn btn-ghost btn-sm" disabled={!prev} onClick={() => prev && navigate(`/submissions/${prev.id}`)}>
          ← Prev
        </button>
        <span className="small muted">
          {idx + 1} of {siblings.length}
        </span>
        <button className="btn btn-ghost btn-sm" disabled={!next} onClick={() => next && navigate(`/submissions/${next.id}`)}>
          Next →
        </button>
        {nextToReview && (
          <button className="btn btn-primary btn-sm" onClick={() => navigate(`/submissions/${nextToReview.id}`)}>
            Next needing review →
          </button>
        )}
      </div>
    </div>
  )
}

function PendingState({ sub }: { sub: Submission }) {
  const { retry } = useStore()
  return (
    <Card className="pending">
      <CheckPill status={sub.status} />
      {sub.status === 'failed' ? (
        <>
          <h2>This submission couldn’t be checked</h2>
          <p className="muted">{sub.error}</p>
          <p className="small muted">Attempts so far: {sub.attempts}</p>
          <button className="btn btn-primary" onClick={() => retry(sub.id)}>
            ↻ Retry this submission
          </button>
        </>
      ) : (
        <>
          <h2>{sub.status === 'queued' ? 'Waiting in the queue' : 'Checking for AI-generated text…'}</h2>
          <p className="muted">This page will update automatically when the check finishes.</p>
        </>
      )}
      <NotesAndStatus sub={sub} />
    </Card>
  )
}

function Review({ sub }: { sub: Submission }) {
  const result = sub.result!
  const [highlight, setHighlight] = useState(true)
  const [active, setActive] = useState<string | null>(null)
  const [explain, setExplain] = useState(sub.reviewStatus === 'needs_review')

  const paragraphs = splitText(sub.text)
  const byKey = new Map(result.sentences.map((s) => [key(s.p, s.s), s]))
  const flagged = result.sentences.filter((s) => s.flagged)
  const sourceTitle = (id?: string) => result.sources.find((s) => s.id === id)?.title
  const sentenceText = (r: SentenceResult) => paragraphs[r.p]?.[r.s] ?? ''

  const jump = (k: string) => {
    setActive(k)
    setHighlight(true)
    document.getElementById(`sent-${k}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <div className="review">
      <Card className="essay-card">
        <div className="essay-toolbar">
          <span className="small muted">
            {flagged.length} of {result.sentences.length} sentences flagged
          </span>
          <label className="toggle small">
            <input type="checkbox" checked={highlight} onChange={(e) => setHighlight(e.target.checked)} />
            Highlight flagged passages
          </label>
        </div>
        <article className={`essay ${highlight ? 'show-flags' : ''}`}>
          {paragraphs.map((para, p) => (
            <p key={p}>
              {para.map((sentence, s) => {
                const k = key(p, s)
                const r = byKey.get(k)
                if (!r?.flagged) return <span key={k}>{sentence} </span>
                return (
                  <span key={k}>
                    <mark
                      id={`sent-${k}`}
                      className={`flag ${r.probability >= 0.8 ? 'flag-strong' : ''} ${active === k ? 'active' : ''}`}
                      onClick={() => setActive(active === k ? null : k)}
                      title={`${Math.round(r.probability * 100)}% AI-likeness · ${r.reasons.join('; ')}`}
                    >
                      {sentence}
                    </mark>{' '}
                  </span>
                )
              })}
            </p>
          ))}
        </article>
      </Card>

      <aside className="sidebar">
        <Card>
          <div className="row between">
            <h3>AI similarity</h3>
            <span className="small muted">checked {fmtRelative(sub.checkedAt)}</span>
          </div>
          <ScoreBadge score={result.score} size="lg" />
          <p className="small muted mt-xs">
            About {result.score}% of this essay’s text resembles AI-generated writing.
          </p>
          <button className="btn btn-link btn-sm" onClick={() => setExplain(!explain)}>
            {explain ? 'Hide explanation' : 'What does this score mean?'}
          </button>
          {explain && (
            <>
              <ScoreExplainer compact />
              <Link to="/how-scores-work" className="small">
                Read the full guide →
              </Link>
            </>
          )}
        </Card>

        <Card>
          <h3>Similar AI-generated papers</h3>
          <ul className="sources">
            {result.sources.map((src) => (
              <li key={src.id}>
                <div className="row between">
                  <span className="small">{src.title}</span>
                  <strong className="small">{src.similarity}%</strong>
                </div>
                <Bar value={src.similarity} tone={src.similarity >= 50 ? 'red' : src.similarity >= 20 ? 'warn' : 'green'} />
              </li>
            ))}
          </ul>
        </Card>

        {flagged.length > 0 && (
          <Card>
            <h3>Flagged passages ({flagged.length})</h3>
            <ol className="flag-list">
              {flagged.map((r) => {
                const k = key(r.p, r.s)
                return (
                  <li key={k} className={active === k ? 'active' : ''}>
                    <button onClick={() => jump(k)}>
                      <span className="excerpt">“{truncate(sentenceText(r), 110)}”</span>
                      <span className="small muted">
                        {Math.round(r.probability * 100)}% AI-likeness
                        {r.sourceId && ` · resembles “${truncate(sourceTitle(r.sourceId) ?? '', 40)}”`}
                      </span>
                      {r.reasons.length > 0 && (
                        <span className="reasons">
                          {r.reasons.map((why) => (
                            <span key={why} className="chip chip-sm">
                              {why}
                            </span>
                          ))}
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ol>
          </Card>
        )}

        <Card>
          <NotesAndStatus sub={sub} />
        </Card>
      </aside>
    </div>
  )
}

function NotesAndStatus({ sub }: { sub: Submission }) {
  const { setReviewStatus, setNote } = useStore()
  const options: ReviewStatus[] = ['needs_review', 'follow_up', 'reviewed']
  return (
    <div className="stack">
      <div>
        <h3>Review status</h3>
        <div className="segmented" role="radiogroup" aria-label="Review status">
          {options.map((o) => (
            <button
              key={o}
              role="radio"
              aria-checked={sub.reviewStatus === o}
              className={`seg seg-${o} ${sub.reviewStatus === o ? 'on' : ''}`}
              onClick={() => setReviewStatus(sub.id, o)}
            >
              {REVIEW_LABEL[o]}
            </button>
          ))}
        </div>
      </div>
      <label className="field">
        <span>
          Private note <small className="muted">· only you can see this</small>
        </span>
        <textarea
          rows={4}
          value={sub.note}
          onChange={(e) => setNote(sub.id, e.target.value)}
          placeholder="What did you notice? What do you want to ask the student?"
        />
        <small className="muted">Saved automatically.</small>
      </label>
    </div>
  )
}

function truncate(s: string, n: number) {
  return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s
}
