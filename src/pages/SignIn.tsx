import { useState } from 'react'
import type { FormEvent } from 'react'
import { useStore } from '../store'

export function SignIn() {
  const { signIn, acceptEmailInvite, data } = useStore()
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [inviteId, setInviteId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (inviteId) {
      if (!name.trim()) return setError('Please enter your name.')
      acceptEmailInvite(inviteId, name)
      return
    }
    const res = signIn(email)
    if (res.ok) return
    if (res.reason === 'needs-name') setInviteId(res.inviteId)
    else
      setError(
        'That email isn’t on the list. Faculty: ask an administrator to invite you. Graders: ask your instructor for the class’s grader invite link.',
      )
  }

  return (
    <div className="auth">
      <div className="auth-card">
        <div className="brand brand-lg">
          <span className="brand-mark">AIE</span>
          <span className="brand-name">Essay Review</span>
        </div>
        <p className="muted">
          A review workspace for faculty and their graders to check student essays for possible AI generation.
        </p>

        <form onSubmit={submit} className="stack">
          {!inviteId ? (
            <label className="field">
              <span>Work email</span>
              <input
                type="email"
                required
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@university.edu"
              />
            </label>
          ) : (
            <>
              <div className="notice notice-ok">
                You’ve been invited. Welcome! Tell us your name to finish joining.
              </div>
              <label className="field">
                <span>Full name</span>
                <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Dr. Jane Doe" />
              </label>
            </>
          )}
          {error && <div className="notice notice-warn">{error}</div>}
          <button className="btn btn-primary btn-block">{inviteId ? 'Join workspace' : 'Continue'}</button>
        </form>

        <div className="demo-accounts">
          <p className="muted small">Demo accounts (mock sign-in, no password):</p>
          <div className="row wrap">
            {data.members.slice(0, 2).concat(data.members.filter((m) => m.role === 'grader').slice(0, 1)).map((m) => (
              <button key={m.id} className="btn btn-ghost btn-sm" onClick={() => signIn(m.email)}>
                {m.name} · {m.role}
              </button>
            ))}
            {data.invites
              .filter((i) => i.status === 'pending')
              .slice(0, 1)
              .map((i) => (
                <button
                  key={i.id}
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setEmail(i.email)
                    setInviteId(i.id)
                  }}
                >
                  Accept invite as {i.email}
                </button>
              ))}
          </div>
        </div>
      </div>
    </div>
  )
}
