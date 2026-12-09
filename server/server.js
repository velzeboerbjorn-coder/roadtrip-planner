import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

dotenv.config();
const app = express();
const PORT = process.env.PORT || 3000;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "public");
const allowedOrigin = process.env.ALLOWED_ORIGIN || "http://localhost:3000";

app.use(cors({ origin: allowedOrigin === "*" ? true : allowedOrigin.split(",").map(x => x.trim()) }));
app.use(express.json({ limit: "100kb" }));
app.use(express.static(publicDir));
app.get("/api/health", (_req, res) => res.json({ ok: true, mapsConfigured: Boolean(process.env.GOOGLE_MAPS_API_KEY) }));

function cleanString(value, max = 180) { return typeof value === "string" ? value.trim().slice(0, max) : ""; }

app.post("/api/plan", async (req, res) => {
  try {
    const origin = cleanString(req.body?.origin);
    const destination = cleanString(req.body?.destination);
    const maxDrivingHours = Math.min(12, Math.max(1, Number(req.body?.maxDrivingHours) || 6));
    const departureTime = req.body?.departureTime === "now" ? "now" : null;
    if (!origin || !destination) return res.status(400).json({ error: "Vul een vertrekpunt en bestemming in." });
    const key = process.env.GOOGLE_MAPS_API_KEY;
    if (!key) return res.status(503).json({ error: "Google Maps is nog niet ingesteld. Voeg de API-key toe als omgevingsvariabele GOOGLE_MAPS_API_KEY." });

    const params = new URLSearchParams({ origin, destination, mode: "driving", key, ...(departureTime ? { departure_time: "now" } : {}) });
    const directionsResponse = await fetch(`https://maps.googleapis.com/maps/api/directions/json?${params}`);
    const directions = await directionsResponse.json();
    if (!directionsResponse.ok || directions.status !== "OK" || !directions.routes?.length) {
      return res.status(502).json({ error: `Google Maps kon de route niet berekenen (${directions.status || "API-fout"}).` });
    }
    const route = directions.routes[0], leg = route.legs[0];
    const totalSeconds = leg.duration_in_traffic?.value || leg.duration?.value || 0;
    const checkpointSeconds = maxDrivingHours * 3600;
    let checkpoint = null;
    if (totalSeconds > checkpointSeconds) {
      let elapsed = 0;
      for (const step of leg.steps || []) {
        const duration = step.duration?.value || 0;
        if (elapsed + duration >= checkpointSeconds) { checkpoint = step.end_location; break; }
        elapsed += duration;
      }
    }
    let hotels = [];
    if (checkpoint) {
      const placesResponse = await fetch("https://places.googleapis.com/v1/places:searchNearby", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key, "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.rating,places.userRatingCount,places.googleMapsUri,places.websiteUri,places.location" },
        body: JSON.stringify({ includedTypes: ["hotel"], maxResultCount: 12, rankPreference: "DISTANCE",
          locationRestriction: { circle: { center: { latitude: checkpoint.lat, longitude: checkpoint.lng }, radius: 12000 } } })
      });
      const places = await placesResponse.json();
      if (placesResponse.ok) hotels = (places.places || []).map(p => ({
        id: p.id, name: p.displayName?.text || "Hotel", address: p.formattedAddress || "",
        rating: p.rating ?? null, reviewCount: p.userRatingCount ?? 0,
        mapsUrl: p.googleMapsUri || "", websiteUrl: p.websiteUri || ""
      }));
    }
    const mapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&travelmode=driving`;
    res.json({
      route: { distance: leg.distance?.text || "", duration: leg.duration?.text || "",
        durationInTraffic: leg.duration_in_traffic?.text || null, startAddress: leg.start_address,
        endAddress: leg.end_address, overviewPolyline: route.overview_polyline?.points || "", mapsUrl },
      stop: checkpoint ? { latitude: checkpoint.lat, longitude: checkpoint.lng, afterHours: maxDrivingHours } : null,
      hotels, hotelNote: "Hotelvermeldingen en beoordelingen komen van Google Places. Kamerprijzen, beschikbaarheid en boekingen vereisen een aparte hotelboekingsprovider."
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Er ging iets mis bij het plannen. Probeer het opnieuw." });
  }
});
app.get("*", (_req, res) => res.sendFile(path.join(publicDir, "index.html")));
app.listen(PORT, "0.0.0.0", () => console.log(`RoadTrip Planner draait op poort ${PORT}`));