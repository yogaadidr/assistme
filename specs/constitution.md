---
doc: constitution
project: assistant
status: approved          # draft | in-review | approved
version: 1.1.0
updated: 2026-12-27
---

# Constitution: assistant

## 1. Purpose
A personal assistant web app that gathers everyday tools (todo, notes, bookmarks, later wallet and others) in one place, for its owner and a small group of invited colleagues. Tools are added one milestone at a time.

## 2. Spec conventions
- The specification is the source of truth; code, tests and docs derive from it. If code and spec disagree, the code is wrong until the spec is deliberately changed.
- Specs describe behavior and measurable constraints, not implementation. Technology the owner has fixed is recorded as a constraint with its reason.
- IDs are stable and never reused: `R` requirement, `AC<R>.<n>` acceptance criterion, `NFR`, `C` constraint, `Q` clarification, `D` decision, `T` task, `S` project-wide source, `IS` iteration-level source.
- Every file carries front matter (`doc`, `status`, `updated`, plus links where relevant).
- Specs are version-controlled and reviewed like code.

## 3. Workflow and checkpoints
The product owner reviews every phase.

| Phase | File | Approval needed before |
|---|---|---|
| Specify | specification.md | Plan |
| Clarify | clarifications.md | Plan |
| Plan | plan.md | Tasks |
| Tasks | tasks.md | Implement |
| Implement | code + tests | Commit |

A behavior change always starts in the spec, then moves to plan, tasks and code.

## 4. Definition of done
- All acceptance criteria for the task pass; tests are named after AC IDs.
- No behavior outside the spec was added.
- Spec, plan and tasks are consistent with the code.
- Validated by AI and human before commit.

## 5. Security and quality principles
- Content is private by default. Only its owner can share it.
- Access rules are enforced where data is read and written, never only by hiding things on screen.
- All input is validated at the point where the system receives it.
- No secrets, credentials or personal data in the repository.
- Being an admin gives control over accounts, not access to other people's content.

## 6. Accepted shortcuts
- None. Things left out of a milestone are listed under "Out of scope" in its spec.

## 7. Cadence
- Work is grouped into milestones (M1, M2, ...). Each milestone has at least one iteration folder.
- A milestone's spec is merged into `product/specification.md` before the next milestone opens.

## 8. Context and sources
- Inputs live under `context/` and are indexed in `context/index.md` with IDs `S<n>`.
- Sources are evidence, not requirements; they are cited, never edited to fit the spec.

## Amendments
- 2026-12-27: Stack rules added after the M1 plan was approved (D1 to D10).
  - TypeScript in strict mode throughout; React and Vite for the app, Hono for the API, Firestore for data.
  - The browser never reads or writes the database directly. Access checks live in the API's shared modules, not in individual screens.
  - Every API input is checked against the shared input rules.
  - Tests run against local Firebase emulators, never the real project.
  - Interface components come from `@idds/react` unless the plan names an exception.
  - Dependency versions are locked. A new running dependency needs a reason in a plan.
