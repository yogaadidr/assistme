---
doc: specification
scope: delta
iteration: 2026-w52-01-m1-base-app
status: approved        # draft | in-review | approved
updated: 2026-12-27
sources: [S1]
adds: [R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15]
changes: []
deprecates: []
---

# Specification: M1 base app

References such as (Q5) point to the decision recorded in [clarifications.md](clarifications.md).

## Problem
Everyday information such as tasks, notes and saved links is scattered across separate apps, and passing a piece of it to a colleague means copying it into a chat or email, where it goes stale. The owner wants one place for these tools that works on computer and phone, can grow over time, and lets chosen items be shared with chosen colleagues while everything else stays private.

## Goals / Non-goals
- Goal: one signed-in place for todos, notes and bookmarks.
- Goal: share a specific item with a specific colleague, and take that access back.
- Goal: a base that later tools, starting with the M2 wallet, can join.
- Non-goal: a public product that strangers can sign up for.
- Non-goal: live co-editing in the style of an online document editor.

## Terms
- **Tool**: a self-contained part of the app: Todo, Notes or Bookmarks in M1.
- **Item**: the unit that is owned and shared: a **todo board**, a **note** or a **bookmark folder**.
- **Entry**: something inside an item: a **task** on a todo board or a **bookmark** in a folder. An entry always has the same access as its item.
- **Owner** (of an item): the user who created it. The person who runs the app is called the **product owner**.

## Actors
- **Visitor**: anyone who opens the app without being signed in.
- **Member**: an invited, active user.
- **Admin**: a member who also manages invitations and users.

Access to an item:

| Action | Owner | Editor | Viewer | Anyone else, including admins |
|---|---|---|---|---|
| Read the item and its entries | yes | yes | yes | no |
| Change its name, text or entries | yes | yes | no | no |
| Share it, change access, remove access | yes | no | no | no |
| Give up their own access | n/a | yes | yes | n/a |
| Delete the item | yes | no | no | no |

## User stories
- US1: As an admin, I want to invite colleagues so that only people I trust can enter.
- US2: As an admin, I want to deactivate someone so that they lose access when they should.
- US3: As a member, I want to sign in with my Google account so that I have no extra password.
- US4: As a member, I want to track tasks with due dates so that I know what to do next.
- US5: As a member, I want to write and find notes so that I do not lose information.
- US6: As a member, I want to save and organize links so that I can return to them.
- US7: As a member, I want to share one item with a colleague so that we use the same up-to-date copy.
- US8: As a member, I want to use the app on my computer and phone so that my information is always at hand.

## Requirements

### Access and users
- R1: A person signs in with a Google account. Only the first admin, people with an open invitation and active members get in. The first admin is named by email when the app is set up.
- R2: An admin can invite a person by email address, see open invitations and cancel them. The app does not send the invitation; the admin passes on the app's address (Q6).
- R3: An admin can see all users with name, email, role and status, change a role between member and admin, and deactivate or reactivate a user. At least one active admin always remains.
- R4: Signing out or being deactivated ends access. A deactivated user's items are kept, and people they were shared with keep their access (Q8).

### App shell
- R5: Every signed-in screen offers navigation to all tools, the user's name and picture, a light/dark choice and sign-out. Admins also see user management. After sign-in the user lands on a home screen listing the tools.
- R6: Each tool separates the user's own items from items shared with them, and shows a helpful empty state when there are none.

### Todo
- R7: A member can create, rename and delete todo boards. A new member starts with one board named "My tasks", which behaves like any other. A board has a color, chosen from a fixed set, and its own columns, which can be added, renamed, reordered and deleted. A new board has To do, In progress and Done. The last column always holds the completed tasks; it can be renamed but not moved or deleted. Tasks of a deleted column move to the first one.
- R8: On a board, a task has a title and optionally a description and a due date. It can be added, edited, moved, completed, reopened and deleted. A task is added and edited in a dialog. Each column can start a new task, which goes to that column. A task can be moved to any column by dragging it with a mouse, or by choosing the column in its dialog, which also works by touch and keyboard. The description is written in Markdown with formatting buttons, as text, in a visual editor, or in both side by side, and shown formatted on the card. Within the open columns, tasks are ordered by due date with undated ones last, then by creation time. The last column shows the most recently completed first. Open tasks past their due date are marked overdue.

