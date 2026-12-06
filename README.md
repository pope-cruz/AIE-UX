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

Demo sign-in (mock, no password): `admin@aie.demo` (administrator) or
`sam.chen@aie.demo` (lecturer). Any other email is refused unless it has been invited.
Use **People & access → Reset demo data** to start over.

## User stories → where they live

| Story | Where |
| --- | --- |
| **Sharing model: invite-only whitelist** | Sign-in only admits members or pending invitees (`pages/SignIn.tsx`) |
| Admin shares access through an invite link | People & access → *Share an invite link* (copy, turn off, regenerate); `/#/join/:token` |
| Admin shares access through an email invitation | People & access → *Invite by email*; pending list with copy link / resend / revoke |
| Admin manages and sees who is on the app | People & access → *Members* (search, change role, remove access) |
| Review essays and check for possible AI generation | Submission page: full essay + AI similarity score |
| See similarity to AI-generated papers | Submission page → *Similar AI-generated papers* |
| Upload a batch and bulk-check | Assignment page → drag-and-drop uploader (.docx, .txt, .md; multiple files) |
| Organize papers by assignment | Assignments dashboard; each upload belongs to an assignment |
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
  matching.ts     file → student matching against the assignment roster
  extract.ts      text extraction in the browser (.docx via mammoth, .txt/.md; PDF not yet)
  seed.ts         demo members, invites, assignments and sample essays
  pages/          SignIn, Join, Assignments, AssignmentDetail, SubmissionDetail, HowScoresWork, Admin
  components/     Layout, shared UI, ScoreExplainer
```

## Not real yet

- No backend or auth. Sign-in is a mock and data lives only in the current browser.
- No emails are sent. Invitations generate a link you copy manually.
- Detection scores are simulated, not from a real model.
- PDF upload fails on purpose (shows the failed + retry flow). .docx, .txt and .md work.
