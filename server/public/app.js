const $ = (id) => document.getElementById(id);
const form = $("tripForm"), button = $("planBtn"), results = $("results");
const API = (window.ROADTRIP_CONFIG?.API_BASE_URL || "").replace(/\/$/, "");
let installPrompt = null;
function toast(message) { const el = $("toast"); el.textContent = message; el.classList.add("show"); setTimeout(() => el.classList.remove("show"), 3200); }
function escapeHtml(value="") { return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function render(data) {
  results.hidden = false;
  $("updated").textContent = "Bijgewerkt: " + new Date().toLocaleTimeString("nl-NL",{hour:"2-digit",minute:"2-digit"});
  const route = data.route || {}, duration = route.durationInTraffic || route.duration || "Onbekend";
  const stop = data.stop ? `Na ongeveer ${data.stop.afterHours} uur` : "Geen tussenstop nodig";
  $("routeSummary").innerHTML = `<div class="metric"><small>Totale afstand</small><strong>${escapeHtml(route.distance || "—")}</strong></div><div class="metric"><small>Rijtijd ${route.durationInTraffic ? "(met verkeer)" : ""}</small><strong>${escapeHtml(duration)}</strong></div><div class="metric"><small>Voorgesteld stoppunt</small><strong>${escapeHtml(stop)}</strong></div><div class="route-actions"><a class="secondary-btn" href="${escapeHtml(route.mapsUrl || "#")}" target="_blank" rel="noopener">Open route in Google Maps ↗</a></div>`;
  const hotels = data.hotels || [];
  $("hotelList").innerHTML = hotels.length ? hotels.map(h => `<article class="hotel-card"><h3>${escapeHtml(h.name)}</h3><div class="hotel-address">${escapeHtml(h.address)}</div><div class="rating">${h.rating ? `★ ${Number(h.rating).toFixed(1)} <span style="color:#8290a0;font-weight:500">(${Number(h.reviewCount||0).toLocaleString("nl-NL")} beoordelingen)</span>` : "Nog geen beoordeling beschikbaar"}</div><div class="hotel-links">${h.mapsUrl ? `<a href="${escapeHtml(h.mapsUrl)}" target="_blank" rel="noopener">Bekijk in Maps ↗</a>` : ""}${h.websiteUrl ? `<a href="${escapeHtml(h.websiteUrl)}" target="_blank" rel="noopener">Hotelwebsite ↗</a>` : ""}</div></article>`).join("") : `<div class="empty">${data.stop ? "Geen hotels gevonden bij dit stoppunt. Probeer een andere rijtijd of zoekradius." : "Je totale rit is korter dan je ingestelde maximale rijtijd. Je hebt mogelijk geen overnachtingsstop nodig."}</div>`;
  $("hotelNote").textContent = data.hotelNote || "";
}
form.addEventListener("submit", async event => {
  event.preventDefault();
  const trip = { origin: $("origin").value.trim(), destination: $("destination").value.trim(), maxDrivingHours: Number($("hours").value), departureTime: $("traffic").checked ? "now" : null };
  if (!trip.origin || !trip.destination) return toast("Vul je vertrekpunt en bestemming in.");
  button.disabled = true; button.textContent = "Route ophalen…";
  try {
    const response = await fetch(`${API}/api/plan`, {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(trip)});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Route ophalen is niet gelukt.");
    localStorage.setItem("roadtrip-last", JSON.stringify({...trip,date:$("date").value}));
    render(data); results.scrollIntoView({behavior:"smooth",block:"start"});
  } catch (error) { toast(error.message || "Kan de server niet bereiken. Controleer of de backend draait."); }
  finally { button.disabled = false; button.innerHTML = 'Plan mijn reis <span>→</span>'; }
});
try { const saved = JSON.parse(localStorage.getItem("roadtrip-last") || "null"); if (saved) { $("origin").value=saved.origin||""; $("destination").value=saved.destination||""; $("hours").value=String(saved.maxDrivingHours||6); $("date").value=saved.date||""; } } catch {}
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); installPrompt=e; $("installBtn").hidden=false; });
$("installBtn").addEventListener("click", async () => { if (!installPrompt) return; installPrompt.prompt(); await installPrompt.userChoice; installPrompt=null; $("installBtn").hidden=true; });
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(()=>{}));