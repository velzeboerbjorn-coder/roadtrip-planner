# RoadTrip Planner Pro

A mobile-first road-trip planner that estimates a driving route and finds mapped hotels near a chosen driving-time checkpoint. No Google Maps API key is required.

## Run locally

1. Install Node.js 20 or newer.
2. In a terminal, open the `server` folder.
3. Run `npm install`.
4. Run `npm start` and open `http://localhost:3000`.

## Free map data

- **Nominatim / OpenStreetMap** searches for the start and destination.
- **OSRM** calculates an estimated driving route and duration.
- **Overpass / OpenStreetMap** finds hotels mapped near the planned stop.
- The app can open the finished route in Google Maps, but Google Maps is not used as the route-data provider.

No API key or Google Cloud billing setup is needed. Public OpenStreetMap services have fair-use limits and may occasionally be busy. Not every hotel is listed, and hotel ratings, live room prices, availability and booking are not included. Route estimates do not include live traffic.

## Deploy on Render

Create a Node web service from this repository, with build command `cd server && npm install` and start command `cd server && npm start`. No API-key environment variable is needed. The free instance may sleep when idle.

## Install on phone

Open the deployed HTTPS address in Chrome (Android) or Safari (iPhone). Choose **Install app** or **Add to Home Screen**.

## Chrome extension

The `extension` folder contains a Chrome side-panel extension. Load the folder using Chrome → Extensions → Developer mode → Load unpacked. Open Google Maps and click the RoadTrip Planner extension icon to use the planner beside it.
