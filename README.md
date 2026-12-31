# Arrivio

[Arrivio](https://arrivio-flight-info.web.app) is an Angular app for sharing flight arrival details. Sign in with the reviewer account shared separately.

## Run locally

Use Node.js 22.22 or later in the 22.x series.

1. Enable email and password sign-in in Firebase and save your web app config as `public/firebase.json`.
2. Create `src/challenge-token.ts` with `export const token = 'YOUR_CHALLENGE_TOKEN';` using the supplied token.
3. Run `npm install`, then `npm start`. Open [localhost:4200](http://localhost:4200).

Local submissions go to the live API. Run `npm test` for unit tests.

Flight suggestions use a snapshot of [Virtual Radar Server route data](https://github.com/vradarserver/standing-data). Coverage varies by airline. Use the number on your ticket if it differs.

## Smart autofill

Run `npm install` before building so Angular can copy the barcode, PDF and English OCR readers from node_modules into /reader. Camera capture requires HTTPS or localhost and permission. Test with a synthetic pass on a phone before release. Verify that the preview closes on cancel and that no fields change until a flight is selected.

Scan a standard airline BCBP code or choose a PNG, JPEG or unlocked PDF (up to 10 MB, first three PDF pages). Files are processed locally. The barcode supplies a flight number and route. To read arrival details on mobile, choose **Scan pass → Capture ticket** and frame the whole ticket. Airline names are suggested from the local carrier list. For text extraction, use labels such as `Flight: DL 42`, `Arrival date: 2027-05-02` and `Arrival time: 1:05 PM`. The parser also recognizes ARR, STA, English month names, 24-hour times and unambiguous numeric dates. Include the year. Ambiguous dates such as 03/04/2027 require manual entry. Results are suggestions. Other layouts, codeshares, multiple flights and low-quality photos can require manual correction. Verify the destination date and time even if the form already contained values. Guest count and comments stay unchanged.

### Free setup

The challenge uses Firebase Spark with on-device barcode scanning and OCR. No Aviationstack key or Cloud Functions deployment is needed. After applying a flight, the form prompts for any missing arrival date or local arrival time. You can also fill out the entire form manually.

### Future enhancement — scheduled arrivals (disabled)

When a pass provides a route but lacks arrival details, the optional Firebase callable in `schedule/` can query [Aviationstack](https://aviationstack.com/documentation) after the signed-in user confirms the full departure date and selects **Check schedule**. The lookup uses only the flight number, airport codes and departure date. The document and barcode stay on the device. The app checks for one matching itinerary and uses the destination time zone. It leaves uncertain results for manual entry. A departure date alone is never used as the arrival date.

The default Hosting build leaves lookup disabled. To enable it on a project provisioned for Functions and the provider's date-filtered flights endpoint, review billing, access controls and quotas first. Install the function dependencies with `npm install --prefix schedule`. Set the server secret using `npx firebase-tools functions:secrets:set AVIATIONSTACK_KEY --project PROJECT_ID`. Deploy only the optional function using `npx firebase-tools deploy --config firebase.schedule.json --only functions:arrivio-schedule --project PROJECT_ID`. After validating the service, add `<meta name="flight-schedule" content="enabled">` in the head of src/index.html and rebuild Hosting. Date coverage depends on the provider and plan. Keep the API key out of the client.
