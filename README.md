# RoadTrip Planner Pro

A mobile-first road-trip planner that calculates a driving route and finds hotels near a chosen driving-time checkpoint.

## Run locally

1. Install Node.js 20 or newer.
2. In a terminal, open the `server` folder.
3. Run `npm install` and copy `.env.example` to `.env`.
4. Add a Google Maps API key to `.env` as `GOOGLE_MAPS_API_KEY=...`.
5. Run `npm start` and open `http://localhost:3000`.

## Google APIs

Enable **Directions API** and **Places API (New)** in Google Cloud. Keep the key on the server, never in frontend code. Google Cloud billing may be required; ask a parent/guardian to help with billing setup if needed.

## Deploy on Render

Create a Node web service from this repository, in the Frankfurt region, with build command `cd server && npm install` and start command `cd server && npm start`. Add `GOOGLE_MAPS_API_KEY` as a secret environment variable in Render. The free instance may sleep when idle.

## Install on phone

Open the deployed HTTPS address in Chrome (Android) or Safari (iPhone). Choose **Install app** or **Add to Home Screen**.

## What the app currently does

- Calculates a route and estimated driving time using Google Directions.
- Can request current traffic duration.
- Finds nearby hotel listings at the selected driving-time checkpoint using Google Places.
- Opens the route in Google Maps.

Hotel listings, ratings and website links are not live room availability or prices. Actual booking and room prices require a separate hotel booking provider API and partner access; this version does not make bookings.

## Chrome extension

The `extension` folder contains a simple Chrome extension launcher. After deployment, edit `PLANNER_URL` in `extension/popup.js` to your Render URL, then load the folder using Chrome → Extensions → Developer mode → Load unpacked.
