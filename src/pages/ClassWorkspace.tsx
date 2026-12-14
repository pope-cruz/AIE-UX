import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom'
import { useStore } from '../store'
import { batchStats } from '../stats'
import { initials } from '../components/Layout'
import { Bar, Card, CopyButton, Empty, Modal, ScoreBadge, fmtDate, fmtRelative, joinUrl } from '../components/ui'
import { parseRoster } from '../roster'
import type { Section, Workspace } from '../types'

type Tab = 'assignments' | 'roster' | 'graders'

export function ClassWorkspace({ tab }: { tab: Tab }) {
  const { id } = useParams()
  const { data, accessTo } = useStore()
  const w = data.workspaces.find((x) => x.id === id)
  const role = accessTo(w)
  const [settings, setSettings] = useState(false)

  if (!w || !role)
    return (
      <div className="page">
        <Empty title="Class not found">
          <Link to="/" className="btn btn-ghost">Back to classes</Link>
        </Empty>
      </div>
    )

  const isOwner = role === 'owner'
  const owner = data.members.find((m) => m.id === w.ownerId)

  return (
    <div className="page">
      <div className="crumbs">
        <Link to="/">Classes</Link> <span>/</span> <span>{w.name}</span>
      </div>
      <div className="page-head">
        <div>
          <div className="eyebrow">{w.term || 'No term'}</div>
          <h1>{w.name}</h1>
          <p className="muted">
            {w.sections.length} section{w.sections.length === 1 ? '' : 's'} · {w.roster.length} students ·{' '}
            {w.graders.length} grader{w.graders.length === 1 ? '' : 's'}
            {!isOwner && owner && ` · Instructor: ${owner.name}`}
          </p>
        </div>
        {isOwner && (
          <button className="btn btn-ghost" onClick={() => setSettings(true)}>
            Class settings
          </button>
        )}
      </div>

      <nav className="page-tabs">
        <NavLink to={`/classes/${w.id}`} end>
          Assignments
        </NavLink>
        <NavLink to={`/classes/${w.id}/roster`}>Roster & sections</NavLink>
        {isOwner && (
          <NavLink to={`/classes/${w.id}/graders`}>
            Graders <span className="count">{w.graders.length}</span>
          </NavLink>
        )}
      </nav>

      {tab === 'assignments' && <AssignmentsTab w={w} isOwner={isOwner} />}
      {tab === 'roster' && <RosterTab w={w} isOwner={isOwner} />}
      {tab === 'graders' && (isOwner ? <GradersTab w={w} /> : <p className="muted">Only the instructor manages graders.</p>)}

      {settings && <ClassSettingsModal w={w} onClose={() => setSettings(false)} />}
    </div>
  )
}

// ---- Assignments ----------------------------------------------------------

