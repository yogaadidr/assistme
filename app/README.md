# Assistant app

Behavior is defined in [`../specs`](../specs); change the spec before the code. The structure and reasons are in the [M1 plan](../specs/iterations/2026-w52-01-m1-base-app/plan.md).

Needs Node 24 and, for the tests, Java 25 or newer. Run `npx playwright install chromium` once to get the test browser.

| Command | Purpose |
|---|---|
| `npm install` | Install libraries |
| `npm run dev` | Run the app with your real Firebase project. Needs `.env.local` |
| `npm run dev:local` | Run the app with local Firebase and made-up accounts, without any real project. Sign in once as `first.admin@example.com` to become admin. Data is gone when it stops |
| `npm test` | Start local Firebase, then run the API and browser tests |
| `npm run check` | Type check, tests and build |
| `npm run test:browsers` | Run the main steps in Firefox, WebKit (Safari's engine) and Edge. Install them once with `npx playwright install firefox webkit msedge` |
| `npm run timing` | Time the deployed app with a lot of data, on a separate test project. See [DEPLOY.md](DEPLOY.md), step 5 |
| `npm run timing:local` | Try the timing script itself on local Firebase. Its times say nothing about the real app |

Settings are listed in `.env.example`. To put the app online, follow [DEPLOY.md](DEPLOY.md).
