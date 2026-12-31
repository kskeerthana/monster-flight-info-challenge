# Arrivio

[Arrivio](https://arrivio-flight-info.web.app) is an Angular app for submitting flight arrival details. Sign in and enter your flight manually or scan a boarding pass.

## Run locally

Use Node.js 22.22 or later in the 22.x series.

1. Enable email/password sign-in in Firebase and save your web app config as `public/firebase.json`.
2. Create `src/challenge-token.ts` with `export const token = 'YOUR_CHALLENGE_TOKEN';` using the supplied token.
3. Run `npm ci`, then `npm start`. Open [localhost:4200](http://localhost:4200).

Local submissions go to the live API.

Watch Walkthrough:
https://github.com/user-attachments/assets/ead2c459-0744-4631-b48e-548e9d9a64af



