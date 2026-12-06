import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useStore } from '../store'
import { Bar, Empty, Modal, ScoreBadge, fmtDate } from '../components/ui'
import type { Submission } from '../types'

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

export function Assignments() {
  const { data, currentUser } = useStore()
  const [creating, setCreating] = useState(false)
  const mine = data.assignments.filter((a) => a.ownerId === currentUser?.id)

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Assignments</h1>
          <p className="muted">Upload a batch of essays to an assignment and review the results.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setCreating(true)}>
          + New assignment
        </button>
      </div>

      {mine.length === 0 ? (
        <Empty title="No assignments yet">
          <p className="muted">Create an assignment, then upload your students’ essays to it.</p>
          <button className="btn btn-primary" onClick={() => setCreating(true)}>
            Create your first assignment
          </button>
        </Empty>
      ) : (
        <div className="grid">
          {mine.map((a) => {
            const st = batchStats(data.submissions.filter((s) => s.assignmentId === a.id))
            const processed = st.checked + st.failed
            return (
              <Link key={a.id} to={`/assignments/${a.id}`} className="card card-link assignment-card">
                <div className="eyebrow">{a.course}</div>
                <h3>{a.title}</h3>
                <div className="muted small">Due {fmtDate(a.dueDate)} · {a.roster.length} students</div>
                {st.total === 0 ? (
                  <p className="muted small">No submissions uploaded yet.</p>
                ) : (
                  <>
                    <div className="progress-line">
                      <Bar value={(processed / st.total) * 100} tone={st.failed ? 'warn' : 'accent'} />
                      <span className="small">
                        {processed}/{st.total} processed
                      </span>
                    </div>
                    <div className="chips">
                      {st.avg !== null && (
                        <span className="chip">
                          Avg <ScoreBadge score={st.avg} />
                        </span>
                      )}
                      {st.toReview > 0 && <span className="chip">{st.toReview} to review</span>}
                      {st.followUp > 0 && <span className="chip chip-amber">{st.followUp} follow up</span>}
                      {st.failed > 0 && <span className="chip chip-red">{st.failed} failed</span>}
                      {st.unconfirmed > 0 && <span className="chip chip-amber">{st.unconfirmed} unmatched</span>}
                    </div>
                  </>
                )}
              </Link>
            )
          })}
        </div>
      )}

      {creating && <NewAssignmentModal onClose={() => setCreating(false)} />}
    </div>
  )
}

function NewAssignmentModal({ onClose }: { onClose: () => void }) {
  const { createAssignment } = useStore()
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [course, setCourse] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [roster, setRoster] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const id = createAssignment({
      title: title.trim(),
      course: course.trim(),
      dueDate,
      roster: roster
        .split('\n')
        .map((r) => r.trim())
        .filter(Boolean),
    })
    navigate(`/assignments/${id}`)
  }

  return (
    <Modal title="New assignment" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <label className="field">
          <span>Assignment title</span>
          <input required autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Essay 2: Climate & Policy" />
        </label>
        <div className="row">
          <label className="field grow">
            <span>Course</span>
            <input value={course} onChange={(e) => setCourse(e.target.value)} placeholder="ENGL 101" />
          </label>
          <label className="field">
            <span>Due date</span>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </label>
        </div>
        <label className="field">
          <span>Class roster <small className="muted">(one name per line, optional)</small></span>
          <textarea
            rows={5}
            value={roster}
            onChange={(e) => setRoster(e.target.value)}
            placeholder={'Maya Johnson\nDaniel Okafor\n…'}
          />
          <small className="muted">Used to match uploaded files to students automatically.</small>
        </label>
        <div className="row end">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary">Create assignment</button>
        </div>
      </form>
    </Modal>
  )
}
