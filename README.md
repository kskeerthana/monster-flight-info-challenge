# Arrivio

Angular 21 flight arrival form with Firebase email/password authentication and Firebase Hosting.

## Code organization

Under `src/app`, `features/login` handles sign-in and password recovery. `features/flight` owns the form, airline picker and receipt. Both use the theme switch in `shared`.

- `core` keeps Firebase initialization, session operations, route guards and API configuration together.
- `models` defines the submission contract, `utils` prepares local dates and payloads, and `services` sends the HTTP request.
- `src/styles/_theme.scss` defines the palette and Material typography. `src/styles.scss` applies the global layout and text styles.

## Local development

Use Node 22.22 or later in the Node 22 series. Create `src/challenge-token.ts` with `export const token = "YOUR_ENCODED_CHALLENGE_TOKEN";` using the supplied header value. This file is excluded from Git. Run `npm install` and keep the resulting package-lock.json in version control.

1. Register a web app in your Firebase project. Enable Email/Password in Authentication and create a reviewer user. Share its credentials privately.
2. Save the Firebase web configuration object as valid JSON in `public/firebase.json` for local development. Include apiKey, authDomain, projectId and appId. Never use service account credentials. The local file is ignored by Git.
3. Run `npm start` and visit http://localhost:4200. Local development uses real Firebase sign-in and sends real submissions unless intercepted by tests.

## Verification

- `npm test` runs payload tests with Node.
- Run `npx playwright install chromium`, set TEST_EMAIL and TEST_PASSWORD in the shell for a test user, then run `npm run e2e` with port 4200 free. The test uses Firebase Auth and intercepts the challenge POST.
- `npm run build` creates the browser bundle. Check direct navigation to /flight and refresh after deployment.

## Hosting

Run `npx firebase-tools login` and `npx firebase-tools deploy --only hosting --project arrivio-flight-info` after building. Use the same project as Authentication. Production reads the web configuration from Firebase Hosting's reserved /__/firebase/init.json URL. Remove the local public/firebase.json before building for deployment if using a separate development project.

## Design and assumptions

Session persistence keeps login across refreshes in the same tab. The router waits for Firebase initialization. The confirmation summary lives only in memory. Dates and times stay in destination-local form without timezone conversion. The API is assumed to allow browser requests with custom headers and use HTTP 2xx for success. A timeout cannot determine whether the server accepted a submission, so retries are manual.

At startup, `src/main.ts` provides the endpoint and request headers through the typed `API_CONFIG` injection token. Tests can supply `{ provide: API_CONFIG, useValue: testConfig }` to replace the configuration without editing `FlightService`.

Verify the candidate spelling in src/app/core/api.config.ts before live submission. The provided token is visible in browser requests. The guard controls access to the form only. Server-side protection would require an API that validates Firebase ID tokens or a trusted proxy with restricted upstream access.
