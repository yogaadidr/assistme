---
doc: plan
iteration: 2026-w52-01-m1-base-app
status: approved        # draft | in-review | approved
updated: 2026-12-27
implements: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15]
---

# Plan: M1 base app

## Summary
One TypeScript project holds a React app and one API, deployed together on Vercel under one address. The browser talks only to the API. The API checks who is asking and what they may do, then reads or writes Firestore. Firebase Authentication handles Google sign-in. All three tools use the same code for ownership, sharing and conflict checks, so later shareable tools can too.

```
Browser (React + Vite + IDDS)
   | Google sign-in -> Firebase Authentication -> ID token
   | /api/* with the ID token
   v
API (one Vercel function, Singapore)
   | checks token, active user, access to the item
   v
Firestore (Singapore), closed to direct browser access
```

## Architecture decisions

### D1: Host on Vercel
- Context: C3, C7, NFR1.
- Options: (A) Vercel. (B) Render free service: sleeps after 15 minutes and takes about one minute to wake, which breaks NFR1's 10-second limit. (C) Render paid: meets NFR1 but breaks C7.
- Decision: A, with one function in Singapore (`sin1`) and the app served as static files.
- Consequences: Vercel's terms limit the free Hobby plan to personal or non-commercial use. The product owner approved this plan for personal use on 2026-12-27. If colleagues later use it for company work, it needs a paid plan, which means changing C7. The API uses standard web requests, so moving to Render later changes only its entry file.

### D2: All data access goes through the API
- Context: C3, C4, NFR5, R13, R14.
- Options: (A) browser reads Firestore directly under Firebase security rules; (B) browser uses only the API.
- Decision: B. Security rules deny all direct access. Rules for sharing, conflicts and the last admin then live in one place.
- Consequences: no live updates, which the spec puts out of scope. The API's service account key is a secret, kept only in Vercel's settings and a local ignored file.

### D3: Sign-in uses a Firebase ID token on every request
- Context: R1, R4, C5, AC4.2.
- Options: (A) ID token sent as a header; (B) session cookie, which adds cookie, cross-site request and expiry handling.
- Decision: A, using Google's pop-up window. For every request the API verifies the token, requires a verified email and the Google provider, then loads the user record and requires it to be active. Deactivation therefore applies from the next request.
- Consequences: one extra database read per request. Browsers can block pop-ups, so the sign-in screen explains how to allow them. An uninvited person's leftover Firebase sign-in record is deleted at once.

### D4: Hono for the API, React Router for the app
- Context: C1, NFR8.
- Decision: Hono handles API routes and runs on Vercel or Node. React Router handles screens, loading, saving, errors and the unsaved-changes warning, so no separate state or data-fetching library is needed. Zod defines each input's limits once, shared by app and API.
- Consequences: few dependencies. Every input is still checked by the API, whatever the app does.

### D5: One Firestore document per item, with entries grouped in pages
- Context: NFR1, NFR7, C7, AC14.2. Free Firestore allows 50,000 document reads a day and 1 MiB per document.
- Options: (A) one document per task or bookmark: simple, but searching 10 lists of 30 tasks costs 300 reads; (B) all entries inside the item: cheapest, but 500 long bookmarks exceed 1 MiB; (C) entries in pages of up to 50.
- Decision: C. A page always fits the limit, even with every field at its longest. Most items need one page.
- Consequences: adding an entry picks the first page with room, inside a transaction. This logic lives in one shared module.

### D6: Version numbers prevent silent overwriting
- Context: R14, "Repeated submission".
- Decision: each item's name and text, and each entry, has a version number. A save sends the version it started from; if it no longer matches, the API refuses and returns the latest version. "Replace it" saves again on top of that latest version. The browser creates the ID for anything new, so a repeated request finds the existing result instead of adding a second.
- Consequences: sharing changes do not affect content versions, so they never cause a conflict.

