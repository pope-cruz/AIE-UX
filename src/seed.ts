import { analyze } from './detect'
import type { AppData, Assignment, RosterStudent, Submission, Workspace } from './types'

export const DATA_VERSION = 2

const now = Date.now()
const daysAgo = (d: number) => new Date(now - d * 86400000).toISOString()

export const SAMPLE_ESSAYS: Record<string, string> = {
  humanA: `Maya Johnson
ENGL 101

When my grandfather's factory put in the new packing robots, he didn't lose his job, but he lost the part of it he liked. He used to tell me he could tell a bad box by the sound it made on the belt. Now he watches a screen that tells him when a box is bad.

I think that's the part of automation people skip over. We argue about whether jobs disappear, and that matters, but there's a quieter question about whether the jobs that are left are worth doing. My grandfather got paid the same. He just stopped telling stories about work.

So when we ask if automation is ethical, I don't think the answer is yes or no. It depends on who gets asked before the robots show up. Nobody asked him.`,

  humanB: `Automation isn't new. The printing press automated scribes and the washing machine automated a whole day of my great-grandmother's week. Nobody wants to go back to either one.

But I don't buy the argument that because it happened before it'll work out the same way now. The printing press took decades to spread. A software update can change how a million call-center workers do their jobs overnight. Speed matters because people need time to retrain, move, or just figure out what's next.

My proposal is boring but practical: companies that automate a role should pay into a retraining fund based on how many hours of work they removed. It's not perfect. Measuring "hours removed" would be a mess. Still, it puts some of the cost on the people who get the savings.`,

  aiHeavy: `In today's rapidly evolving technological landscape, automation plays a crucial role in shaping the future of work. It is important to note that this transformation is multifaceted and touches nearly every sector of the economy.

Furthermore, automation not only increases efficiency but also raises profound ethical questions. As we delve into these questions, we must navigate the complexities of employment, equity, and human dignity. The intricate tapestry of economic and social factors underscores the need for thoughtful policy.

Moreover, policymakers must foster an environment where innovation and worker protection coexist. Additionally, businesses should recognize their responsibility to the communities they serve.

In conclusion, the ethics of automation is a nuanced issue that requires collaboration among governments, corporations, and individuals. By working together, we can ensure that the benefits of automation are shared by all.`,

  mixed: `I work part time at a grocery store that just added self-checkout lanes. Before they came in, there were six cashiers on a Saturday. Now there are two of us plus one person who walks around fixing the machines when they freeze, which is a lot.

It is important to note that automation plays a pivotal role in modern retail. Furthermore, it offers significant benefits in terms of cost savings and efficiency for businesses navigating a competitive landscape.

The thing is, customers hate it. Old people especially. I've watched a man give up on the machine and leave his cart in the lane. So I'm not even sure the store is saving money once you count the theft and the frustrated customers.

Overall, the ethics of automation underscores the importance of balancing efficiency with the human experience.`,

  aiLight: `The ethics of automation depends on how the gains are shared. When a company replaces a task with a machine, it saves money, and the question is where that money goes.

In the case of Amazon warehouses, the robots made the work faster but workers reported more injuries because the pace went up. That is a real cost that doesn't show up on the balance sheet. Moreover, it falls on the people with the least power to push back.

I'd argue that an automation decision is ethical when the workers affected have a real say in it, through a union or some other process, and when part of the savings goes back to them as higher pay or fewer hours.`,

  aiModerate: `Automation in healthcare is a good test case for the ethics question. Hospitals are using software to schedule nurses and to flag patients who might be getting worse.

These tools play a crucial role in reducing errors. Furthermore, they free up staff time for patient care. However, the nurses I interviewed for this paper said the scheduling software ignores things like who has kids or who is taking night classes.

It is essential to recognize that algorithms reflect the priorities of the people who design them. In the realm of healthcare, this means that efficiency can quietly override fairness.

My conclusion is that automation in hospitals is ethical only when the people being scheduled can override it.`,
}

const student = (id: string, name: string, sectionId: string | null): RosterStudent => ({ id, name, sectionId })

const englWorkspace: Workspace = {
  id: 'w-engl101',
  ownerId: 'm-admin',
  name: 'ENGL 101 · Writing the Essay',
  term: 'Fall 2026',
  sections: [
    { id: 'sec-001', name: 'Section 001' },
    { id: 'sec-002', name: 'Section 002' },
  ],
  roster: [
    student('st1', 'Maya Johnson', 'sec-001'),
    student('st2', 'Daniel Okafor', 'sec-001'),
    student('st3', 'Priya Raman', 'sec-001'),
    student('st4', 'Lucas Moreau', 'sec-001'),
    student('st5', 'Hannah Kim', 'sec-002'),
    student('st6', 'Mateo García', 'sec-002'),
    student('st7', 'Aisha Bello', 'sec-002'),
    student('st8', 'Ethan Walsh', 'sec-002'),
  ],
  graders: [{ memberId: 'm-grader', sectionIds: ['sec-001'], addedAt: daysAgo(9) }],
  graderLink: { token: 'grade-4c9e2b', createdAt: daysAgo(20), active: true, uses: 1 },
  createdAt: daysAgo(21),
}

const educWorkspace: Workspace = {
  id: 'w-educ210',
  ownerId: 'm-admin',
  name: 'EDUC 210 · Learning & Technology',
  term: 'Fall 2026',
  sections: [{ id: 'sec-educ-a', name: 'Section A' }],
  roster: [
    student('st9', 'Jordan Lee', 'sec-educ-a'),
    student('st10', 'Sofia Rossi', 'sec-educ-a'),
    student('st11', 'Noah Patel', 'sec-educ-a'),
    student('st12', 'Grace Mensah', 'sec-educ-a'),
  ],
  graders: [],
  graderLink: { token: 'grade-7d21aa', createdAt: daysAgo(3), active: true, uses: 0 },
  createdAt: daysAgo(3),
}