### Notes
- R9: A member can create, read, edit and delete notes. A note has a title and a body written in Markdown, shown formatted when reading (Q5), with formatting buttons, as text, in a visual editor, or in both side by side when writing. It can have a cover picture. Notes are listed as cards with their cover, and are ordered by most recently changed. A card and the note itself show when the note was created and changed. A note can have tags, kept in small letters, and the notes can be filtered by one tag. A person can keep their own notes in folders, and those folders can hold folders, but no deeper. Folders are private to that person: a shared note shows no folder to others. Deleting a folder also deletes the folders inside it, but keeps the notes, which are then in no folder. Anyone who can read a note can export its title and text as a Markdown file.

### Bookmarks
- R10: A member can create, rename and delete bookmark folders.
- R11: Within a folder, a bookmark has a web address, a title and optionally a description. It can be added, edited, opened and deleted; adding and editing happen in a dialog. It can have a cover picture, and is shown as a card with its cover and the day it was created. If no title is given, the site's name taken from the address is used (Q10). Bookmarks are ordered by title.

### Across tools
- R12: Each tool has a search that finds text in everything the user can access in that tool, ignoring upper and lower case.
- R13: The owner of an item can share it with any active member, with view or edit access, change that access and remove it. The owner finds people by name or email in a list of active members (Q9). People with access can see who owns the item and can give up their own access.
- R14: An older copy never silently overwrites a newer change. If someone else changed the same note, task, bookmark or name after the user opened it, saving is stopped, the user keeps what they typed and can choose to load the latest version or replace it (Q12).
- R15: Deleting asks for confirmation, names what will be lost and is permanent (Q7). Deleting an item also deletes its entries and removes everyone's access to it.

### Quality
- NFR1: On a normal 4G or office connection, 95% of screens show their content within 2 seconds and 95% of saves are confirmed within 1 second. The first visit after a quiet period may take up to 10 seconds and shows a loading state.
- NFR2: Every function works at widths from 360 px to 1920 px, by touch, mouse and keyboard, without sideways scrolling of the page.
- NFR3: The current and previous major versions of Chrome, Edge, Firefox and Safari are supported, including Chrome on Android and Safari on iOS.
- NFR4: Screens meet WCAG 2.1 level AA.
- NFR5: Access rules hold for every request to read or change data, including requests made outside the app's screens. An attempt to reach something without access gives the same answer as something that does not exist.
- NFR6: Text from users is never run as code, and bookmark addresses are limited to `http` and `https`.
- NFR7: The first version supports 25 users, and for each user 100 items per tool and 500 entries per item, within NFR1.
- NFR8: A new tool can be added without changing how existing tools behave, and reuses the same sign-in, navigation and sharing rules.