### D7: Search runs in the API over the user's accessible items
- Context: R12, C7.
- Options: (A) a search service, which adds cost and another copy of private data; (B) read accessible items and match text.
- Decision: B, run when the user submits the search rather than on every keystroke.
- Consequences: suits 25 users with everyday amounts of data. See the first risk for its limit.

### D8: IDDS components, with English substitutes where needed
- Context: C2, C6, NFR4, per S1.
- Decision: use `@idds/react` with its `default` theme and Tailwind for layout, as the IDDS guide recommends. Due dates use the browser's own date field, because the IDDS date picker has Indonesian text built in. English labels are passed wherever a component has an Indonesian default. A component that cannot be given English labels or fails an accessibility check is replaced by a small one using IDDS colors.
- Consequences: due dates look slightly different in each browser and follow its language.

### D9: Notes are rendered as Markdown without HTML
- Context: R9, NFR6.
- Decision: `react-markdown` with HTML and images turned off. Notes and task descriptions share an editor with three views: a plain text area, a visual editor made with Tiptap (added 2026-12-30 at the owner's request), and both side by side. Markdown stays the stored form. Tiptap writes it in its own style, so the text only changes once someone edits visually, and texts with parts it would lose are read-only there. It is loaded when first needed. `remark-gfm` shows the tables, task lists and struck-out text that it can write.
- Covers are made smaller in the browser and stored in the note as a JPEG, so no file storage service is needed. The list only says which notes have one, and each card fetches its own.
- Consequences: images in the text do not show, which matches the spec's scope.

### D10: Each tool is one folder and one registry entry
- Context: NFR8, R5.
- Decision: a tool supplies its name, icon, address and screens in a list that the navigation and home screen read. Its API routes use the shared sign-in check and, if it shares things, the shared item module. M2's wallet can skip sharing entirely.
- Consequences: there is no plug-in system; adding a tool is a normal code change.

## Data model
Firestore, in `asia-southeast1` (Singapore), next to the API. **The location cannot be changed after the database is created.**

| Collection / document | Fields |
|---|---|
| `users/{uid}` | email, emailLower, name, photoUrl, role (`admin` or `member`), status (`active` or `inactive`), createdAt |
| `invitations/{emailLower}` | email, invitedBy, createdAt |
| `todoLists/{id}`, `bookmarkFolders/{id}` | ownerId, access, title, version, pageCounts, createdAt, updatedAt; boards also color and columns (ID and name, in order) |
| `todoLists/{id}/pages/{n}` | entries: map of task ID to title, description, dueDate, column, completedAt, createdAt, version |
| `bookmarkFolders/{id}/pages/{n}` | entries: map of bookmark ID to url, title, description, hasCover, createdAt, version |
| `notes/{id}` | ownerId, access, title, body, cover, hasCover, tags, folder, version, createdAt, updatedAt |
| `noteFolders/{uid}` | folders: map of folder ID to name and parent (empty at the first level) |
| `bookmarkFolders/{id}/covers/{bookmarkId}` | cover, kept apart because a page of 50 bookmarks has no room for pictures |

- A note whose folder no longer exists counts as being in none, so deleting a folder changes no notes.
- `access` maps a user ID to `view` or `edit`. "Shared with me" is one query on that user's key. Firestore indexes such keys automatically, so no custom indexes are planned.
- `pageCounts` holds the number of entries in each page. It gives the total for the delete confirmation.
- `dueDate` is a plain date (`2026-12-31`) with no time. "Overdue" is worked out on the user's device.
- A task with `completedAt` is in the last column, whose ID is always `done`. Otherwise it is in `column`, or in the first one if that no longer exists. Completing keeps `column`, so reopening returns the task there. Boards without columns or color get the defaults, and older tasks with `started` instead of `column` are in the column `doing`, so nothing is migrated. The address and collection keep the name `todo-lists`.
- An item and its pages are deleted together in one transaction.
- Joining is one transaction: create the user, create "My tasks", remove the invitation. The person in `FIRST_ADMIN_EMAIL` joins as admin without an invitation if they have no account yet.
- Role and status changes check the number of active admins inside the same transaction, so two admins cannot remove each other at the same moment.
- This is a new database, so there is nothing to migrate.

## Interfaces / API contracts
All addresses start with `/api`. Every request carries `Authorization: Bearer <ID token>`. `{tool}` is `todo-lists`, `notes` or `bookmark-folders`.

| Operation | Who | Purpose |
|---|---|---|
| `POST /session` | anyone with a Google token | Join or sign in; refresh name and picture; return the user |
| `GET /members` | active member | Names and emails of active users other than the caller |
| `GET /admin/users`, `PATCH /admin/users/{uid}` | admin | List users; change role or status |
| `GET /admin/invitations`, `POST /admin/invitations`, `DELETE /admin/invitations/{email}` | admin | List, create, cancel |
| `GET /{tool}` | active member | Own and shared items, without note bodies or entries |
| `POST /{tool}` | active member | Create an item with a browser-made ID |
| `GET /{tool}/{id}` | owner, editor, viewer | One item with its content |
| `PATCH /{tool}/{id}` | owner, editor | Change name, note text and cover, or a board's color and columns; needs `version` |
| `GET /notes/{id}/cover` | owner, editor, viewer | The cover of a note |
| `GET /bookmark-folders/{id}/entries/{entryId}/cover` | owner, editor, viewer | The cover of a bookmark |
| `PUT /notes/{id}/folder` | owner | Put a note in one of the owner's folders; does not change its version |
| `GET`, `POST`, `PATCH`, `DELETE /note-folders[/{id}]` | active member | Only the caller's own folders |
| `DELETE /{tool}/{id}` | owner | Delete the item, its entries and all access |
| `PUT /{tool}/{id}/access/{uid}`, `DELETE /{tool}/{id}/access/{uid}` | owner; a person may delete their own | Share, change or remove access |
| `POST`, `PATCH`, `DELETE /{tool}/{id}/entries[/{entryId}]` | owner, editor | Tasks and bookmarks; `PATCH` needs `version`, and with another `folder` it moves a bookmark there in the same transaction, for owners and editors of both |
| `GET /{tool}/search` | active member | Matches with the item each belongs to |

The search text travels in the `X-Search` header, URL-encoded, so private text stays out of addresses and access logs.

Errors have the form `{ code, message, fields?, latest? }`:

| Status | When |
|---|---|
| 400 | Input breaks a limit; `fields` gives the reason for each |
| 401 | Token missing or expired; the app asks the user to sign in again over the current screen, keeping typed text |
| 403 | Not invited, inactive, not an admin, or a known item where the person's access is too low |
| 404 | The item does not exist **or** the person has no access; the two answers are identical |
| 409 | The version is out of date (`latest` is included), the last admin would be removed, or the email is already invited or registered |

## Dependencies and integrations
- Running the app: React 19, React Router, `@idds/react`, `@tabler/icons-react`, Tailwind 4, `react-markdown` with `remark-gfm`, Tiptap, Firebase web SDK (sign-in only), Hono, Zod, `firebase-admin`, `google-auth-library` (already part of `firebase-admin`; used directly because `firebase-admin` passes the service account key to Firestore in a deprecated way). Node 24. Exact versions are locked at setup.
- `jose` is held at 5.10.0 for `jwks-rsa`, a part of `firebase-admin`: Vercel cannot load version 6 from there, and the API then fails to start. Remove the hold in `package.json` once `tests/api/hosting.test.ts` passes without it.
- Building and testing: Vite, TypeScript, Vitest, Playwright, axe, Firebase emulators.
- The owner must create: a Firebase project with Google sign-in and Firestore, and a Vercel project. Settings needed are the Firebase web settings, the service account key and `FIRST_ADMIN_EMAIL`.
- The Firebase emulators need Java 25 or newer, which is not installed on this computer.

## Project structure (/app)
```
app/
  api/index.ts          Vercel entry; passes requests to server/
  server/
    app.ts              routes, error format
    auth.ts             token, active user, admin checks
    items.ts            ownership, access, versions, entry pages, search
    users.ts            joining, invitations, roles
    tools/              todo.ts, notes.ts, bookmarks.ts
  shared/               input rules and types used by both sides
  src/
    shell/              sign-in, navigation, home, theme, user management
    sharing/            share dialog, conflict dialog
    tools/              registry.ts, todo/, notes/, bookmarks/
  tests/                api/, e2e/
  firestore.rules       denies all direct access
  vercel.json           region, page and API routing
```

## Test strategy
Tests are named after AC IDs. API tests run against the Firestore and Authentication emulators, never the real project. Browser tests use Playwright against the emulators.

| AC | Level | How verified |
|---|---|---|
| AC1.1, AC1.2, AC1.3, AC2.1, AC2.2, AC2.3, AC3.1, AC3.2, AC3.3, AC3.4, AC4.2, AC4.3, AC4.4 | integration | API requests as first admin, member, uninvited and deactivated users; AC3.3 also with two simultaneous requests |
| AC7.1, AC11.1, AC11.2, AC11.3, AC12.1, AC12.2, AC13.1, AC13.2, AC13.3, AC13.4, AC13.5, AC13.6, AC13.7, AC13.8, AC14.1, AC14.2, AC15.2, AC15.3, AC-NFR5 | integration | API requests by owner, editor, viewer, unrelated member and admin for every row of the access table; direct Firestore access is refused |
| AC8.2, AC8.3 | unit | Ordering and overdue rules with fixed dates |
| AC1.4, AC1.5, AC4.1, AC5.1, AC5.2, AC5.3, AC6.1, AC6.2, AC7.2, AC8.1, AC8.4, AC8.5, AC9.1, AC9.2, AC9.3, AC9.4, AC10.1, AC11.4, AC12.3, AC15.1 | acceptance | Playwright, including the messages shown for the integration cases above |
| AC-NFR2, AC-NFR3 | acceptance | Main steps at 360, 768 and 1440 px in Chromium, Edge, Firefox and WebKit; the previous major versions and a real Android phone and iPhone are checked by hand before release |
| AC-NFR4 | acceptance | axe on each screen in light and dark, plus a keyboard-only run |
| AC-NFR8 | acceptance | A sample tool is added to the registry during the test |
| AC-NFR1 | release check | Timed requests and page loads on the deployed app, with NFR7's item and entry counts and everyday text lengths, using a separate test Firebase project |

The remaining edge cases (failed save, failed loading, repeated submission, expired session) each get one test at the lowest level that shows the behavior.

## Risks and mitigations
- **Free database limit**: 50,000 reads a day are shared by everyone. A user at the NFR7 maximum could use about 1,100 reads for one search, so roughly 45 such searches would use up a day. Everyday use is far lower. When the limit is reached, the app shows an error until the next day. Usage is checked in the Firebase console after launch.
- **Free hosting terms**: see D1. Approved for personal use; revisit if that changes.
- **No backups on the free plan**: accepted in Q11. Revisit before M2, because wallet data is harder to recreate.
- **IDDS gaps**: Indonesian labels, unknown accessibility quality and frequent releases. The version is locked, and accessibility is checked from the first screen on.
- **Inter font loaded from Google**: page visits contact Google Fonts. The font is served from the app instead if the stylesheet allows it cleanly.
- **Service account key leaks**: it gives full database access. It never enters the repository or browser code, and can be replaced in the Firebase console.
- **First visit after a quiet period**: Vercel publishes no start-up time in the pages checked. The first deployed slice measures it against the 10-second limit.

## Assumptions / out of scope
- Most users are in or near Indonesia, so data and API are placed in Singapore. Jakarta is also offered for Firestore, but the API would still run in Singapore.
- Scope is exactly the approved spec; nothing here adds behavior.