const psycWorkspace: Workspace = {
  id: 'w-psyc330',
  ownerId: 'm-lecturer',
  name: 'PSYC 330 · Research Methods',
  term: 'Fall 2026',
  sections: [{ id: 'sec-psyc-1', name: 'Section 1' }],
  roster: [
    student('st13', 'Chris Doyle', 'sec-psyc-1'),
    student('st14', 'Fatima Haddad', 'sec-psyc-1'),
    student('st15', 'Ben Ortiz', 'sec-psyc-1'),
  ],
  graders: [],
  graderLink: { token: 'grade-b03f9e', createdAt: daysAgo(10), active: false, uses: 0 },
  createdAt: daysAgo(11),
}

const assignment1: Assignment = {
  id: 'a-ethics',
  workspaceId: englWorkspace.id,
  title: 'Essay 1: The Ethics of Automation',
  dueDate: daysAgo(3).slice(0, 10),
  createdBy: 'm-admin',
  createdAt: daysAgo(14),
}

const assignment2: Assignment = {
  id: 'a-reflection',
  workspaceId: educWorkspace.id,
  title: 'Reflection: Learning With and Without AI',
  dueDate: daysAgo(-7).slice(0, 10),
  createdBy: 'm-admin',
  createdAt: daysAgo(2),
}

const assignment3: Assignment = {
  id: 'a-lit-review',
  workspaceId: psycWorkspace.id,
  title: 'Literature Review Draft',
  dueDate: daysAgo(1).slice(0, 10),
  createdBy: 'm-lecturer',
  createdAt: daysAgo(10),
}

function sub(
  id: string,
  assignment: Assignment,
  fileName: string,
  essay: keyof typeof SAMPLE_ESSAYS,
  student: string | null,
  extra: Partial<Submission> = {},
): Submission {
  const text = SAMPLE_ESSAYS[essay]
  const base: Submission = {
    id,
    assignmentId: assignment.id,
    fileName,
    text,
    student,
    matchConfidence: student ? 'high' : 'none',
    studentConfirmed: !!student,
    status: 'checked',
    attempts: 1,
    uploadedAt: daysAgo(2),
    checkedAt: daysAgo(2),
    reviewStatus: 'needs_review',
    note: '',
    ...extra,
  }
  if (base.status === 'checked') base.result = analyze(text, 'the ethics of automation')
  return base
}

export function createSeed(): AppData {
  const submissions: Submission[] = [
    sub('s1', assignment1, 'Johnson_Maya_Essay1.docx', 'humanA', 'Maya Johnson', {
      reviewStatus: 'reviewed',
      note: 'Clearly her own voice — grandfather anecdote matches what she shared in class.',
    }),
    sub('s2', assignment1, 'okafor-essay1.docx', 'humanB', 'Daniel Okafor'),
    sub('s3', assignment1, 'PriyaR_automation.docx', 'aiHeavy', 'Priya Raman', {
      reviewStatus: 'follow_up',
      note: 'Very generic, no examples. Ask her to walk me through her outline in office hours.',
    }),
    sub('s4', assignment1, 'Essay1_final(2).docx', 'mixed', 'Hannah Kim', {
      matchConfidence: 'low',
      studentConfirmed: false,
    }),
    sub('s5', assignment1, 'lucas_moreau_essay.txt', 'aiLight', 'Lucas Moreau'),
    sub('s6', assignment1, 'garcia_mateo.docx', 'aiModerate', 'Mateo García'),
    sub('s7', assignment1, 'Bello_A_Essay1.pdf', 'humanB', 'Aisha Bello', {
      status: 'failed',
      error: 'Detection service timed out. Retrying usually fixes this.',
      checkedAt: undefined,
    }),
    sub('s8', assignment1, 'scan0042.docx', 'aiModerate', null),
    sub('s9', assignment3, 'Doyle_LitReview.docx', 'aiModerate', 'Chris Doyle'),
  ]

  return {
    version: DATA_VERSION,
    members: [
      {
        id: 'm-admin',
        name: 'Alex Rivera',
        email: 'admin@aie.demo',
        role: 'admin',
        joinedAt: daysAgo(30),
        via: 'founder',
      },
      {
        id: 'm-lecturer',
        name: 'Sam Chen',
        email: 'sam.chen@aie.demo',
        role: 'lecturer',
        joinedAt: daysAgo(12),
        via: 'email-invite',
      },
      {
        id: 'm-lecturer2',
        name: 'Dr. Leila Haddad',
        email: 'l.haddad@aie.demo',
        role: 'lecturer',
        joinedAt: daysAgo(5),
        via: 'email-invite',
      },
      {
        id: 'm-grader',
        name: 'Tomás Reyes',
        email: 'tomas.reyes@aie.demo',
        role: 'grader',
        joinedAt: daysAgo(9),
        via: 'grader-link',
      },
    ],
    invites: [
      {
        id: 'i1',
        email: 'jamie.ortiz@aie.demo',
        role: 'lecturer',
        token: 'inv-jamie-7f3a',
        sentAt: daysAgo(1),
        invitedBy: 'm-admin',
        status: 'pending',
      },
    ],
    workspaces: [englWorkspace, educWorkspace, psycWorkspace],
    assignments: [assignment1, assignment2, assignment3],
    submissions,
    currentUserId: null,
  }
}
