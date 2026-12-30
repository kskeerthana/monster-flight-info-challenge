# Arrivio

[Arrivio](https://arrivio-flight-info.web.app) is an Angular app for sharing flight arrival details. Sign in with the reviewer account shared separately.

## Run locally

Use Node.js 22.22 or later in the 22.x series.

1. Enable email and password sign-in in Firebase and save your web app config as `public/firebase.json`.
2. Create `src/challenge-token.ts` with `export const token = 'YOUR_CHALLENGE_TOKEN';` using the supplied token.
3. Run `npm install`, then `npm start`. Open [localhost:4200](http://localhost:4200).

Local submissions go to the live API. Run `npm test` for unit tests.

Flight suggestions use a snapshot of [Virtual Radar Server route data](https://github.com/vradarserver/standing-data). Coverage varies by airline. Use the number on your ticket if it differs.
