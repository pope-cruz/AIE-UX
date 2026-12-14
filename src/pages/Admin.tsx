import { useState } from 'react'
import type { FormEvent } from 'react'
import { useStore } from '../store'
import { initials } from '../components/Layout'
import { Card, CopyButton, fmtDate, fmtRelative, joinUrl } from '../components/ui'
import type { FacultyRole } from '../types'

const VIA_LABEL = { founder: 'Created the workspace', 'grader-link': 'Started as a grader', 'email-invite': 'Email invite' }

/**
 * Faculty access: who can create classes. Graders are not managed here; each
 * instructor adds them to their own class through its grader invite link.
 */
export function Admin() {
  const s = useStore()
  const { data, currentUser } = s
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<FacultyRole>('lecturer')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [query, setQuery] = useState('')

  const faculty = data.members.filter((m) => m.role !== 'grader')
  const graderCount = data.members.length - faculty.length
  const pending = data.invites.filter((i) => i.status === 'pending' && !i.workspaceId)
  const rows = faculty.filter(
    (m) => !query || `${m.name} ${m.email}`.toLowerCase().includes(query.toLowerCase()),
  )
  const adminCount = faculty.filter((m) => m.role === 'admin').length
  const classesOf = (id: string) => data.workspaces.filter((w) => w.ownerId === id).length

  const invite = (e: FormEvent) => {
    e.preventDefault()
    const res = s.sendInvite(email, role)
    setMsg(res.ok ? { ok: true, text: `Invitation sent to ${email.trim()}.` } : { ok: false, text: res.error ?? 'Error' })
    if (res.ok) setEmail('')
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <h1>Faculty access</h1>
          <p className="muted">
            Faculty can create classes and invite their own graders. Sign-in is invite-only: only people below, or
            with a pending invitation, can get in.
          </p>
        </div>
      </div>

      <div className="grid grid-2">
        <Card>
          <h2>Invite faculty</h2>
          <p className="muted small">Send a personal invitation to a colleague’s work email.</p>
          <form onSubmit={invite} className="row wrap">
            <input
              type="email"
              required
              className="grow"
              placeholder="colleague@university.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <select value={role} onChange={(e) => setRole(e.target.value as FacultyRole)}>
              <option value="lecturer">Lecturer</option>
              <option value="admin">Administrator</option>
            </select>
            <button className="btn btn-primary">Send invite</button>
          </form>
          {msg && <div className={`notice mt-sm small ${msg.ok ? 'notice-ok' : 'notice-warn'}`}>{msg.text}</div>}
          <p className="small muted mt-sm">Mock: no email is actually sent. Use “Copy link” below to share it.</p>
        </Card>

        <Card>
          <h2>Graders</h2>
          <p className="muted small">
            TAs and graders aren’t invited here. Each class has its own <strong>grader invite link</strong> on its
            Graders tab, so a grader only ever sees the classes (and sections) they were added to.
          </p>
          <p className="small">
            <strong>{graderCount}</strong> grader account{graderCount === 1 ? '' : 's'} across{' '}
            <strong>{data.workspaces.length}</strong> class{data.workspaces.length === 1 ? '' : 'es'}.
          </p>
        </Card>
      </div>

      {pending.length > 0 && (
        <Card className="flush">
          <h2 className="pad-h">Pending faculty invitations ({pending.length})</h2>
          <table className="table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Role</th>
                <th>Sent</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {pending.map((i) => (
                <tr key={i.id}>
                  <td>{i.email}</td>
                  <td className="cap">{i.role}</td>
                  <td className="small muted">{fmtRelative(i.sentAt)}</td>
                  <td className="right">
                    <div className="row end">
                      <CopyButton text={joinUrl(i.token)} label="Copy link" />
                      <button className="btn btn-ghost btn-sm" onClick={() => s.resendInvite(i.id)}>
                        Resend
                      </button>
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

      <Card className="flush">
        <div className="table-toolbar">
          <h2>Faculty ({faculty.length})</h2>
          <input placeholder="Search name or email" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th>Classes</th>
              <th>Joined</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((m) => {
              const isMe = m.id === currentUser?.id
              const lastAdmin = m.role === 'admin' && adminCount === 1
              return (
                <tr key={m.id}>
                  <td>
                    <div className="person">
                      <span className="avatar" aria-hidden>{initials(m.name)}</span>
                      <div>
                        <strong>{m.name}</strong> {isMe && <span className="chip chip-sm">You</span>}
                        <div className="small muted">{m.email}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <select
                      value={m.role}
                      disabled={lastAdmin}
                      title={lastAdmin ? 'The workspace needs at least one administrator' : undefined}
                      onChange={(e) => s.setMemberRole(m.id, e.target.value as FacultyRole)}
                    >
                      <option value="lecturer">Lecturer</option>
                      <option value="admin">Administrator</option>
                    </select>
                  </td>
                  <td className="small">{classesOf(m.id)}</td>
                  <td className="small muted">
                    {fmtDate(m.joinedAt)} · {VIA_LABEL[m.via]}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </Card>

      <div className="row end">
        <button
          className="btn btn-link btn-sm"
          onClick={() => confirm('Reset all demo data in this browser?') && s.resetDemo()}
        >
          Reset demo data
        </button>
      </div>
    </div>
  )
}
