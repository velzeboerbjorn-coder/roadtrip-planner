import express from "express";
import cors from "cors";
import path from "node:path";
import { fileURLToPath } from "node:url";

const app = express();
const PORT = process.env.PORT || 3000;
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, "public");
const allowedOrigin = process.env.ALLOWED_ORIGIN || "http://localhost:3000";

app.use(cors({ origin: allowedOrigin === "*" ? true : allowedOrigin.split(",").map(x => x.trim()) }));
app.use(express.json({ limit: "100kb" }));
app.use(express.static(publicDir));
app.get("/api/health", (_req, res) => res.json({ ok: true, mapsApiKeyRequired: false, routing: "OpenStreetMap + OSRM" }));

function cleanString(value, max = 180) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
async function getJson(url, options = {}) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error(`Externe kaartendienst gaf fout ${response.status}.`);
  return response.json();
}
async function geocode(place) {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.search = new URLSearchParams({ q: place, format: "jsonv2", limit: "1" });
  const results = await getJson(url, { headers: { "User-Agent": "RoadTripPlannerPro/1.2 (open-source trip planner)" } });
  if (!results.length) throw new Error(`Locatie niet gevonden: ${place}. Probeer een plaatsnaam met land.`);
  return { lat: Number(results[0].lat), lon: Number(results[0].lon), label: results[0].display_name };
}
function formatDistance(meters) {
  return meters >= 1000 ? `${(meters / 1000).toFixed(0)} km` : `${Math.round(meters)} m`;
}
function formatDuration(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);
  return hours ? `${hours} uur ${minutes} min` : `${minutes} min`;
}
function pointAtDrivingTime(steps, targetSeconds) {
  let elapsed = 0;
  for (const step of steps) {
    const duration = Number(step.duration || 0);
    if (elapsed + duration >= targetSeconds) {
      const fraction = duration ? Math.min(1, Math.max(0, (targetSeconds - elapsed) / duration)) : 1;
      const coords = step.geometry?.coordinates || [];
      if (!coords.length) return null;
      const index = Math.min(coords.length - 1, Math.floor(fraction * (coords.length - 1)));
      return coords[index];
    }
    elapsed += duration;
  }
  const last = steps.at(-1)?.geometry?.coordinates?.at(-1);
  return last || null;
}
async function findHotels(lat, lon) {
  const query = `[out:json][timeout:25];(node["tourism"="hotel"](around:12000,${lat},${lon});way["tourism"="hotel"](around:12000,${lat},${lon});relation["tourism"="hotel"](around:12000,${lat},${lon});node["building"="hotel"](around:12000,${lat},${lon}););out center tags;`;
  const data = await getJson("https://overpass-api.de/api/interpreter", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8", "User-Agent": "RoadTripPlannerPro/1.2" },
    body: new URLSearchParams({ data: query })
  });
  return (data.elements || []).map(item => {
    const tags = item.tags || {};
    const latitude = item.lat ?? item.center?.lat;
    const longitude = item.lon ?? item.center?.lon;
    if (!tags.name || latitude == null || longitude == null) return null;
    const address = [tags["addr:street"], tags["addr:housenumber"], tags["addr:postcode"], tags["addr:city"]].filter(Boolean).join(" ");
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(tags.name + (address ? " " + address : ""))}`;
    return {
      id: `${item.type}-${item.id}`, name: tags.name, address: address || tags["addr:city"] || "Adres niet beschikbaar",
      rating: null, reviewCount: 0, mapsUrl,
      websiteUrl: tags.website || tags["contact:website"] || ""
    };
  }).filter(Boolean).slice(0, 15);
}

app.post("/api/plan", async (req, res) => {
  try {
    const origin = cleanString(req.body?.origin);
    const destination = cleanString(req.body?.destination);
    const maxDrivingHours = Math.min(12, Math.max(1, Number(req.body?.maxDrivingHours) || 6));
    if (!origin || !destination) return res.status(400).json({ error: "Vul een vertrekpunt en bestemming in." });

    const start = await geocode(origin);
    // Nominatim asks applications to keep requests to at most one per second.
    await new Promise(resolve => setTimeout(resolve, 1100));
    const end = await geocode(destination);
    const routeUrl = `https://router.project-osrm.org/route/v1/driving/${start.lon},${start.lat};${end.lon},${end.lat}?${new URLSearchParams({ overview: "full", geometries: "geojson", steps: "true" })}`;
    const routeData = await getJson(routeUrl);
    if (routeData.code !== "Ok" || !routeData.routes?.length) {
      return res.status(502).json({ error: "Er is geen autoroute gevonden tussen deze locaties." });
    }
    const route = routeData.routes[0];
    const leg = route.legs?.[0];
    const totalSeconds = Number(route.duration || leg?.duration || 0);
    const checkpointSeconds = maxDrivingHours * 3600;
    const checkpointCoords = totalSeconds > checkpointSeconds ? pointAtDrivingTime(leg?.steps || [], checkpointSeconds) : null;

    let hotels = [];
    let stop = null;
    if (checkpointCoords) {
      const [longitude, latitude] = checkpointCoords;
      stop = { latitude, longitude, afterHours: maxDrivingHours };
      try { hotels = await findHotels(latitude, longitude); }
      catch (error) { console.error("Hotel search failed:", error.message); }
    }

    const mapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}&travelmode=driving`;
    res.json({
      route: { distance: formatDistance(route.distance || 0), duration: formatDuration(totalSeconds),
        durationInTraffic: null, startAddress: start.label, endAddress: end.label, mapsUrl },
      stop, hotels,
      hotelNote: "Route en hotels gebruiken OpenStreetMap, OSRM en Overpass. Dit is gratis kaartdata, geen live verkeersinformatie. Hotelprijzen, beschikbaarheid en boeken zijn niet inbegrepen. Niet alle hotels staan in OpenStreetMap."
    });
  } catch (error) {
    console.error(error);
    res.status(502).json({ error: error.message || "Er ging iets mis bij het plannen. Probeer het opnieuw." });
  }
});
app.get("*", (_req, res) => res.sendFile(path.join(publicDir, "index.html")));
app.listen(PORT, "0.0.0.0", () => console.log(`RoadTrip Planner draait op poort ${PORT}`));
