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
