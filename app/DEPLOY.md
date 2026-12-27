# Putting the app online

You need a Google account, a GitHub account and a Vercel account. Everything here fits the free plans. Vercel's free plan is for personal, non-commercial use only.

## 1. Create the Firebase project
1. Open https://console.firebase.google.com and create a project. Analytics is not needed.
2. **Authentication** > **Get started** > **Sign-in method**: turn on **Google** and nothing else.
3. **Firestore Database** > **Create database**: choose **asia-southeast1 (Singapore)** and production mode. **The location cannot be changed later.**
4. **Project settings** > **General** > **Your apps**: add a web app without Firebase Hosting. Note its `apiKey`, `authDomain` and `projectId`.
5. **Project settings** > **Service accounts** > **Generate new private key**. This file gives full access to the data. Do not share it or put it in the project folder.

## 2. Close direct access to the database
From the `app` folder, with your own project ID:

```bash
npx firebase login
```

```bash
npx firebase deploy --only firestore:rules --project YOUR_PROJECT_ID
```

## 3. Create the Vercel project
1. Push the repository to GitHub, then import it at https://vercel.com/new.
2. Set **Root Directory** to `app`. Vercel finds the other build settings itself.
3. Add these environment variables:

| Name | Value |
|---|---|
| `VITE_FIREBASE_API_KEY` | `apiKey` from step 1.4 |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` from step 1.4 |
| `VITE_FIREBASE_PROJECT_ID` | `projectId` from step 1.4 |
| `FIREBASE_SERVICE_ACCOUNT` | the whole text of the key file; mark it as sensitive |
| `FIRST_ADMIN_EMAIL` | your Google email address |

4. Deploy, and note the address, such as `assistant-example.vercel.app`.
5. In Firebase, **Authentication** > **Settings** > **Authorized domains**: add that address without `https://`.

## 4. Check it
- `https://YOUR_ADDRESS/api/health` answers `{"status":"ok"}`.
- `https://YOUR_ADDRESS/api/anything` answers with `not_found`, not a web page.
- Signing in with the first admin's account opens Home, and **User management** is in the account menu.
- Opening `https://YOUR_ADDRESS/notes` directly works.
- After at least an hour without visits, the first visit shows content within 10 seconds.

To use the real project from this computer, copy `.env.example` to `.env.local` and fill in the same values.

## 5. Time the app with a lot of data
This fills a project with about 100,000 made-up entries, so it needs its own Firebase project. Never use the real one.

1. Repeat step 1 for a second Firebase project with the word `test` in its ID, such as `assistant-test-1234`.
2. Repeat step 2 for that project, and step 3 as a second Vercel project with that project's values. `FIRST_ADMIN_EMAIL` is your own address.
3. In the `app` folder, create a file `.env.timing`. Git ignores it.

```
TIMING_ADDRESS=https://YOUR_TEST_ADDRESS
TIMING_KEY_FILE=/full/path/to/the/test/project/key.json
```

4. Start it, then sign in with Google in the window that opens:

```bash
npm run timing
```

It checks that the address and the key belong to the same test project, fills it, and measures on your own connection and on a simulated 4G connection. The last lines say `MET` or `NOT MET` for screens (95% within 2 seconds) and saves (95% within 1 second). One run uses more than half of a day's free database reads, so run it at most once a day.

## 6. Check it on real devices
Do this on an Android phone with Chrome and on an iPhone with Safari, on the real address.

- Sign in with Google. The Google window opens and returns to the app.
- Add a list, a task with a due date, a note and a bookmark. Tapping a field does not zoom the page, and the keyboard does not cover the field or the Save button for good.
- Open the account menu, switch to dark mode, and read a list and an error message, such as saving a task without a title.
- Share the list with a colleague, scroll to the end of the dialog, and close it.
- Turn the phone sideways. No screen scrolls sideways, and the buttons at the bottom stay reachable.
- Open a bookmark. It opens in a new tab and the app is still there.

On a computer, repeat the first two steps in the previous major version of Chrome, Edge, Firefox and Safari.
