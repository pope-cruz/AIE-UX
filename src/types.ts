export type Role = 'admin' | 'lecturer'

export interface Member {
  id: string
  name: string
  email: string
  role: Role
  joinedAt: string
  via: 'founder' | 'invite-link' | 'email-invite'
}

export interface EmailInvite {
  id: string
  email: string
  role: Role
  token: string
  sentAt: string
  invitedBy: string
  status: 'pending' | 'accepted' | 'revoked'
}

export interface InviteLink {
  token: string
  createdAt: string
  active: boolean
  uses: number
}

export interface Assignment {
  id: string
  ownerId: string
  title: string
  course: string
  dueDate: string
  roster: string[]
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
  inviteLink: InviteLink
  assignments: Assignment[]
  submissions: Submission[]
  currentUserId: string | null
}
