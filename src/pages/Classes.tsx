import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useStore } from '../store'
import { batchStats } from '../stats'
import { Empty, Modal } from '../components/ui'
import { parseRoster } from '../roster'

export function Classes() {
  const { data, currentUser, myWorkspaces, accessTo, canSeeSubmission } = useStore()
  const [creating, setCreating] = useState(false)
  const isFaculty = currentUser?.role !== 'grader'

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Classes</h1>
          <p className="muted">
            {isFaculty
              ? 'Each class has one roster and one set of graders, shared by all of its sections and assignments.'
              : 'The classes you grade for. You see the sections the instructor assigned to you.'}
          </p>
        </div>
        {isFaculty && (
          <button className="btn btn-primary" onClick={() => setCreating(true)}>
            + New class
          </button>
        )}
      </div>

      {myWorkspaces.length === 0 ? (
        <Empty title={isFaculty ? 'No classes yet' : 'You’re not grading for any classes yet'}>
          {isFaculty ? (
            <>
              <p className="muted">
                Create a class, add its sections and roster once, then invite your graders.
              </p>
              <button className="btn btn-primary" onClick={() => setCreating(true)}>
                Create your first class
              </button>
            </>
          ) : (
            <p className="muted">Ask the instructor for the class’s grader invite link.</p>
          )}
        </Empty>
      ) : (
        <div className="grid">
          {myWorkspaces.map((w) => {
            const role = accessTo(w)
            const assignments = data.assignments.filter((a) => a.workspaceId === w.id)
            const subs = data.submissions.filter(
              (s) => assignments.some((a) => a.id === s.assignmentId) && canSeeSubmission(w, s),
            )
            const st = batchStats(subs)
            const owner = data.members.find((m) => m.id === w.ownerId)
            return (
              <Link key={w.id} to={`/classes/${w.id}`} className="card card-link assignment-card">
                <div className="row between">
                  <div className="eyebrow">{w.term || 'No term'}</div>
                  <span className={`chip chip-sm ${role === 'owner' ? 'chip-accent' : ''}`}>
                    {role === 'owner' ? 'Instructor' : 'Grader'}
                  </span>
                </div>
                <h3>{w.name}</h3>
                <div className="muted small">
                  {w.sections.length} section{w.sections.length === 1 ? '' : 's'} · {w.roster.length} students ·{' '}
                  {w.graders.length} grader{w.graders.length === 1 ? '' : 's'}
                  {role === 'grader' && owner && ` · ${owner.name}`}
                </div>
                <div className="chips">
                  <span className="chip">
                    {assignments.length} assignment{assignments.length === 1 ? '' : 's'}
                  </span>
                  {st.toReview > 0 && <span className="chip">{st.toReview} to review</span>}
                  {st.followUp > 0 && <span className="chip chip-amber">{st.followUp} follow up</span>}
                  {st.failed > 0 && <span className="chip chip-red">{st.failed} failed</span>}
                </div>
              </Link>
            )
          })}
        </div>
      )}

      {creating && <NewClassModal onClose={() => setCreating(false)} />}
    </div>
  )
}

function NewClassModal({ onClose }: { onClose: () => void }) {
  const { createWorkspace } = useStore()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [term, setTerm] = useState('')
  const [sections, setSections] = useState('Section 001\nSection 002')
  const [roster, setRoster] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const id = createWorkspace({
      name: name.trim(),
      term: term.trim(),
      sections: sections
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean),
      roster: parseRoster(roster),
    })
    navigate(`/classes/${id}`)
  }

  return (
    <Modal title="New class" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <div className="row">
          <label className="field grow">
            <span>Class name</span>
            <input required autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="ENGL 101 · Writing the Essay" />
          </label>
          <label className="field">
            <span>Term</span>
            <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Spring 2027" />
          </label>
        </div>
        <label className="field">
          <span>Sections <small className="muted">(one per line)</small></span>
          <textarea rows={3} value={sections} onChange={(e) => setSections(e.target.value)} />
        </label>
        <label className="field">
          <span>
            Class roster <small className="muted">(optional: one student per line, add “, section” to place them)</small>
          </span>
          <textarea
            rows={5}
            value={roster}
            onChange={(e) => setRoster(e.target.value)}
            placeholder={'Maya Johnson, 001\nDaniel Okafor, 002\n…'}
          />
          <small className="muted">
            Entered once for the whole class. Every assignment uses it to match files to students. You can paste
            it in later too.
          </small>
        </label>
        <div className="row end">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="btn btn-primary">Create class</button>
        </div>
      </form>
    </Modal>
  )
}