function AssignmentsTab({ w, isOwner }: { w: Workspace; isOwner: boolean }) {
  const { data, canSeeSubmission } = useStore()
  const [creating, setCreating] = useState(false)
  const assignments = data.assignments.filter((a) => a.workspaceId === w.id)

  return (
    <>
      {isOwner && assignments.length > 0 && (
        <div className="row end">
          <button className="btn btn-primary" onClick={() => setCreating(true)}>
            + New assignment
          </button>
        </div>
      )}
      {assignments.length === 0 ? (
        <Empty title="No assignments yet">
          {isOwner ? (
            <>
              <p className="muted">
                Assignments use this class’s roster ({w.roster.length} students), so there’s nothing to re-enter.
              </p>
              <button className="btn btn-primary" onClick={() => setCreating(true)}>
                Create the first assignment
              </button>
            </>
          ) : (
            <p className="muted">The instructor hasn’t created any assignments yet.</p>
          )}
        </Empty>
      ) : (
        <div className="grid">
          {assignments.map((a) => {
            const st = batchStats(data.submissions.filter((s) => s.assignmentId === a.id && canSeeSubmission(w, s)))
            const processed = st.checked + st.failed
            return (
              <Link key={a.id} to={`/assignments/${a.id}`} className="card card-link assignment-card">
                <h3>{a.title}</h3>
                <div className="muted small">Due {fmtDate(a.dueDate)}</div>
                {st.total === 0 ? (
                  <p className="muted small">No submissions yet.</p>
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
      {creating && <NewAssignmentModal w={w} onClose={() => setCreating(false)} />}
    </>
  )
}

function NewAssignmentModal({ w, onClose }: { w: Workspace; onClose: () => void }) {
  const { createAssignment } = useStore()
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [dueDate, setDueDate] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const id = createAssignment({ workspaceId: w.id, title: title.trim(), dueDate })
    navigate(`/assignments/${id}`)
  }

  return (
    <Modal title="New assignment" onClose={onClose}>
      <form className="stack" onSubmit={submit}>
        <label className="field">
          <span>Assignment title</span>
          <input required autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Essay 2: Climate & Policy" />
        </label>
        <label className="field">
          <span>Due date</span>
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </label>
        <div className="notice small">
          Uses the {w.name} roster: {w.roster.length} students across {w.sections.length} section
          {w.sections.length === 1 ? '' : 's'}. Graders see this assignment automatically.
        </div>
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

// ---- Roster & sections ------------------------------------------------------

const NO_SECTION = '__none__'

function RosterTab({ w, isOwner }: { w: Workspace; isOwner: boolean }) {
  const s = useStore()
  const { data, visibleSections } = s
  const allowed = visibleSections(w)
  const [filter, setFilter] = useState<string>('all')
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)

  const sections = allowed ? w.sections.filter((x) => allowed.includes(x.id)) : w.sections
  const inScope = w.roster.filter((r) => !allowed || (r.sectionId !== null && allowed.includes(r.sectionId)))
  const rows = inScope
    .filter((r) => (filter === 'all' ? true : filter === NO_SECTION ? r.sectionId === null : r.sectionId === filter))
    .filter((r) => !query || r.name.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name))
  const unplaced = w.roster.filter((r) => r.sectionId === null).length

  const gradersFor = (sec: Section) =>
    w.graders
      .filter((g) => g.sectionIds.length === 0 || g.sectionIds.includes(sec.id))
      .map((g) => data.members.find((m) => m.id === g.memberId)?.name)
      .filter(Boolean)

  return (
    <>
      <Card className="flush">
        <div className="table-toolbar">
          <h2>Sections ({sections.length})</h2>
          {isOwner && <AddSection w={w} />}
        </div>
        <table className="table">
          <thead>
            <tr>
              <th>Section</th>
              <th>Students</th>
              <th>Graders</th>
              {isOwner && <th />}
            </tr>
          </thead>
          <tbody>
            {sections.map((sec) => (
              <SectionRow key={sec.id} w={w} sec={sec} graders={gradersFor(sec) as string[]} isOwner={isOwner} />
            ))}
          </tbody>
        </table>
      </Card>

      <Card className="flush">
        <div className="table-toolbar">
          <h2>
            {allowed ? 'Your students' : 'Class roster'} ({inScope.length})
          </h2>
          <div className="row wrap">
            <input placeholder="Search students" value={query} onChange={(e) => setQuery(e.target.value)} />
            {(sections.length > 1 || (isOwner && unplaced > 0)) && (
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">All sections</option>
              {sections.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
              {isOwner && unplaced > 0 && <option value={NO_SECTION}>No section ({unplaced})</option>}
            </select>
            )}
            {isOwner && (
              <button className="btn btn-primary btn-sm" onClick={() => setAdding(!adding)}>
                {adding ? 'Done adding' : '+ Add students'}
              </button>
            )}
          </div>
        </div>
        {adding && <AddStudents w={w} defaultSection={filter !== 'all' && filter !== NO_SECTION ? filter : null} />}
        {isOwner && unplaced > 0 && !adding && (
          <div className="notice notice-warn small pad-notice">
            {unplaced} student{unplaced === 1 ? ' isn’t' : 's aren’t'} in a section yet. Graders limited to
            specific sections won’t see their submissions.
          </div>
        )}
        {rows.length === 0 ? (
          <p className="muted pad">{w.roster.length === 0 ? 'No students yet. Add the roster once here and every assignment uses it.' : 'No students match.'}</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Section</th>
                {isOwner && <th />}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>
                    <strong>{r.name}</strong>
                  </td>
                  <td>
                    {isOwner ? (
                      <select
                        value={r.sectionId ?? ''}
                        onChange={(e) => s.setStudentSection(w.id, r.id, e.target.value || null)}
                      >
                        <option value="">No section</option>
                        {w.sections.map((x) => (
                          <option key={x.id} value={x.id}>
                            {x.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="small">{w.sections.find((x) => x.id === r.sectionId)?.name ?? '—'}</span>
                    )}
                  </td>
                  {isOwner && (
                    <td className="right">
                      <button
                        className="btn btn-danger-ghost btn-sm"
                        onClick={() => confirm(`Remove ${r.name} from the roster?`) && s.removeStudent(w.id, r.id)}
                      >
                        Remove
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </>
  )
}

function SectionRow({ w, sec, graders, isOwner }: { w: Workspace; sec: Section; graders: string[]; isOwner: boolean }) {
  const { renameSection, removeSection } = useStore()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(sec.name)
  const count = w.roster.filter((r) => r.sectionId === sec.id).length

  return (
    <tr>
      <td>
        {editing ? (
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault()
              if (name.trim()) renameSection(w.id, sec.id, name.trim())
              setEditing(false)
            }}
          >
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} />
            <button className="btn btn-primary btn-sm">Save</button>
          </form>
        ) : (
          <strong>{sec.name}</strong>
        )}
      </td>
      <td>{count}</td>
      <td className="small">{graders.length ? graders.join(', ') : <span className="muted">None yet</span>}</td>
      {isOwner && (
        <td className="right">
          <div className="row end">
            {!editing && (
              <button className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}>
                Rename
              </button>
            )}
            <button
              className="btn btn-danger-ghost btn-sm"
              disabled={w.sections.length === 1}
              title={w.sections.length === 1 ? 'A class needs at least one section' : undefined}
              onClick={() =>
                confirm(`Remove ${sec.name}? Its ${count} students stay on the roster without a section.`) &&
                removeSection(w.id, sec.id)
              }
            >
              Remove
            </button>
          </div>
        </td>
      )}
    </tr>
  )
}

function AddSection({ w }: { w: Workspace }) {
  const { addSection } = useStore()
  const [name, setName] = useState('')
  return (
    <form
      className="row"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return
        addSection(w.id, name.trim())
        setName('')
      }}
    >
      <input placeholder={`Section 00${w.sections.length + 1}`} value={name} onChange={(e) => setName(e.target.value)} />
      <button className="btn btn-ghost btn-sm">+ Add section</button>
    </form>
  )
}

function AddStudents({ w, defaultSection }: { w: Workspace; defaultSection: string | null }) {
  const { addStudents } = useStore()
  const [text, setText] = useState('')
  const [section, setSection] = useState<string>(defaultSection ?? w.sections[0]?.id ?? '')
  const [msg, setMsg] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const parsed = parseRoster(text)
    // Lines with ", section" go to that section; the rest go to the selected one.
    const groups = new Map<string | null, string[]>()
    for (const r of parsed) {
      const named = r.section
        ? w.sections.find(
            (x) => x.name.toLowerCase() === r.section!.toLowerCase() || x.name.toLowerCase().endsWith(` ${r.section!.toLowerCase()}`),
          )?.id
        : undefined
      const target = named ?? (section || null)
      groups.set(target, [...(groups.get(target) ?? []), r.name])
    }
    let added = 0
    groups.forEach((names, sec) => (added += addStudents(w.id, names, sec)))
    const skipped = parsed.length - added
    setMsg(`Added ${added} student${added === 1 ? '' : 's'}${skipped ? ` · ${skipped} already on the roster` : ''}.`)
    setText('')
  }

  return (
    <form className="add-students" onSubmit={submit}>
      <textarea
        rows={4}
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={'Paste names, one per line. Add “, 002” to put someone in a specific section.\nMaya Johnson\nDaniel Okafor, 002'}
      />
      <div className="row between wrap">
        <label className="small muted row">
          Add to
          <select value={section} onChange={(e) => setSection(e.target.value)}>
            {w.sections.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name}
              </option>
            ))}
            <option value="">No section</option>
          </select>
        </label>
        <div className="row">
          {msg && <span className="small muted">{msg}</span>}
          <button className="btn btn-primary btn-sm" disabled={!text.trim()}>
            Add to roster
          </button>
        </div>
      </div>
    </form>
  )
}

// ---- Graders ----------------------------------------------------------------

function SectionPicker({
  sections,
  value,
  onChange,
}: {
  sections: Section[]
  value: string[]
  onChange: (ids: string[]) => void
}) {
  const all = value.length === 0
  return (
    <div className="section-picker">
      <button type="button" className={`toggle ${all ? 'on' : ''}`} onClick={() => onChange([])}>
        All sections
      </button>
      {sections.map((x) => {
        const on = value.includes(x.id)
        return (
          <button
            type="button"
            key={x.id}
            className={`toggle ${on ? 'on' : ''}`}
            onClick={() => {
              const next = on ? value.filter((v) => v !== x.id) : [...value, x.id]
              onChange(next.length === sections.length ? [] : next)
            }}
          >
            {x.name}
          </button>
        )
      })}
    </div>
  )
}

function GradersTab({ w }: { w: Workspace }) {
  const s = useStore()
  const { data } = s
  const link = w.graderLink
  const [email, setEmail] = useState('')
  const [sections, setSections] = useState<string[]>([])
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const pending = data.invites.filter((i) => i.workspaceId === w.id && i.status === 'pending')

  const invite = (e: FormEvent) => {
    e.preventDefault()
    const res = s.inviteGrader(w.id, email, sections)
    setMsg(
      res.ok
        ? { ok: true, text: res.added ? `${email.trim()} already has an account and was added as a grader.` : `Invitation sent to ${email.trim()}.` }
        : { ok: false, text: res.error ?? 'Error' },
    )
    if (res.ok) setEmail('')
  }

  const sectionNames = (ids: string[]) =>
    ids.length === 0 ? 'All sections' : ids.map((id) => w.sections.find((x) => x.id === id)?.name).filter(Boolean).join(', ')

  return (
    <>
      <div className="grid grid-2">
        <Card>
          <h2>Grader invite link</h2>
          <p className="muted small">
            Share with your TAs and graders. Anyone who opens it joins <strong>this class only</strong> as a grader:
            they can review submissions, but can’t change the roster or invite others. New graders see all sections
            until you narrow it below.
          </p>
          <div className={`link-box ${link.active ? '' : 'disabled'}`}>
            <code>{joinUrl(link.token)}</code>
            {link.active && <CopyButton text={joinUrl(link.token)} />}
          </div>
          <div className="row between mt-sm">
            <span className="small muted">
              {link.active ? 'Active' : 'Turned off'} · created {fmtDate(link.createdAt)} · used {link.uses}×
            </span>
            <div className="row">
              <button className="btn btn-ghost btn-sm" onClick={() => s.setGraderLinkActive(w.id, !link.active)}>
                {link.active ? 'Turn off' : 'Turn on'}
              </button>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() =>
                  confirm('Regenerate the grader link? The current link will stop working.') && s.regenerateGraderLink(w.id)
                }
              >
                Regenerate
              </button>
            </div>
          </div>
        </Card>

        <Card>
          <h2>Add a grader by email</h2>
          <p className="muted small">
            Pick their sections now. If they already use AIE (for another class, or as faculty) they’re added right
            away.
          </p>
          <form onSubmit={invite} className="stack">
            <div className="row">
              <input
                type="email"
                required
                className="grow"
                placeholder="grader@university.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <button className="btn btn-primary">Add grader</button>
            </div>
            <SectionPicker sections={w.sections} value={sections} onChange={setSections} />
          </form>
          {msg && <div className={`notice mt-sm small ${msg.ok ? 'notice-ok' : 'notice-warn'}`}>{msg.text}</div>}
        </Card>
      </div>

      <Card className="flush">
        <div className="table-toolbar">
          <h2>Graders ({w.graders.length})</h2>
          <span className="small muted">Choose which sections each grader can see.</span>
        </div>
        {w.graders.length === 0 ? (
          <p className="muted pad">No graders yet. Share the grader invite link or add someone by email.</p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Grader</th>
                <th>Can see</th>
                <th>Added</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {w.graders.map((g) => {
                const m = data.members.find((x) => x.id === g.memberId)
                if (!m) return null
                return (
                  <tr key={g.memberId}>
                    <td>
                      <div className="person">
                        <span className="avatar" aria-hidden>
                          {initials(m.name)}
                        </span>
                        <div>
                          <strong>{m.name}</strong>
                          {m.role !== 'grader' && <span className="chip chip-sm">Faculty</span>}
                          <div className="small muted">{m.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <SectionPicker
                        sections={w.sections}
                        value={g.sectionIds}
                        onChange={(ids) => s.setGraderSections(w.id, g.memberId, ids)}
                      />
                    </td>
                    <td className="small muted">{fmtRelative(g.addedAt)}</td>
                    <td className="right">
                      <button
                        className="btn btn-danger-ghost btn-sm"
                        onClick={() => confirm(`Remove ${m.name} as a grader for ${w.name}?`) && s.removeGrader(w.id, m.id)}
                      >
                        Remove from class
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </Card>

      {pending.length > 0 && (
        <Card className="flush">
          <h2 className="pad-h">Pending grader invitations ({pending.length})</h2>
          <table className="table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Sections</th>
                <th>Sent</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {pending.map((i) => (
                <tr key={i.id}>
                  <td>{i.email}</td>
                  <td className="small">{sectionNames(i.sectionIds ?? [])}</td>
                  <td className="small muted">{fmtRelative(i.sentAt)}</td>
                  <td className="right">
                    <div className="row end">
                      <CopyButton text={joinUrl(i.token)} label="Copy link" />
                      <button className="btn btn-danger-ghost btn-sm" onClick={() => s.revokeInvite(i.id)}>
                        Revoke
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </>
  )
}

// ---- Settings -----------------------------------------------------------------

function ClassSettingsModal({ w, onClose }: { w: Workspace; onClose: () => void }) {
  const { renameWorkspace, deleteWorkspace, data } = useStore()
  const navigate = useNavigate()
  const [name, setName] = useState(w.name)
  const [term, setTerm] = useState(w.term)
  const count = data.assignments.filter((a) => a.workspaceId === w.id).length

  return (
    <Modal title="Class settings" onClose={onClose}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          renameWorkspace(w.id, name.trim() || w.name, term.trim())
          onClose()
        }}
      >
        <div className="row">
          <label className="field grow">
            <span>Class name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="field">
            <span>Term</span>
            <input value={term} onChange={(e) => setTerm(e.target.value)} />
          </label>
        </div>
        <div className="row between">
          <button
            type="button"
            className="btn btn-danger-ghost"
            onClick={() => {
              if (confirm(`Delete ${w.name}, its ${count} assignment${count === 1 ? '' : 's'} and every submission? This can’t be undone.`)) {
                deleteWorkspace(w.id)
                navigate('/')
              }
            }}
          >
            Delete class
          </button>
          <div className="row">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button className="btn btn-primary">Save</button>
          </div>
        </div>
      </form>
    </Modal>
  )
}
