---
doc: tasks
iteration: 2026-w52-01-m1-base-app
status: approved        # draft | in-review | approved
updated: 2026-12-27
---

# Tasks: M1 base app

Each task is one reviewable change, ordered so the app stays runnable after every step. Estimates are working hours for a developer. "Parallel-safe" means the task can run beside other tasks whose dependencies are met. An AC is listed under the task that completes it.

**Working app at each stage**
- After T8: sign-in, invitations, user management and an empty shell, online.
- After T12: notes, with sharing.
- After T17: todo and bookmarks, with sharing.
- After T20: search, all quality checks, and M1 released.

## T1: Project setup and first screen
- Status: done
- Estimate: 3 h
- Satisfies: []
- Depends on: []
- Parallel-safe: no
- Touches: app/ setup files, src/main.tsx, api/index.ts, server/app.ts, vercel.json, firestore.rules
- Definition of done: Implements D1, D4 and D8. `npm run dev` shows an IDDS-styled page that calls a health check on the API. Type check, unit tests and build pass from one command. Secrets files are ignored by git, and an example settings file lists the names without values.

## T2: Test setup with local Firebase
- Status: done
- Estimate: 3 h
- Satisfies: []
- Depends on: [T1]
- Parallel-safe: no
- Touches: tests/, firebase.json, Playwright settings
- Definition of done: Implements the plan's test strategy and D2. One command starts the emulators and runs one API test and one browser test. A test proves direct Firestore access is refused. Needs Java 25 or newer.

## T3: Sign-in check, joining and first admin
- Status: done
- Estimate: 4 h
- Satisfies: [AC1.1, AC1.2, AC1.3, AC7.1]
- Depends on: [T2]
- Parallel-safe: no
- Touches: server/auth.ts, server/users.ts, shared/
- Definition of done: API tests named after the ACs pass, including unverified email, non-Google sign-in and a repeated joining request.

## T4: Invitations and user management API
- Status: done
- Estimate: 4 h
- Satisfies: [AC2.1, AC2.2, AC2.3, AC3.1, AC3.2, AC3.3, AC3.4, AC4.2, AC4.3]
- Depends on: [T3]
- Parallel-safe: yes
- Touches: server/users.ts, shared/
- Definition of done: API tests pass, including two simultaneous requests that would remove the last two admins.

## T5: Sign-in screen and session handling
- Status: done
- Estimate: 4 h
- Satisfies: [AC1.4, AC1.5, AC4.1]
- Depends on: [T3]
- Parallel-safe: yes
- Touches: src/shell/ (sign-in, session)
- Definition of done: Browser tests pass. An expired session asks for sign-in over the current screen and keeps typed text. Not-invited and inactive messages are shown.

## T6: Navigation, home and theme
- Status: done
- Estimate: 4 h
- Satisfies: [AC5.1, AC5.2, AC5.3, AC-NFR8]
- Depends on: [T5]
- Parallel-safe: no
- Touches: src/shell/, src/tools/registry.ts
- Definition of done: Browser tests pass at 360 and 1440 px. Adding a sample tool changes only the registry. Accessibility check passes in light and dark.

