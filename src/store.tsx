import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { analyze, hash } from './detect'
import { guessStudent } from './matching'
import { createSeed, DATA_VERSION } from './seed'
import type {
  AppData,
  Assignment,
  FacultyRole,
  Member,
  ReviewStatus,
  RosterStudent,
  Submission,
  Workspace,
  WorkspaceGrader,
} from './types'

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

  // ---- Access -----------------------------------------------------------
  const currentUser = data.members.find((m) => m.id === data.currentUserId) ?? null

  /** 'owner' manages the class; 'grader' reviews submissions in their sections. */
  const accessTo = (w: Workspace | undefined): 'owner' | 'grader' | null => {
    if (!w || !currentUser) return null
    if (w.ownerId === currentUser.id) return 'owner'
    if (w.graders.some((g) => g.memberId === currentUser.id)) return 'grader'
    return null
  }

  const myWorkspaces = data.workspaces.filter((w) => accessTo(w) !== null)

  const workspaceOf = (assignmentId: string | undefined) => {
    const a = data.assignments.find((x) => x.id === assignmentId)
    return a ? data.workspaces.find((w) => w.id === a.workspaceId) : undefined
  }

  const sectionOf = (w: Workspace, studentName: string | null) =>
    studentName ? (w.roster.find((r) => r.name === studentName)?.sectionId ?? null) : null

  /** The sections the current user may see in a class, or null for all of them. */
  const visibleSections = (w: Workspace): string[] | null => {
    if (accessTo(w) === 'owner') return null
    const g = w.graders.find((x) => x.memberId === currentUser?.id)
    return g && g.sectionIds.length ? g.sectionIds : null
  }

  const canSeeSubmission = (w: Workspace, s: Submission) => {
    if (!accessTo(w)) return false
    const allowed = visibleSections(w)
    if (!allowed || s.student === null) return true // unmatched files stay visible so anyone can match them
    const sec = sectionOf(w, s.student)
    return sec !== null && allowed.includes(sec)
  }

  // ---- Sign-in & joining ------------------------------------------------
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

  const addGrader = (w: Workspace, memberId: string, sectionIds: string[]): Workspace => {
    if (w.ownerId === memberId || w.graders.some((g) => g.memberId === memberId)) return w
    const g: WorkspaceGrader = { memberId, sectionIds, addedAt: nowIso() }
    return { ...w, graders: [...w.graders, g] }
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
        workspaces: inv.workspaceId
          ? d.workspaces.map((w) => (w.id === inv.workspaceId ? addGrader(w, member.id, inv.sectionIds ?? []) : w))
          : d.workspaces,
        invites: d.invites.map((i) => (i.id === inviteId ? { ...i, status: 'accepted' } : i)),
        currentUserId: member.id,
      }
    })
  }

  /** Join a class as a grader through its grader invite link. */
  const joinAsGrader = (workspaceId: string, name: string, email: string) => {
    const e = email.trim().toLowerCase()
    setData((d) => {
      const existing = d.members.find((m) => m.email.toLowerCase() === e)
      const member: Member = existing ?? {
        id: uid('m'),
        name: name.trim(),
        email: e,
        role: 'grader',
        joinedAt: nowIso(),
        via: 'grader-link',
      }
      return {
        ...d,
        members: existing ? d.members : [...d.members, member],
        workspaces: d.workspaces.map((w) =>
          w.id === workspaceId
            ? { ...addGrader(w, member.id, []), graderLink: { ...w.graderLink, uses: w.graderLink.uses + 1 } }
            : w,
        ),
        currentUserId: member.id,
      }
    })
  }

  const signOut = () => setData((d) => ({ ...d, currentUserId: null }))

  // ---- Faculty access (admin) -------------------------------------------
  const sendInvite = (email: string, role: FacultyRole): { ok: boolean; error?: string } => {
    const e = email.trim().toLowerCase()
    const existing = data.members.find((m) => m.email.toLowerCase() === e)
    if (existing && existing.role !== 'grader') return { ok: false, error: 'That person is already on the faculty list.' }
    if (existing) {
      // A grader becoming faculty keeps their account and classes.
      setData((d) => ({ ...d, members: d.members.map((m) => (m.id === existing.id ? { ...m, role } : m)) }))
      return { ok: true }
    }
    if (data.invites.some((i) => i.email.toLowerCase() === e && i.status === 'pending'))
      return { ok: false, error: 'An invitation is already pending for that email.' }
    setData((d) => ({
      ...d,
      invites: [
        { id: uid('i'), email: e, role, token: token('inv'), sentAt: nowIso(), invitedBy: d.currentUserId ?? '', status: 'pending' },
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

  const setMemberRole = (id: string, role: FacultyRole) =>
    setData((d) => ({ ...d, members: d.members.map((m) => (m.id === id ? { ...m, role } : m)) }))

  // ---- Class workspaces --------------------------------------------------
  const updateWorkspace = (id: string, fn: (w: Workspace) => Workspace) =>
    setData((d) => ({ ...d, workspaces: d.workspaces.map((w) => (w.id === id ? fn(w) : w)) }))

  const createWorkspace = (input: {
    name: string
    term: string
    sections: string[]
    roster: { name: string; section: string | null }[]
  }) => {
    const sectionNames = input.sections.length ? input.sections : ['Section 1']
    const sections = sectionNames.map((name) => ({ id: uid('sec'), name }))
    const findSection = (label: string | null) =>
      label ? (sections.find((x) => x.name.toLowerCase() === label.toLowerCase() || x.name.toLowerCase().endsWith(` ${label.toLowerCase()}`))?.id ?? null) : null
    const w: Workspace = {
      id: uid('w'),
      ownerId: data.currentUserId ?? '',
      name: input.name,
      term: input.term,
      sections,
      roster: input.roster.map((r) => ({
        id: uid('st'),
        name: r.name,
        sectionId: findSection(r.section) ?? (sections.length === 1 ? sections[0].id : null),
      })),
      graders: [],
      graderLink: { token: token('grade'), createdAt: nowIso(), active: true, uses: 0 },
      createdAt: nowIso(),
    }
    setData((d) => ({ ...d, workspaces: [w, ...d.workspaces] }))
    return w.id
  }

  const renameWorkspace = (id: string, name: string, term: string) =>
    updateWorkspace(id, (w) => ({ ...w, name, term }))

  const deleteWorkspace = (id: string) =>
    setData((d) => {
      const gone = new Set(d.assignments.filter((a) => a.workspaceId === id).map((a) => a.id))
      return {
        ...d,
        workspaces: d.workspaces.filter((w) => w.id !== id),
        assignments: d.assignments.filter((a) => !gone.has(a.id)),
        submissions: d.submissions.filter((s) => !gone.has(s.assignmentId)),
        invites: d.invites.map((i) => (i.workspaceId === id && i.status === 'pending' ? { ...i, status: 'revoked' } : i)),
      }
    })

  const addSection = (wid: string, name: string) =>
    updateWorkspace(wid, (w) => ({ ...w, sections: [...w.sections, { id: uid('sec'), name }] }))

  const renameSection = (wid: string, sectionId: string, name: string) =>
    updateWorkspace(wid, (w) => ({
      ...w,
      sections: w.sections.map((x) => (x.id === sectionId ? { ...x, name } : x)),
    }))

  const removeSection = (wid: string, sectionId: string) =>
    updateWorkspace(wid, (w) => ({
      ...w,
      sections: w.sections.filter((x) => x.id !== sectionId),
      roster: w.roster.map((r) => (r.sectionId === sectionId ? { ...r, sectionId: null } : r)),
      graders: w.graders.map((g) => ({ ...g, sectionIds: g.sectionIds.filter((x) => x !== sectionId) })),
    }))

  /** Adds students, skipping names already on the roster. Returns how many were added. */
  const addStudents = (wid: string, names: string[], sectionId: string | null) => {
    const w = data.workspaces.find((x) => x.id === wid)
    if (!w) return 0
    const have = new Set(w.roster.map((r) => r.name.toLowerCase()))
    const fresh: RosterStudent[] = []
    for (const n of names) {
      const name = n.trim()
      if (!name || have.has(name.toLowerCase())) continue
      have.add(name.toLowerCase())
      fresh.push({ id: uid('st'), name, sectionId })
    }
    updateWorkspace(wid, (x) => ({ ...x, roster: [...x.roster, ...fresh] }))
    return fresh.length
  }

  const setStudentSection = (wid: string, studentId: string, sectionId: string | null) =>
    updateWorkspace(wid, (w) => ({
      ...w,
      roster: w.roster.map((r) => (r.id === studentId ? { ...r, sectionId } : r)),
    }))

  const removeStudent = (wid: string, studentId: string) =>
    updateWorkspace(wid, (w) => ({ ...w, roster: w.roster.filter((r) => r.id !== studentId) }))

  const setGraderSections = (wid: string, memberId: string, sectionIds: string[]) =>
    updateWorkspace(wid, (w) => ({
      ...w,
      graders: w.graders.map((g) => (g.memberId === memberId ? { ...g, sectionIds } : g)),
    }))

  const removeGrader = (wid: string, memberId: string) =>
    updateWorkspace(wid, (w) => ({ ...w, graders: w.graders.filter((g) => g.memberId !== memberId) }))

  /**
   * Invite a grader by email. Someone who already has an account (a grader in
   * another class, or a faculty colleague) is added to the class directly.
   */
  const inviteGrader = (
    wid: string,
    email: string,
    sectionIds: string[],
  ): { ok: boolean; added?: boolean; error?: string } => {
    const e = email.trim().toLowerCase()
    const w = data.workspaces.find((x) => x.id === wid)
    if (!w) return { ok: false, error: 'Class not found.' }
    const existing = data.members.find((m) => m.email.toLowerCase() === e)
    if (existing) {
      if (existing.id === w.ownerId) return { ok: false, error: 'That’s the class instructor.' }
      if (w.graders.some((g) => g.memberId === existing.id)) return { ok: false, error: 'Already a grader for this class.' }
      updateWorkspace(wid, (x) => addGrader(x, existing.id, sectionIds))
      return { ok: true, added: true }
    }
    if (data.invites.some((i) => i.email.toLowerCase() === e && i.status === 'pending' && i.workspaceId === wid))
      return { ok: false, error: 'An invitation is already pending for that email.' }
    setData((d) => ({
      ...d,
      invites: [
        {
          id: uid('i'),
          email: e,
          role: 'grader',
          token: token('inv'),
          sentAt: nowIso(),
          invitedBy: d.currentUserId ?? '',
          status: 'pending',
          workspaceId: wid,
          sectionIds,
        },
        ...d.invites,
      ],
    }))
    return { ok: true }
  }

  const regenerateGraderLink = (wid: string) =>
    updateWorkspace(wid, (w) => ({
      ...w,
      graderLink: { token: token('grade'), createdAt: nowIso(), active: true, uses: 0 },
    }))

  const setGraderLinkActive = (wid: string, active: boolean) =>
    updateWorkspace(wid, (w) => ({ ...w, graderLink: { ...w.graderLink, active } }))

  // ---- Assignments & submissions ----------------------------------------
  const createAssignment = (a: Pick<Assignment, 'workspaceId' | 'title' | 'dueDate'>) => {
    const assignment: Assignment = {
      ...a,
      id: uid('a'),
      createdBy: data.currentUserId ?? '',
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
    const roster = (workspaceOf(assignmentId)?.roster ?? []).map((r) => r.name)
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

  /** Confirm a file's student. A name not on the class roster is added to it (no section yet). */
  const confirmStudent = (id: string, student: string) => {
    setData((d) => {
      const s = d.submissions.find((x) => x.id === id)
      const a = d.assignments.find((x) => x.id === s?.assignmentId)
      return {
        ...d,
        workspaces: d.workspaces.map((w) =>
          w.id === a?.workspaceId && !w.roster.some((r) => r.name === student)
            ? { ...w, roster: [...w.roster, { id: uid('st'), name: student, sectionId: null }] }
            : w,
        ),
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
    accessTo,
    myWorkspaces,
    workspaceOf,
    sectionOf,
    visibleSections,
    canSeeSubmission,
    signIn,
    acceptEmailInvite,
    joinAsGrader,
    signOut,
    sendInvite,
    resendInvite,
    revokeInvite,
    setMemberRole,
    createWorkspace,
    renameWorkspace,
    deleteWorkspace,
    addSection,
    renameSection,
    removeSection,
    addStudents,
    setStudentSection,
    removeStudent,
    setGraderSections,
    removeGrader,
    inviteGrader,
    regenerateGraderLink,
    setGraderLinkActive,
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
