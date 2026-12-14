# AIE-UX: Essay Review (mock MVP)

A lecturer-facing mock MVP for reviewing student essays for possible AI generation.
It covers the user stories in the **AIE UX-Facing Work** doc. Everything runs in the
browser: data is stored in `localStorage`, and the AI detector is **simulated**.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # static build in dist/ (relative paths, hash routing: host anywhere)
```

Demo sign-in (mock, no password): `admin@aie.demo` (administrator), `sam.chen@aie.demo`
(lecturer) or `tomas.reyes@aie.demo` (grader for ENGL 101, Section 001 only). Any other email is
refused unless it has been invited. Use **Faculty access → Reset demo data** to start over.

## Classes, sections and graders

Work is organized by **class** (a workspace). A faculty member can create as many classes as they
like. Each class has:

- **Sections** (e.g. Section 001, 002) and **one roster** for the whole class. Students are placed
  in a section. Every assignment in the class uses this roster for file → student matching, so it is
  entered once, not per assignment.
- **Graders**, added through the class's **grader invite link** (or by email). A grader only sees the
  classes they were added to, and the instructor picks which sections each grader can see. Graders
  review, mark and annotate submissions, and can upload; they can't edit the roster, sections or
  graders, or create/delete assignments.

**Faculty access** (admins only) is just for faculty: invite colleagues by email and set their role.
Graders are managed inside each class, not there.

## User stories → where they live

| Story | Where |
| --- | --- |
| **Sharing model: invite-only whitelist** | Sign-in only admits members or pending invitees (`pages/SignIn.tsx`) |
| One workspace per class, many classes | Classes page → *New class*; class page tabs (`pages/Classes.tsx`, `pages/ClassWorkspace.tsx`) |
| Sections and one class roster | Class → *Roster & sections* (add/rename sections, paste roster, move students) |
| Add graders to a class | Class → *Graders*: grader invite link (copy, turn off, regenerate; `/#/join/:token`), add by email, per-grader sections |
| Admin invites faculty by email | Faculty access → *Invite faculty*; pending list with copy link / resend / revoke |
| Admin sees who the faculty are | Faculty access → *Faculty* (search, change role, classes owned) |
| Review essays and check for possible AI generation | Submission page: full essay + AI similarity score |
| See similarity to AI-generated papers | Submission page → *Similar AI-generated papers* |
| Upload a batch and bulk-check | Assignment page → drag-and-drop uploader (.docx, .txt, .md; multiple files) |
| Organize papers by assignment | Class → *Assignments*; each upload belongs to an assignment |
| Filter by section | Assignment page → section filter + section column in the submissions table |
| See AI similarity for each student | Assignment page → submissions table, sortable by score |
| See queued / checked / failed status | Assignment page → *Batch status* card + per-row status |
| Verify which student each file belongs to | Auto-match by file name/roster; *Confirm students* panel; "Change student" on submission page |
| Flagged passages in context of the full essay | Submission page: highlighted sentences, clickable list with reasons |
| Plain-language score explanation | Inline "What does this score mean?" + `How scores work` page |
| Private note on a submission | Submission page → *Private note* (autosaves) |
| Mark Needs review / Follow up / Reviewed | Submission page segmented control; table filter tabs; "Next needing review" |
| Retry a failed submission individually | *Retry* on the table row and on the submission page |

## Code map

```
src/
  types.ts        data model
  store.tsx       app state, localStorage persistence, mock processing queue
  detect.ts       MOCK detector (stylistic markers + deterministic noise). Replace with the real service.
  matching.ts     file → student matching against the class roster
  roster.ts       parses pasted rosters ("Name" or "Name, Section")
  stats.ts        per-batch counts used on cards and the batch status panel
  extract.ts      text extraction in the browser (.docx via mammoth, .txt/.md; PDF not yet)
  seed.ts         demo members, invites, assignments and sample essays
  pages/          SignIn, Join, Classes, ClassWorkspace, AssignmentDetail, SubmissionDetail, HowScoresWork, Admin
  components/     Layout, shared UI, ScoreExplainer
```

## Not real yet

- No backend or auth. Sign-in is a mock and data lives only in the current browser.
- No emails are sent. Invitations generate a link you copy manually.
- Section-limited graders still see files that haven't been matched to a student yet, so anyone
  grading the class can help match them.
- Detection scores are simulated, not from a real model.
- PDF upload fails on purpose (shows the failed + retry flow). .docx, .txt and .md work.