### Constraints
- C1: The user interface is built with React and Vite (reason: product owner's choice).
- C2: The interface uses the INA Digital Design System with its neutral default theme, and shows no government names or logos (reason: product owner's choice of design system; the app is not a government service, per S1).
- C3: The backend must run on Vercel or Render; the Plan picks one (reason: product owner's choice).
- C4: Data is stored in Firebase (reason: product owner's choice).
- C5: Google is the only way to sign in during M1 (reason: product owner's choice; avoids handling passwords).
- C6: The interface is in English (reason: product owner's choice).
- C7: Running M1 stays within free hosting and database plans (Q11).

### Limits
| Field | Required | Longest |
|---|---|---|
| Todo board, folder or note title | yes | 120 characters |
| Task title, bookmark title | task: yes, bookmark: no | 200 characters |
| Task or bookmark description | no | 2,000 characters |
| Note body | no | 100,000 characters |
| Column name | yes | 50 characters; 2 to 12 columns on a board |
| Folder name for notes | yes | 50 characters; 100 folders for each person |
| Tag | no | 30 characters; 10 tags on a note |
| Note or bookmark cover | no | any size, made smaller to about 150 KB before saving |
| Web address | yes | 2,048 characters |

Spaces at the start and end of titles and addresses are removed before checking.

## Acceptance criteria

### Access and users
- AC1.1: Given an open invitation for an email address, when its holder signs in with that Google account, then they become an active member, the invitation closes and the home screen opens.
- AC1.2: Given no invitation, when a person signs in with Google, then they are told access is by invitation, no account is created and no app data is shown.
- AC1.3: Given a new installation, when the person named as first admin signs in, then they enter as an admin.
- AC1.4: Given a visitor opens the address of an inner screen, when they finish signing in, then that screen opens.
- AC1.5: Given a visitor closes the Google sign-in window or it fails, when they return, then the sign-in screen is still usable and says sign-in was not completed.
- AC2.1: Given an admin, when they invite a valid email address, then it appears among open invitations with its date.
- AC2.2: Given an address that already has an account or open invitation, in any letter case, when an admin invites it, then no second invitation is made and the reason is shown.
- AC2.3: Given an open invitation, when an admin cancels it and its holder then signs in, then AC1.2 applies.
- AC3.1: Given an admin, when they open user management, then every user is listed with name, email, role and status.
- AC3.2: Given a member who is not an admin, when they try to reach user management or its data by any route, then they are refused.
- AC3.3: Given only one active admin, when anyone tries to deactivate that admin or make them a member, then it is refused with the reason.
- AC3.4: Given an admin changes a member's role, when that member next loads a screen, then the new role applies.
- AC4.1: Given a signed-in user, when they sign out, then going back in the browser shows no private content.
- AC4.2: Given a user signed in on any device, when an admin deactivates them, then within 1 minute every request they make is refused and they are told the account is inactive.
- AC4.3: Given a deactivated user, when an admin reactivates them, then they can sign in and find their items and access as before.
- AC4.4: Given a board shared by a user who is then deactivated, when a colleague with access opens it, then it still works at the colleague's access level.

### App shell
- AC5.1: Given a signed-in member, when they are on any screen, then Todo, Notes and Bookmarks can each be reached in at most two actions, at 360 px and at 1440 px wide.
- AC5.2: Given a member picks dark mode, when they reload or return on the same device, then dark mode is still on.
- AC5.3: Given a member who is not an admin, when they view the navigation, then user management is not shown.
- AC6.1: Given a member with own and shared items, when they open a tool, then the two groups are clearly separated and each shared item names its owner.
- AC6.2: Given a member with no items in a tool, when they open it, then they see a short explanation and a way to create the first one.

### Todo
- AC7.1: Given a new member, when they first open Todo, then a board named "My tasks" exists.
- AC7.2: Given a member, when they create or rename a board with a valid name, then the new name is shown and is still there after a reload.
- AC7.3: Given a board the user can edit, when they add, rename, reorder or delete columns, then the board shows them and is the same after a reload. No task is lost.
- AC7.4: Given a board the user can edit, when they choose a color, then the board and its entry in the list show it.
- AC8.1: Given a board the user can edit, when they add a task with only a title from a column, then it appears in that column.
- AC8.2: Given tasks with and without due dates, some completed, when the board is shown, then the order matches R8.
- AC8.3: Given an open task due yesterday by the date on the user's device, when the board is shown, then it is marked overdue in words or an icon with a text label, not by color alone; a task due today is not.
- AC8.4: Given an open task, when the user completes it and then reopens it, then it returns to the column it was in before.
- AC8.5: Given an empty or too long title, when the user saves, then nothing is saved, the field shows the reason and the typed text remains.
- AC8.6: Given a board the user can edit, when they drag a task to another column or choose that column in the task's dialog, then it is shown there and is still there after a reload. Someone who can only view the board cannot move tasks.
- AC8.7: Given a move that cannot be saved, when the save fails, then the task returns to its column and shows the reason.

### Notes
- AC8.8: Given a task's dialog, when the user formats the description with the buttons, then the visual editor and the card show it formatted.
- AC9.1: Given a member, when they save a note with headings, lists, links and emphasis, then reading it shows them formatted.
- AC9.2: Given a note containing HTML or script text, when anyone reads it, then nothing runs.
- AC9.3: Given unsaved changes, when the user tries to leave the note, then they are warned and can stay.
- AC9.4: Given several notes, when a note is changed, then it moves to the top of its group.
- AC9.5: Given a note the user can edit, when they choose a JPEG, PNG or WebP picture as its cover, then the note and its card show it, only to people with access. Any other file is refused with the reason.
- AC9.6: Given a member's folders, when they put a note in a folder or in a folder inside it, then it is listed there. A third level is refused.
- AC9.7: Given notes with tags, when the user chooses a tag, then only notes with that tag are listed, from all folders and from others.
- AC9.9: Given a text and the visual editor side by side, when the user changes either one, then the other shows the change.
- AC9.10: Given a note, when the user only looks at it in the visual editor, then its text stays exactly as it was. Text the visual editor would lose, such as pictures, HTML and link references, can only be changed as text.
- AC9.8: Given a note the user can read, when they export it, then they get a `.md` file named after the note with its title and its text as typed.

### Bookmarks
- AC10.1: Given a member, when they create or rename a folder with a valid name, then the new name is shown and is still there after a reload.
- AC11.1: Given a folder the user can edit, when they save `https://example.com/page` without a title, then the bookmark is titled `example.com`.
- AC11.2: Given an address typed without `http://` or `https://`, such as `example.com`, when it is saved, then `https://` is added.
- AC11.3: Given an address of another kind, such as `javascript:` or `file:`, or one that is not valid, when the user saves, then it is refused with the reason.
- AC11.5: Given a bookmark the user can edit, when they choose a picture as its cover, then its card shows it, only to people with access.
- AC11.6: Given a bookmark the user can edit, when they choose another folder in its dialog and save, then it moves there with its cover and created date. Only folders they can edit are offered.
- AC11.4: Given a bookmark, when the user opens it, then the site opens in a new tab and the app stays open.

### Across tools
- AC12.1: Given own and shared items, when the user searches part of a word in a title, tag, note body, description or web address in any letter case, then matches from both groups appear, each showing the item it belongs to.
- AC12.2: Given an item the user cannot access, when they search text it contains, then it does not appear.
- AC12.3: Given no match, when the user searches, then the screen says so and the search can be cleared.
- AC13.1: Given an item, when its owner gives an active member view access, then that member finds it in their shared group on their next load and has no way to change it.
- AC13.2: Given edit access, when the member changes the item's content, then the owner sees the change on their next load.
- AC13.3: Given view or edit access, when that person tries to share or delete the item by any route, then it is refused.
- AC13.4: Given a shared item, when the owner removes a person's access, then that person's next request for it is refused.
- AC13.5: Given an owner changes access from edit to view, when that person tries to save, then it is refused, they are told why and their typed text remains.
- AC13.6: Given a shared item, when a person gives up their access, then it leaves their shared group and the owner no longer sees them among those with access.
- AC13.7: Given an owner looks for someone to share with, when the list appears, then it leaves out the owner, invited people who have not joined and deactivated users.
- AC13.8: Given an admin with no access to an item, when they try to read it by any route, then they are refused.
- AC14.1: Given two people opened the same note, when the second saves after the first, then the second save is stopped and both choices in R14 are offered with the typed text intact.
- AC14.2: Given two people change different tasks in the same list, when both save, then both changes are kept.
- AC15.1: Given a user starts deleting, when they cancel the confirmation, then nothing changes.
- AC15.2: Given a board or folder with entries, when its owner deletes it, then the confirmation states the number of entries and of people who will lose access, and afterwards it is gone for everyone.
- AC15.3: Given a person has an item open that is then deleted, when they next act on it, then they are told it is no longer available.

### Quality
- AC-NFR1: Given the data amounts in NFR7, when screen and save times are measured on the deployed app, then they meet NFR1.
- AC-NFR2: Given widths of 360, 768 and 1440 px, when the main steps of each user story are carried out, then each can be completed without sideways page scrolling.
- AC-NFR3: Given each browser in NFR3, when the main steps of each user story are carried out, then each can be completed.
- AC-NFR4: Given each screen in light and dark mode, when checked with an automated accessibility tool and by keyboard alone, then there are no level A or AA failures.
- AC-NFR5: Given each row of the access table, when the action is requested directly rather than through a screen, then the result matches the table.
- AC-NFR8: Given a sample tool added in a test, when the existing tools' tests run, then they pass unchanged and the sample tool appears in the navigation.

NFR6 is covered by AC9.2 and AC11.3. NFR7 is covered by AC-NFR1.

## Edge cases and failure modes
- **No connection or a failed save**: the user is told the change was not saved, keeps what they typed and can try again. The app never shows an unsaved change as saved.
- **Repeated submission**: pressing a save or add button twice creates one result.
- **Failed loading**: the screen shows an error with a retry, not an empty state.
- **Session ends while typing**: the user is asked to sign in again and is warned before typed text would be lost.
- **Name or picture missing or changed at Google**: the email is shown if there is no name, initials if there is no picture; both refresh at each sign-in.
- **Same address saved twice**: allowed.

## Out of scope
- Wallet and any tool not named above
- Sign-in without Google, open registration, and sharing with people who have no account or by public link
- Sharing a single task or bookmark, moving entries between items, and passing ownership to someone else
- Reminders, notifications, recurring tasks, priorities, subtasks and assigning tasks
- Attachments, images in the text of notes, tags on anything but notes, and version history
- Importing data, exporting anything but a single note, browser extensions and page previews for bookmarks
- Working offline, app store versions, and seeing others' changes without reloading
- Permanently erasing a user account

## Open questions
None. Q1 to Q12 are answered in [clarifications.md](clarifications.md).
