import { useRef, useState } from 'react'
import type { DragEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../store'
import { ACCEPTED, extractFile } from '../extract'
import { SAMPLE_ESSAYS } from '../seed'
import { batchStats } from '../stats'
import { Bar, Card, CheckPill, Empty, Modal, ReviewPill, ScoreBadge, fmtDate } from '../components/ui'
import type { Assignment, ReviewStatus, Submission, Workspace } from '../types'

type Filter = 'all' | ReviewStatus | 'failed'
type Sort = 'score' | 'student' | 'uploaded'

export function AssignmentDetail() {
  const { id } = useParams()
  const { data, workspaceOf, accessTo, canSeeSubmission, visibleSections } = useStore()
  const w = workspaceOf(id)
  const role = accessTo(w)
  const assignment = role ? data.assignments.find((a) => a.id === id) : undefined
  const subs = w ? data.submissions.filter((s) => s.assignmentId === id && canSeeSubmission(w, s)) : []
  const [showSettings, setShowSettings] = useState(false)

  if (!assignment || !w)
    return (
      <div className="page">
        <Empty title="Assignment not found">
          <Link to="/" className="btn btn-ghost">Back to classes</Link>
        </Empty>
      </div>
    )

  const unconfirmed = subs.filter((s) => !s.studentConfirmed)
  const scoped = visibleSections(w)
  const scopeNames = scoped?.map((sid) => w.sections.find((x) => x.id === sid)?.name).filter(Boolean)

  return (
    <div className="page">
      <div className="crumbs">
        <Link to="/">Classes</Link> <span>/</span> <Link to={`/classes/${w.id}`}>{w.name}</Link> <span>/</span>{' '}
        <span>{assignment.title}</span>
      </div>
      <div className="page-head">
        <div>
          <div className="eyebrow">{w.name}</div>
          <h1>{assignment.title}</h1>
          <p className="muted">
            Due {fmtDate(assignment.dueDate)} · <Link to={`/classes/${w.id}/roster`}>{w.roster.length} students on class roster</Link> ·{' '}
            {subs.length} submissions
            {scopeNames && ` · showing ${scopeNames.join(', ')}`}
          </p>
        </div>
        {role === 'owner' && (
          <button className="btn btn-ghost" onClick={() => setShowSettings(true)}>
            Assignment settings
          </button>
        )}
      </div>

      {subs.length > 0 && <BatchStatus subs={subs} />}

      {unconfirmed.length > 0 && <MatchReview w={w} subs={unconfirmed} />}

      <Uploader assignment={assignment} w={w} startOpen={subs.length === 0} />

      {subs.length > 0 && <SubmissionTable subs={subs} w={w} />}

      {showSettings && <SettingsModal assignment={assignment} w={w} onClose={() => setShowSettings(false)} />}
    </div>
  )
}

function BatchStatus({ subs }: { subs: Submission[] }) {
  const st = batchStats(subs)
  const processed = st.checked + st.failed
  const done = st.pending === 0
  return (
    <Card className="batch">
      <div className="batch-head">
        <div>
          <h2>Batch status</h2>
          <p className="muted small">
            {done
              ? st.failed
                ? `All ${st.total} processed, but ${st.failed} failed. Retry them individually below.`
                : `All ${st.total} submissions checked.`
              : `${st.pending} still processing. You can start reviewing finished essays now.`}
          </p>
        </div>
        <div className="batch-bar">
          <Bar value={(processed / st.total) * 100} tone={st.failed ? 'warn' : 'accent'} />
          <span className="small">
            {processed} / {st.total}
          </span>
        </div>
      </div>
      <div className="stats">
        <Stat label="Queued / checking" value={st.pending} tone={st.pending ? 'blue' : undefined} />
        <Stat label="Checked" value={st.checked} tone="green" />
        <Stat label="Failed" value={st.failed} tone={st.failed ? 'red' : undefined} />
        <Stat label="Average similarity" value={st.avg === null ? '—' : `${st.avg}%`} />
        <Stat label="High similarity (50%+)" value={st.high} tone={st.high ? 'red' : undefined} />
        <Stat label="Reviewed" value={`${st.reviewed} / ${st.total}`} />
      </div>
    </Card>
  )
}

function Stat({ label, value, tone }: { label: string; value: number | string; tone?: string }) {
  return (
    <div className={`stat ${tone ? `stat-${tone}` : ''}`}>
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  )
}

const OTHER = '__other__'

function MatchReview({ w, subs }: { w: Workspace; subs: Submission[] }) {
  const { confirmStudent } = useStore()
  const [choice, setChoice] = useState<Record<string, string>>({})
  const [other, setOther] = useState<Record<string, string>>({})

  const valueFor = (s: Submission) => choice[s.id] ?? s.student ?? ''
  const resolved = (s: Submission) => {
    const v = valueFor(s)
    return v === OTHER ? (other[s.id] ?? '').trim() : v
  }
  const confirmAll = () => subs.forEach((s) => resolved(s) && confirmStudent(s.id, resolved(s)))

  return (
    <Card className="match">
      <div className="batch-head">
        <div>
          <h2>Confirm students ({subs.length})</h2>
          <p className="muted small">
            We couldn’t confidently match these files to a student. Check each one before relying on
            per-student results.
          </p>
        </div>
        <button className="btn btn-primary btn-sm" onClick={confirmAll} disabled={!subs.some(resolved)}>
          Confirm all selected
        </button>
      </div>
      <table className="table">
        <thead>
          <tr>
            <th>File</th>
            <th>First line of essay</th>
            <th>Student</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {subs.map((s) => (
            <tr key={s.id}>
              <td>
                <span className="file">{s.fileName}</span>
                <div className="small muted">
                  {s.matchConfidence === 'low' ? 'Low-confidence guess' : 'No match found'}
                </div>
              </td>
              <td className="small muted clip">{s.text.split('\n').find((l) => l.trim()) ?? '—'}</td>
              <td>
                <select
                  value={valueFor(s)}
                  onChange={(e) => setChoice({ ...choice, [s.id]: e.target.value })}
                >
                  <option value="">Select student…</option>
                  {w.roster.map((r) => (
                    <option key={r.id} value={r.name}>
                      {r.name}
                    </option>
                  ))}
                  <option value={OTHER}>Not on class roster…</option>
                </select>
                {valueFor(s) === OTHER && (
                  <input
                    className="mt-xs"
                    placeholder="Student name (added to the class roster)"
                    value={other[s.id] ?? ''}
                    onChange={(e) => setOther({ ...other, [s.id]: e.target.value })}
                  />
                )}
              </td>
              <td className="right">
                <button
                  className="btn btn-ghost btn-sm"
                  disabled={!resolved(s)}
                  onClick={() => confirmStudent(s.id, resolved(s))}
                >
                  Confirm
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  )
}

function Uploader({ assignment, w, startOpen }: { assignment: Assignment; w: Workspace; startOpen: boolean }) {
  const { addSubmissions } = useStore()
  const [open, setOpen] = useState(startOpen)
  const [drag, setDrag] = useState(false)
  const [busy, setBusy] = useState(false)
  const [lastCount, setLastCount] = useState<number | null>(null)
  const input = useRef<HTMLInputElement>(null)

  const handle = async (files: FileList | File[]) => {
    const list = Array.from(files)
    if (!list.length) return
    setBusy(true)
    const extracted = await Promise.all(list.map(extractFile))
    addSubmissions(assignment.id, extracted)
    setBusy(false)
    setLastCount(list.length)
  }

  const loadSamples = () => {
    const essays = Object.values(SAMPLE_ESSAYS)
    const names = w.roster.length ? w.roster.map((r) => r.name) : ['Sample Student']
    const files = essays.map((text, i) => {
      const name = names[i % names.length]
      const [first, ...rest] = name.split(' ')
      const last = rest.pop() ?? first
      const fileName =
        i === essays.length - 1 ? `final_draft_${i + 1}.docx` : `${last}_${first}_essay.docx`
      return { fileName, text }
    })
    addSubmissions(assignment.id, files)
    setLastCount(files.length)
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDrag(false)
    void handle(e.dataTransfer.files)
  }

  if (!open)
    return (
      <div className="row end">
        <button className="btn btn-primary" onClick={() => setOpen(true)}>
          ↑ Upload more essays
        </button>
      </div>
    )

  return (
    <Card>
      <div className="batch-head">
        <div>
          <h2>Upload essays</h2>
          <p className="muted small">
            Upload the whole batch at once, any section. Files are matched to the class roster by file name and
            checked automatically.
          </p>
        </div>
        <button className="btn-icon" onClick={() => setOpen(false)} aria-label="Hide uploader">
          ×
        </button>
      </div>
      <div
        className={`dropzone ${drag ? 'drag' : ''}`}
        onDragOver={(e) => {
          e.preventDefault()
          setDrag(true)
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={onDrop}
        onClick={() => input.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}
      >
        <div className="dz-icon">⇪</div>
        <strong>{busy ? 'Reading files…' : 'Drop files here or click to browse'}</strong>
        <span className="muted small">.docx, .txt or .md · multiple files allowed</span>
        <input
          ref={input}
          type="file"
          multiple
          accept={ACCEPTED}
          hidden
          onChange={(e) => {
            if (e.target.files) void handle(e.target.files)
            e.target.value = ''
          }}
        />
      </div>
      <div className="row between mt-sm">
        <span className="small muted">
          {lastCount !== null && `Added ${lastCount} file${lastCount === 1 ? '' : 's'} to the queue.`}
        </span>
        <button className="btn btn-link btn-sm" onClick={loadSamples}>
          No essays handy? Load sample essays
        </button>
      </div>
    </Card>
  )
}

function SubmissionTable({ subs, w }: { subs: Submission[]; w: Workspace }) {
  const { retry, sectionOf, visibleSections } = useStore()
  const [section, setSection] = useState('all')
  const allowed = visibleSections(w)
  const sections = allowed ? w.sections.filter((x) => allowed.includes(x.id)) : w.sections
  const showSections = w.sections.length > 1
  const sectionName = (s: Submission) => w.sections.find((x) => x.id === sectionOf(w, s.student))?.name
  const shortSection = (name: string) => name.replace(/^section\s+/i, '')
  const navigate = useNavigate()
  const [filter, setFilter] = useState<Filter>('all')
  const [sort, setSort] = useState<Sort>('score')

  const counts = {
    all: subs.length,
    needs_review: subs.filter((s) => s.reviewStatus === 'needs_review').length,
    follow_up: subs.filter((s) => s.reviewStatus === 'follow_up').length,
    reviewed: subs.filter((s) => s.reviewStatus === 'reviewed').length,
    failed: subs.filter((s) => s.status === 'failed').length,
  }

  const rows = subs
    .filter((s) => section === 'all' || sectionOf(w, s.student) === section)
    .filter((s) =>
      filter === 'all' ? true : filter === 'failed' ? s.status === 'failed' : s.reviewStatus === filter,
    )
    .sort((a, b) => {
      if (sort === 'student') return (a.student ?? '~').localeCompare(b.student ?? '~')
      if (sort === 'uploaded') return b.uploadedAt.localeCompare(a.uploadedAt)
      return (b.result?.score ?? -1) - (a.result?.score ?? -1)
    })

  const tabs: [Filter, string][] = [
    ['all', 'All'],
    ['needs_review', 'Needs review'],
    ['follow_up', 'Follow up'],
    ['reviewed', 'Reviewed'],
    ['failed', 'Failed'],
  ]

  return (
    <Card className="flush">
      <div className="table-toolbar">
        <div className="tabs">
          {tabs.map(([key, label]) => (
            <button key={key} className={`tab ${filter === key ? 'active' : ''}`} onClick={() => setFilter(key)}>
              {label} <span className="count">{counts[key]}</span>
            </button>
          ))}
        </div>
        <div className="row">
        {showSections && sections.length > 1 && (
          <select value={section} onChange={(e) => setSection(e.target.value)} aria-label="Section">
            <option value="all">All sections</option>
            {sections.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
          </select>
        )}
        <label className="small muted sort">
          Sort by{' '}
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="score">AI similarity (high → low)</option>
            <option value="student">Student name</option>
            <option value="uploaded">Most recently uploaded</option>
          </select>
        </label>
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="muted pad">Nothing here.</p>
      ) : (
        <table className="table table-hover">
          <thead>
            <tr>
              <th>Student</th>
              {showSections && <th>Section</th>}
              <th>File</th>
              <th>Check</th>
              <th>AI similarity</th>
              <th>Review</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.id} onClick={() => navigate(`/submissions/${s.id}`)}>
                <td>
                  <strong className="nowrap">{s.student ?? 'Unassigned'}</strong>
                  {!s.studentConfirmed && <div className="small warn-text nowrap">Student not confirmed</div>}
                </td>
                {showSections && (
                  <td className="small nowrap" title={sectionName(s)}>
                    {sectionName(s) ? shortSection(sectionName(s)!) : <span className="muted">—</span>}
                  </td>
                )}
                <td className="file small">{s.fileName}</td>
                <td>
                  <CheckPill status={s.status} />
                  {s.status === 'failed' && s.error && (
                    <div className="small muted clip clip-sm" title={s.error}>
                      {s.error}
                    </div>
                  )}
                </td>
                <td>
                  {s.result && s.status === 'checked' ? (
                    <div className="score-cell">
                      <ScoreBadge score={s.result.score} />
                      <Bar value={s.result.score} tone={s.result.score >= 50 ? 'red' : s.result.score >= 20 ? 'warn' : 'green'} />
                    </div>
                  ) : (
                    <span className="muted">—</span>
                  )}
                </td>
                <td>
                  <ReviewPill status={s.reviewStatus} />
                  {s.note && (
                    <span className="note-dot" title={s.note}>
                      ✎
                    </span>
                  )}
                </td>
                <td className="right" onClick={(e) => e.stopPropagation()}>
                  {s.status === 'failed' ? (
                    <button className="btn btn-ghost btn-sm" onClick={() => retry(s.id)}>
                      ↻ Retry
                    </button>
                  ) : (
                    <Link to={`/submissions/${s.id}`} className="btn btn-ghost btn-sm">
                      Open
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Card>
  )
}

function SettingsModal({ assignment, w, onClose }: { assignment: Assignment; w: Workspace; onClose: () => void }) {
  const { updateAssignment, deleteAssignment } = useStore()
  const navigate = useNavigate()
  const [title, setTitle] = useState(assignment.title)
  const [dueDate, setDueDate] = useState(assignment.dueDate)

  const save = () => {
    updateAssignment(assignment.id, { title: title.trim() || assignment.title, dueDate })
    onClose()
  }

  const remove = () => {
    if (confirm('Delete this assignment and all of its submissions? This can’t be undone.')) {
      deleteAssignment(assignment.id)
      navigate(`/classes/${w.id}`)
    }
  }

  return (
    <Modal title="Assignment settings" onClose={onClose}>
      <div className="stack">
        <label className="field">
          <span>Title</span>
          <input value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
        <label className="field">
          <span>Due date</span>
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </label>
        <p className="small muted">
          The roster and graders belong to the class, not this assignment.{' '}
          <Link to={`/classes/${w.id}/roster`}>Edit the {w.name} roster</Link>
        </p>
        <div className="row between">
          <button className="btn btn-danger-ghost" onClick={remove}>
            Delete assignment
          </button>
          <div className="row">
            <button className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button className="btn btn-primary" onClick={save}>
              Save
            </button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
