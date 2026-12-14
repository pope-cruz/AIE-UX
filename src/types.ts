/** Faculty sign in with `admin` or `lecturer`. `grader` accounts only see the classes they grade for. */
export type Role = 'admin' | 'lecturer' | 'grader'
export type FacultyRole = Exclude<Role, 'grader'>

export interface Member {
  id: string
  name: string
  email: string
  role: Role
  joinedAt: string
  via: 'founder' | 'grader-link' | 'email-invite'
}

export interface EmailInvite {
  id: string
  email: string
  role: Role
  token: string
  sentAt: string
  invitedBy: string
  status: 'pending' | 'accepted' | 'revoked'
  /** Set for grader invitations: the class they will grade for. */
  workspaceId?: string
  sectionIds?: string[]
}

export interface InviteLink {
  token: string
  createdAt: string
  active: boolean
  uses: number
}

export interface Section {
  id: string
  name: string
}

export interface RosterStudent {
  id: string
  name: string
  sectionId: string | null
}

export interface WorkspaceGrader {
  memberId: string
  /** Sections this grader can see. Empty means every section. */
  sectionIds: string[]
  addedAt: string
}

/** A class: one roster and one set of graders shared by all of its sections and assignments. */
export interface Workspace {
  id: string
  ownerId: string
  name: string
  term: string
  sections: Section[]
  roster: RosterStudent[]
  graders: WorkspaceGrader[]
  graderLink: InviteLink
  createdAt: string
}

export interface Assignment {
  id: string
  workspaceId: string
  title: string
  dueDate: string
  createdBy: string
  createdAt: string
}

export type CheckStatus = 'queued' | 'checking' | 'checked' | 'failed'
export type ReviewStatus = 'needs_review' | 'follow_up' | 'reviewed'
export type MatchConfidence = 'high' | 'low' | 'none'

export interface SentenceResult {
  /** paragraph index, sentence index within paragraph */
  p: number
  s: number
  probability: number
  flagged: boolean
  reasons: string[]
  sourceId?: string
}

export interface SimilarSource {
  id: string
  title: string
  similarity: number
}

export interface CheckResult {
  score: number
  sentences: SentenceResult[]
  sources: SimilarSource[]
  wordCount: number
}

export interface Submission {
  id: string
  assignmentId: string
  fileName: string
  text: string
  student: string | null
  matchConfidence: MatchConfidence
  studentConfirmed: boolean
  status: CheckStatus
  error?: string
  attempts: number
  uploadedAt: string
  checkedAt?: string
  result?: CheckResult
  reviewStatus: ReviewStatus
  note: string
}

export interface AppData {
  version: number
  members: Member[]
  invites: EmailInvite[]
  workspaces: Workspace[]
  assignments: Assignment[]
  submissions: Submission[]
  currentUserId: string | null
}
