# Arrivio

Arrivio is a small Angular 21 app for sharing flight arrival details. It uses Firebase for sign-in and hosting.

[Open Arrivio](https://arrivio-flight-info.web.app) and sign in with the reviewer account shared separately.

Enter your flight number, airline, and guest count. Use the local date and time at your destination. If your airline is missing from the list, you can type its name. Comments are optional.

After a successful submission, you’ll see a summary of your flight. If the request fails, your details stay in the form so you can try again.

## Run locally

Use Node.js 22.22 or a later 22.x release. From the project folder, run `npm install`.

In Firebase, register a web app, enable email and password sign-in, and create a test user. Then add two files that Git ignores.

- `public/firebase.json` holds the Firebase web app configuration. Copy the configuration object from Firebase project settings and save it as valid JSON.
- `src/challenge-token.ts` holds the token from the challenge instructions. Use the original encoded value in place of the example below.

```ts
export const token = 'YOUR_CHALLENGE_TOKEN';
```

Run `npm start` and open [localhost:4200](http://localhost:4200).

The local app sends real submissions to the challenge API. The browser tests below intercept those requests.

## Run the tests

Run `npm test` for the unit tests.

For browser tests, stop the local server first. Playwright starts its own server on port 4200. These tests simulate Firebase sign-in, so you can run them without a test account.

```sh
npx playwright install chromium
npm run e2e -- tests/features.spec.ts
```

To also test sign-in against Firebase, set `TEST_EMAIL` and `TEST_PASSWORD` in your shell and run `npm run e2e`.

## Deploy to Firebase

The hosted app reads its configuration from Firebase Hosting. If you use a separate Firebase project for development, move `public/firebase.json` out of the public folder before building.

```sh
npm run build
npx firebase-tools login
npx firebase-tools deploy --only hosting --project arrivio-flight-info
```

## How the app is organized

The sign-in and flight screens live in `src/app/features`. The flight form keeps the arrival date and time as entered and sends them through `FlightService`.

Angular provides the API endpoint and headers through `API_CONFIG`, defined in `src/app/core/api.config.ts`. Keeping the token out of Git prevents it from appearing in the repository, but anyone using the app can see it in the browser’s network requests.
