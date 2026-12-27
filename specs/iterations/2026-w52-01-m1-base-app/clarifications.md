---
doc: clarifications
iteration: 2026-w52-01-m1-base-app
status: approved        # draft | in-review | approved
updated: 2026-12-27
sources: [S1]
---

# Clarifications: M1 base app

Exit rule: no question below may be `open` before Plan begins. Each answer is folded back into [specification.md](specification.md).

## Q1
- Question: How is content shared?
- Why it matters: Decides who can see what, and the main access rules.
- Status: answered
- Answer: Per item, with view or edit access
- Decided: 2026-12-27 by the product owner
- Spec impact: R13

## Q2
- Question: Who may create an account?
- Why it matters: Private information and a later wallet need a closed door.
- Status: answered
- Answer: Invitation only
- Decided: 2026-12-27 by the product owner
- Spec impact: R1, R2

## Q3
- Question: How do people sign in?
- Why it matters: Determines sign-in screens and whether passwords are handled.
- Status: answered
- Answer: Google only
- Decided: 2026-12-27 by the product owner
- Spec impact: R1, C5

## Q4
- Question: Which interface language?
- Why it matters: Every screen text depends on it.
- Status: answered
- Answer: English
- Decided: 2026-12-27 by the product owner
- Spec impact: C6

## Q5
- Question: Are notes plain text, Markdown or edited with a formatting toolbar?
- Why it matters: Changing the format later means converting existing notes. The design system lists no text editor (S1).
- Proposed answer: Markdown, shown formatted when reading. It covers headings, lists and links without needing a separate editor.
- Status: answered
- Answer: As proposed
- Decided: 2026-12-27 by the product owner
- Source: S1
- Spec impact: R9, AC9.1, AC9.2

## Q6
- Question: Should the app email invitations?
- Why it matters: Sending email needs another service and its setup.
- Proposed answer: No. The admin invites the address, then sends the app's link by chat or email themselves.
- Status: answered
- Answer: As proposed
- Decided: 2026-12-27 by the product owner
- Spec impact: R2

## Q7
- Question: Should deleted things be recoverable?
- Why it matters: A mistaken deletion is lost for good, and editors can delete a colleague's tasks and bookmarks.
- Proposed answer: No recovery in M1; a clear confirmation instead. The alternative is a trash that keeps things for 30 days.
- Status: answered
- Answer: As proposed
- Decided: 2026-12-27 by the product owner
- Spec impact: R15

## Q8
- Question: What happens to a person's items when they are deactivated?
- Why it matters: Colleagues may depend on something that person shared.
- Proposed answer: Keep everything, and let people it was shared with continue using it.
- Status: answered
- Answer: As proposed
- Decided: 2026-12-27 by the product owner
- Spec impact: R4, AC4.4

## Q9
- Question: Can every member see the names and emails of all other active members?
- Why it matters: It makes sharing easy but reveals who uses the app.
- Proposed answer: Yes, because this is a small invited group. The alternative is typing a colleague's exact email.
- Status: answered
- Answer: As proposed
- Decided: 2026-12-27 by the product owner
- Spec impact: R13, AC13.7

## Q10
- Question: Should a bookmark's title be fetched from the website?
- Why it matters: Fetching saves typing, but the system would open addresses supplied by users, which needs extra protection.
- Proposed answer: No. The user types a title, or the site's name is used.
- Status: answered
- Answer: As proposed
- Decided: 2026-12-27 by the product owner
- Spec impact: R11, AC11.1

## Q11
- Question: Must M1 run at no cost?
- Why it matters: Free plans can be slow on the first visit after a quiet period and offer limited backups.
- Proposed answer: Yes, accepting a first visit of up to 10 seconds and no automatic backups. Reconsider before the wallet arrives in M2.
- Status: answered
- Answer: As proposed
- Decided: 2026-12-27 by the product owner
- Spec impact: C7, NFR1

## Q12
- Question: What happens when two people edit the same thing at once?
- Why it matters: Without a rule, one person's work disappears unnoticed.
- Proposed answer: Stop the later save, keep the typed text, and offer to load the latest version or replace it.
- Status: answered
- Answer: As proposed
- Decided: 2026-12-27 by the product owner
- Spec impact: R14, AC14.1
