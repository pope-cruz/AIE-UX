import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useStore } from '../store'

/** Landing page for both the shared invite link and personal email-invite links. */
export function Join() {
  const { token = '' } = useParams()
  const { data, currentUser, joinWithLink, acceptEmailInvite } = useStore()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')

  const emailInvite = data.invites.find((i) => i.token === token)
  const isLink = data.inviteLink.token === token

  if (currentUser) return <Navigate to="/" replace />

  let problem = ''
  if (emailInvite && emailInvite.status !== 'pending')
    problem = emailInvite.status === 'revoked' ? 'This invitation was revoked.' : 'This invitation was already used.'
  else if (isLink && !data.inviteLink.active) problem = 'This invite link has been turned off by an administrator.'
  else if (!emailInvite && !isLink) problem = 'This invite link is invalid or has expired.'

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError('Please enter your name.')
    if (emailInvite) return acceptEmailInvite(emailInvite.id, name)
    const res = joinWithLink(name, email)
    if (!res.ok) setError(res.error ?? 'Something went wrong.')
  }

  return (
    <div className="auth">
      <div className="auth-card">
        <div className="brand brand-lg">
          <span className="brand-mark">AIE</span>
          <span className="brand-name">Essay Review</span>
        </div>
        {problem ? (
          <>
            <div className="notice notice-warn">{problem}</div>
            <p className="muted">Ask an administrator for a new invitation.</p>
            <Link to="/" className="btn btn-ghost">
              Back to sign in
            </Link>
          </>
        ) : (
          <form onSubmit={submit} className="stack">
            <h2>You’re invited to join</h2>
            <p className="muted">
              {emailInvite
                ? `This invitation is for ${emailInvite.email}.`
                : 'Faculty and academics with this link can create an account.'}
            </p>
            <label className="field">
              <span>Full name</span>
              <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Dr. Jane Doe" />
            </label>
            {!emailInvite && (
              <label className="field">
                <span>Work email</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@university.edu"
                />
              </label>
            )}
            {error && <div className="notice notice-warn">{error}</div>}
            <button className="btn btn-primary btn-block">Join workspace</button>
          </form>
        )}
      </div>
    </div>
  )
}