## T7: First deployment
- Status: in-progress (steps written; waiting for the owner's Firebase and Vercel projects)
- Estimate: 2 h
- Satisfies: []
- Depends on: [T6]
- Parallel-safe: yes
- Touches: Vercel and Firebase settings, app/README.md
- Definition of done: Implements D1 and the first-visit risk. The owner creates the Firebase and Vercel projects using written steps, then signs in as first admin on the deployed app. The first visit after a quiet period is measured against 10 seconds; if it fails, stop and revisit D1.

## T8: User management screen
- Status: done
- Estimate: 3 h
- Satisfies: []
- Depends on: [T4, T6]
- Parallel-safe: yes
- Touches: src/shell/ (user management)
- Definition of done: Completes US1 and US2 on screen. A browser test invites a person, cancels an invitation, changes a role, deactivates and reactivates. Refusals show their reason.

## T9: Shared item API: ownership, access and versions
- Status: done
- Estimate: 4 h
- Satisfies: [AC13.1, AC13.2, AC13.3, AC13.4, AC13.5, AC13.6, AC13.7, AC13.8, AC4.4]
- Depends on: [T3]
- Parallel-safe: yes
- Touches: server/items.ts, server/users.ts (member list)
- Definition of done: API tests pass using notes as the first item type. "Does not exist" and "no access" give identical answers.

## T10: Notes API
- Status: done
- Estimate: 3 h
- Satisfies: [AC14.1]
- Depends on: [T9]
- Parallel-safe: no
- Touches: server/tools/notes.ts, shared/
- Definition of done: API tests pass for create, read, change, delete, limits and repeated creation. A stale save returns the latest version. Listing leaves out note bodies.

## T11: Notes screens
- Status: done
- Estimate: 4 h
- Satisfies: [AC6.1, AC6.2, AC9.1, AC9.2, AC9.3, AC9.4]
- Depends on: [T6, T10]
- Parallel-safe: no
- Touches: src/tools/notes/
- Definition of done: Browser tests pass. Loading, failed loading and failed saving are shown correctly. Sets the pattern that Todo and Bookmarks follow.

## T12: Share, conflict and delete dialogs
- Status: done
- Estimate: 4 h
- Satisfies: [AC15.1, AC15.3]
- Depends on: [T11]
- Parallel-safe: no
- Touches: src/sharing/
- Definition of done: Browser tests pass on notes: share, change to view, remove, give up access, and both choices after a conflict with typed text kept. The delete dialog names what will be lost.

## T13: Entry storage in pages
- Status: done
- Estimate: 4 h
- Satisfies: [AC14.2, AC15.2]
- Depends on: [T9]
- Parallel-safe: yes
- Touches: server/items.ts
- Definition of done: Implements D5. API tests cover the 51st entry, reuse of freed space, 50 entries at maximum length, two simultaneous additions, repeated addition, and deleting an item with several pages.

## T14: Todo API and ordering
- Status: done
- Estimate: 3 h
- Satisfies: [AC8.2, AC8.3, AC-NFR5]
- Depends on: [T13]
- Parallel-safe: yes
- Touches: server/tools/todo.ts, shared/
- Definition of done: Unit tests cover ordering and overdue dates. API tests cover tasks and limits, and check every row of the access table.

## T15: Todo screens
- Status: done
- Estimate: 4 h
- Satisfies: [AC7.2, AC8.1, AC8.4, AC8.5]
- Depends on: [T12, T14]
- Parallel-safe: yes
- Touches: src/tools/todo/
- Definition of done: Browser tests pass, including sharing a list. Due dates use the browser's date field with an English label. The delete dialog states the number of tasks and people.

## T16: Bookmarks API
- Status: done
- Estimate: 2 h
- Satisfies: [AC11.1, AC11.2, AC11.3]
- Depends on: [T13]
- Parallel-safe: yes
- Touches: server/tools/bookmarks.ts, shared/
- Definition of done: API tests pass, including `javascript:` and `file:` addresses, addresses without a prefix, and the access table for folders.

## T17: Bookmarks screens
- Status: done
- Estimate: 3 h
- Satisfies: [AC10.1, AC11.4]
- Depends on: [T12, T16]
- Parallel-safe: yes
- Touches: src/tools/bookmarks/
- Definition of done: Browser tests pass, including sharing a folder. Opened sites cannot control the app's tab.

## T18: Search in every tool
- Status: done
- Estimate: 4 h
- Satisfies: [AC12.1, AC12.2, AC12.3]
- Depends on: [T15, T17]
- Parallel-safe: no
- Touches: server/items.ts, src/tools/
- Definition of done: API and browser tests pass for all three tools. The search text appears in no web address.

## T19: Accessibility, screen sizes and browsers
- Status: in-progress (all checks pass in Chromium; Firefox, WebKit and Edge not run yet because they are not installed; the owner's phone checks are in app/DEPLOY.md, step 6)
- Estimate: 4 h
- Satisfies: [AC-NFR2, AC-NFR3, AC-NFR4]
- Depends on: [T8, T18]
- Parallel-safe: yes
- Touches: tests/e2e/, fixes where found
- Definition of done: The main steps pass at three widths in four browsers. Every screen passes the accessibility check in both modes and by keyboard. No Indonesian text remains. The owner completes the hand checks on a real phone.

## T20: Speed check, release and spec merge
- Status: in-progress (timing script written and tried on local Firebase only; live timings, release and spec merge wait for the owner and T7)
- Estimate: 4 h
- Satisfies: [AC-NFR1]
- Depends on: [T7, T19]
- Parallel-safe: no
- Touches: tests/ (timing), specs/product/
- Definition of done: Timings on a separate test project meet NFR1. The owner invites a colleague and shares an item on the live app. The M1 spec is merged into `product/specification.md`, the changelog has its line, and the iteration is closed.

## T21: Todo lists become kanban boards
- Status: in-progress (requested by the owner on 2026-12-27; waiting for the owner's review)
- Satisfies: [AC8.1, AC8.4, AC8.6, AC8.7]
- Depends on: [T15]
- Parallel-safe: no
- Touches: server/tools/todo.ts, shared/, src/tools/todo/, src/ui.tsx
- Definition of done: API and browser tests cover moving by dragging, by choosing a column and by keyboard, a failed move, and tasks stored before boards. Dialogs with a form start in their first field.

## T22: Note cards with covers, custom board columns and colors, Markdown editor
- Status: in-progress (requested by the owner on 2026-12-28; waiting for the owner's review)
- Satisfies: [AC7.3, AC7.4, AC8.1, AC8.6, AC8.8, AC9.5]
- Depends on: [T21]
- Parallel-safe: no
- Touches: server/, shared/, src/
- Definition of done: API and browser tests cover columns, colors, covers, adding a task from a column, the formatting buttons and tasks stored before custom columns. Every changed screen passes the accessibility check in both modes and by keyboard.

## T23: Note folders, tags and export, bookmark cards with covers
- Status: in-progress (requested by the owner on 2026-12-30; waiting for the owner's review)
- Satisfies: [AC9.6, AC9.7, AC9.8, AC11.5, AC12.1]
- Depends on: [T22]
- Parallel-safe: no
- Touches: server/, shared/, src/
- Definition of done: API and browser tests cover two folder levels, who may move a note and see its folder, tags in the filter and search, and bookmark covers being removed with their bookmark. Every changed screen passes the accessibility check in both modes.

## T24: Text, split and visual views for the Markdown editor
- Status: in-progress (requested by the owner on 2026-12-30; waiting for the owner's review)
- Satisfies: [AC8.8, AC9.9, AC9.10]
- Depends on: [T23]
- Parallel-safe: no
- Touches: src/MarkdownEditor.tsx, src/VisualEditor.tsx, src/Markdown.tsx
- Definition of done: Browser tests cover editing on both sides, text that is only looked at, text the visual editor would lose, and the visual editor failing to load. The views pass the accessibility check in both modes.

## T25: Move a bookmark to another folder
- Status: in-progress (requested by the owner on 2026-12-30; waiting for the owner's review)
- Satisfies: [AC11.6]
- Depends on: [T23]
- Parallel-safe: no
- Touches: server/items.ts, shared/schemas.ts, src/tools/bookmarks/Folder.tsx
- Definition of done: API and browser tests cover access to both folders, the cover moving along, a repeated request and a save from an old version.
