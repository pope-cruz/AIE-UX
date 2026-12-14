import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useStore } from '../store'

/** Landing page for a class's grader invite link and for personal email invitations. */
export function Join() {
  const { token = '' } = useParams()
  const { data, currentUser, joinAsGrader, acceptEmailInvite, accessTo } = useStore()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')

  const emailInvite = data.invites.find((i) => i.token === token)
  const linkClass = data.workspaces.find((w) => w.graderLink.token === token)
  const inviteClass = data.workspaces.find((w) => w.id === emailInvite?.workspaceId)
  const forClass = linkClass ?? inviteClass
  const instructor = data.members.find((m) => m.id === forClass?.ownerId)

  if (currentUser && !linkClass) return <Navigate to="/" replace />
  // Already in the class (including right after joining): go straight there.
  if (currentUser && linkClass && accessTo(linkClass)) return <Navigate to={`/classes/${linkClass.id}`} replace />

  let problem = ''
  if (emailInvite && emailInvite.status !== 'pending')
    problem = emailInvite.status === 'revoked' ? 'This invitation was revoked.' : 'This invitation was already used.'
  else if (linkClass && !linkClass.graderLink.active) problem = 'This grader invite link has been turned off by the instructor.'
  else if (!emailInvite && !linkClass) problem = 'This invite link is invalid or has expired.'

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (emailInvite) {
      if (!name.trim()) return setError('Please enter your name.')
      return acceptEmailInvite(emailInvite.id, name)
    }
    if (!linkClass) return
    if (currentUser) return joinAsGrader(linkClass.id, currentUser.name, currentUser.email)
    if (!name.trim()) return setError('Please enter your name.')
    joinAsGrader(linkClass.id, name, email)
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
            <p className="muted">Ask {linkClass ? 'the instructor' : 'an administrator'} for a new invitation.</p>
            <Link to="/" className="btn btn-ghost">
              {currentUser ? 'Back to classes' : 'Back to sign in'}
            </Link>
          </>
        ) : (
          <form onSubmit={submit} className="stack">
            {forClass ? (
              <>
                <div className="eyebrow">Grader invitation</div>
                <h2>Grade for {forClass.name}</h2>
                <p className="muted">
                  {instructor ? `${instructor.name} invited you` : 'You’re invited'} to review submissions for this
                  class{forClass.term ? ` (${forClass.term})` : ''}. You’ll only see this class, and the instructor
                  chooses which sections.
                  {emailInvite && ` This invitation is for ${emailInvite.email}.`}
                </p>
              </>
            ) : (
              <>
                <h2>You’re invited to join as faculty</h2>
                <p className="muted">This invitation is for {emailInvite?.email}.</p>
              </>
            )}
            {currentUser && linkClass ? (
              <div className="notice small">
                You’re signed in as <strong>{currentUser.email}</strong>. Joining adds this class to your account.
              </div>
            ) : (
            <>
            <label className="field">
              <span>Full name</span>
              <input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={forClass ? 'Jane Doe' : 'Dr. Jane Doe'} />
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
            </>
            )}
            {error && <div className="notice notice-warn">{error}</div>}
            <button className="btn btn-primary btn-block">{forClass ? 'Join as grader' : 'Join as faculty'}</button>
          </form>
        )}
      </div>
    </div>
  )
}
