import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { analyze, hash } from './detect'
import { guessStudent } from './matching'
import { createSeed, DATA_VERSION } from './seed'
import type { AppData, Assignment, Member, ReviewStatus, Role, Submission } from './types'

const STORAGE_KEY = 'aie-ux-data'
const MAX_CONCURRENT = 2

export const uid = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 9)}`
const token = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 8)}`
const nowIso = () => new Date().toISOString()

function load(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as AppData
      if (parsed.version === DATA_VERSION) {
        // Anything mid-check when the page closed goes back in the queue.
        parsed.submissions = parsed.submissions.map((s) =>
          s.status === 'checking' ? { ...s, status: 'queued' } : s,
        )
        return parsed
      }
    }
  } catch {
    /* fall through to seed */
  }
  return createSeed()
}

export interface UploadedFile {
  fileName: string
  text: string
  extractError?: string
}

type SignInResult =
  | { ok: true }
  | { ok: false; reason: 'needs-name'; inviteId: string }
  | { ok: false; reason: 'not-invited' }

function useAppState() {
  const [data, setData] = useState<AppData>(load)
  const timers = useRef(new Map<string, number>())

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  }, [data])

  const updateSub = useCallback((id: string, patch: Partial<Submission>) => {
    setData((d) => ({
      ...d,
      submissions: d.submissions.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }))
  }, [])

  // ---- Mock processing queue -------------------------------------------
  useEffect(() => {
    const checking = data.submissions.filter((s) => s.status === 'checking').length
    const slots = MAX_CONCURRENT - checking
    if (slots <= 0) return
    const next = data.submissions.filter((s) => s.status === 'queued').slice(0, slots)
    if (next.length === 0) return

    setData((d) => ({
      ...d,
      submissions: d.submissions.map((s) =>
        next.some((n) => n.id === s.id) ? { ...s, status: 'checking' } : s,
      ),
    }))

    for (const s of next) {
      const assignment = data.assignments.find((a) => a.id === s.assignmentId)
      const delay = 900 + (hash(s.id + s.attempts) % 1600)
      const t = window.setTimeout(() => {
        timers.current.delete(s.id)
        if (!s.text.trim()) {
          updateSub(s.id, {
            status: 'failed',
            error: 'No readable text was found in this file. Re-upload it as .docx, .txt or .md.',
          })
          return
        }
        // Simulate an occasional transient failure on the first attempt.
        if (s.attempts === 1 && hash(s.fileName) % 6 === 0) {
          updateSub(s.id, {
            status: 'failed',
            error: 'Detection service timed out. Retrying usually fixes this.',
          })
          return
        }
        updateSub(s.id, {
          status: 'checked',
          error: undefined,
          checkedAt: nowIso(),
          result: analyze(s.text, topicFrom(assignment)),
        })
      }, delay)
      timers.current.set(s.id, t)
    }
  }, [data.submissions, data.assignments, updateSub])

  useEffect(() => {
    const map = timers.current
    return () => map.forEach((t) => clearTimeout(t))
  }, [])

  // ---- Auth & membership ------------------------------------------------
  const currentUser = data.members.find((m) => m.id === data.currentUserId) ?? null

  const signIn = (email: string): SignInResult => {
    const e = email.trim().toLowerCase()
    const member = data.members.find((m) => m.email.toLowerCase() === e)
    if (member) {
      setData((d) => ({ ...d, currentUserId: member.id }))
      return { ok: true }
    }
    const invite = data.invites.find((i) => i.email.toLowerCase() === e && i.status === 'pending')
    if (invite) return { ok: false, reason: 'needs-name', inviteId: invite.id }
    return { ok: false, reason: 'not-invited' }
  }

  const acceptEmailInvite = (inviteId: string, name: string) => {
    setData((d) => {
      const inv = d.invites.find((i) => i.id === inviteId)
      if (!inv) return d
      const member: Member = {
        id: uid('m'),
        name: name.trim(),
        email: inv.email,
        role: inv.role,
        joinedAt: nowIso(),
        via: 'email-invite',
      }
      return {
        ...d,
        members: [...d.members, member],
        invites: d.invites.map((i) => (i.id === inviteId ? { ...i, status: 'accepted' } : i)),
        currentUserId: member.id,
      }
    })
  }

  const joinWithLink = (name: string, email: string): { ok: boolean; error?: string } => {
    const e = email.trim().toLowerCase()
    const existing = data.members.find((m) => m.email.toLowerCase() === e)
    if (existing) {
      setData((d) => ({ ...d, currentUserId: existing.id }))
      return { ok: true }
    }
    const member: Member = {
      id: uid('m'),
      name: name.trim(),
      email: e,
      role: 'lecturer',
      joinedAt: nowIso(),
      via: 'invite-link',
    }
    setData((d) => ({
      ...d,
      members: [...d.members, member],
      inviteLink: { ...d.inviteLink, uses: d.inviteLink.uses + 1 },
      currentUserId: member.id,
    }))
    return { ok: true }
  }

  const signOut = () => setData((d) => ({ ...d, currentUserId: null }))

  const sendInvite = (email: string, role: Role): { ok: boolean; error?: string } => {
    const e = email.trim().toLowerCase()
    if (data.members.some((m) => m.email.toLowerCase() === e))
      return { ok: false, error: 'That person already has access.' }
    if (data.invites.some((i) => i.email.toLowerCase() === e && i.status === 'pending'))
      return { ok: false, error: 'An invitation is already pending for that email.' }
    setData((d) => ({
      ...d,
      invites: [
        {
          id: uid('i'),
          email: e,
          role,
          token: token('inv'),
          sentAt: nowIso(),
          invitedBy: d.currentUserId ?? '',
          status: 'pending',
        },
        ...d.invites,
      ],
    }))
    return { ok: true }
  }

  const resendInvite = (id: string) =>
    setData((d) => ({
      ...d,
      invites: d.invites.map((i) => (i.id === id ? { ...i, sentAt: nowIso() } : i)),
    }))

  const revokeInvite = (id: string) =>
    setData((d) => ({
      ...d,
      invites: d.invites.map((i) => (i.id === id ? { ...i, status: 'revoked' } : i)),
    }))

  const regenerateLink = () =>
    setData((d) => ({
      ...d,
      inviteLink: { token: token('join'), createdAt: nowIso(), active: true, uses: 0 },
    }))

  const setLinkActive = (active: boolean) =>
    setData((d) => ({ ...d, inviteLink: { ...d.inviteLink, active } }))

  const setMemberRole = (id: string, role: Role) =>
    setData((d) => ({ ...d, members: d.members.map((m) => (m.id === id ? { ...m, role } : m)) }))

  const removeMember = (id: string) =>
    setData((d) => ({ ...d, members: d.members.filter((m) => m.id !== id) }))

  // ---- Assignments & submissions ----------------------------------------
  const createAssignment = (a: Pick<Assignment, 'title' | 'course' | 'dueDate' | 'roster'>) => {
    const assignment: Assignment = {
      ...a,
      id: uid('a'),
      ownerId: data.currentUserId ?? '',
      createdAt: nowIso(),
    }
    setData((d) => ({ ...d, assignments: [assignment, ...d.assignments] }))
    return assignment.id
  }

  const updateAssignment = (id: string, patch: Partial<Assignment>) =>
    setData((d) => ({
      ...d,
      assignments: d.assignments.map((a) => (a.id === id ? { ...a, ...patch } : a)),
    }))

  const deleteAssignment = (id: string) =>
    setData((d) => ({
      ...d,
      assignments: d.assignments.filter((a) => a.id !== id),
      submissions: d.submissions.filter((s) => s.assignmentId !== id),
    }))

  const addSubmissions = (assignmentId: string, files: UploadedFile[]) => {
    const assignment = data.assignments.find((a) => a.id === assignmentId)
    const roster = assignment?.roster ?? []
    const created: Submission[] = files.map((f) => {
      const { student, confidence } = guessStudent(f.fileName, f.text, roster)
      return {
        id: uid('s'),
        assignmentId,
        fileName: f.fileName,
        text: f.text,
        student,
        matchConfidence: confidence,
        studentConfirmed: confidence === 'high',
        status: f.extractError ? 'failed' : 'queued',
        error: f.extractError,
        attempts: 1,
        uploadedAt: nowIso(),
        reviewStatus: 'needs_review',
        note: '',
      }
    })
    setData((d) => ({ ...d, submissions: [...d.submissions, ...created] }))
    return created
  }

  const confirmStudent = (id: string, student: string) => {
    setData((d) => {
      const s = d.submissions.find((x) => x.id === id)
      const assignments = d.assignments.map((a) =>
        a.id === s?.assignmentId && !a.roster.includes(student)
          ? { ...a, roster: [...a.roster, student] }
          : a,
      )
      return {
        ...d,
        assignments,
        submissions: d.submissions.map((x) =>
          x.id === id ? { ...x, student, studentConfirmed: true } : x,
        ),
      }
    })
  }

  const retry = (id: string) => {
    const s = data.submissions.find((x) => x.id === id)
    if (!s) return
    updateSub(id, { status: 'queued', error: undefined, attempts: s.attempts + 1 })
  }

  const setReviewStatus = (id: string, reviewStatus: ReviewStatus) => updateSub(id, { reviewStatus })
  const setNote = (id: string, note: string) => updateSub(id, { note })

  const removeSubmission = (id: string) =>
    setData((d) => ({ ...d, submissions: d.submissions.filter((s) => s.id !== id) }))

  const resetDemo = () => {
    const seed = createSeed()
    seed.currentUserId = data.currentUserId
    if (!seed.members.some((m) => m.id === seed.currentUserId)) seed.currentUserId = null
    setData(seed)
  }

  return {
    data,
    currentUser,
    signIn,
    acceptEmailInvite,
    joinWithLink,
    signOut,
    sendInvite,
    resendInvite,
    revokeInvite,
    regenerateLink,
    setLinkActive,
    setMemberRole,
    removeMember,
    createAssignment,
    updateAssignment,
    deleteAssignment,
    addSubmissions,
    confirmStudent,
    retry,
    setReviewStatus,
    setNote,
    removeSubmission,
    resetDemo,
  }
}

function topicFrom(a?: Assignment) {
  if (!a) return 'the assigned topic'
  return a.title.replace(/^[^:]*:\s*/, '')
}

type Store = ReturnType<typeof useAppState>
const StoreContext = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const store = useAppState()
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
}

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used within StoreProvider')
  return ctx
}
