import { useState } from 'react'
import type { FormEvent } from 'react'
import { useStore } from '../store'
import { initials } from '../components/Layout'
import { Card, fmtDate, fmtRelative } from '../components/ui'
import type { Role } from '../types'

const joinUrl = (token: string) =>
  `${window.location.origin}${window.location.pathname}#/join/${token}`

const VIA_LABEL = { founder: 'Workspace creator', 'invite-link': 'Invite link', 'email-invite': 'Email invite' }

function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <button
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

export function Admin() {
  const s = useStore()
  const { data, currentUser } = s
  const [email, setEmail] = useState('')
  const [role, setRole] = useState<Role>('lecturer')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [query, setQuery] = useState('')

  const link = data.inviteLink
  const pending = data.invites.filter((i) => i.status === 'pending')
  const members = data.members.filter(
    (m) => !query || `${m.name} ${m.email}`.toLowerCase().includes(query.toLowerCase()),
  )
  const adminCount = data.members.filter((m) => m.role === 'admin').length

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
          <h1>People & access</h1>
          <p className="muted">
            This workspace is invite-only. Only people on the list below, or with a valid invitation,
            can sign in.
          </p>
        </div>
      </div>

      <div className="grid grid-2">
        <Card>
          <h2>Share an invite link</h2>
          <p className="muted small">
            Anyone with this link can join as a lecturer. Turn it off or regenerate it if it’s shared too widely.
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
              <button className="btn btn-ghost btn-sm" onClick={() => s.setLinkActive(!link.active)}>
                {link.active ? 'Turn off' : 'Turn on'}
              </button>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() =>
                  confirm('Regenerate the link? The current link will stop working.') && s.regenerateLink()
                }
              >
                Regenerate
              </button>
            </div>
          </div>
        </Card>

        <Card>
          <h2>Invite by email</h2>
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
            <select value={role} onChange={(e) => setRole(e.target.value as Role)}>
              <option value="lecturer">Lecturer</option>
              <option value="admin">Administrator</option>
            </select>
            <button className="btn btn-primary">Send invite</button>
          </form>
          {msg && <div className={`notice mt-sm small ${msg.ok ? 'notice-ok' : 'notice-warn'}`}>{msg.text}</div>}
          <p className="small muted mt-sm">Mock: no email is actually sent. Use “Copy link” below to share it.</p>
        </Card>
      </div>

      {pending.length > 0 && (
        <Card className="flush">
          <h2 className="pad-h">Pending invitations ({pending.length})</h2>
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
          <h2>Members ({data.members.length})</h2>
          <input placeholder="Search name or email" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Role</th>
              <th>Joined</th>
              <th>Joined via</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {members.map((m) => {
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
                      onChange={(e) => s.setMemberRole(m.id, e.target.value as Role)}
                    >
                      <option value="lecturer">Lecturer</option>
                      <option value="admin">Administrator</option>
                    </select>
                  </td>
                  <td className="small muted">{fmtDate(m.joinedAt)}</td>
                  <td className="small muted">{VIA_LABEL[m.via]}</td>
                  <td className="right">
                    {!isMe && (
                      <button
                        className="btn btn-danger-ghost btn-sm"
                        onClick={() => confirm(`Remove ${m.name}'s access?`) && s.removeMember(m.id)}
                      >
                        Remove access
                      </button>
                    )}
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
