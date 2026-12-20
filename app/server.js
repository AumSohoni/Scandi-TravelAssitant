// Scandinavian Travel Assistant — zero-dependency Node server (Node 18+)
// Run: node server.js   (http://localhost:3000)
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// --- tiny .env loader (no dotenv dependency) ---
const envPath = path.join(__dirname, '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/i);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'data', 'quotes.json');
const PUBLIC = path.join(__dirname, 'public');

function loadQuotes() {
  try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); } catch { return []; }
}
function saveQuotes(q) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(q, null, 2));
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const eur = n => '€' + Number(n || 0).toLocaleString('en-IE', { maximumFractionDigits: 0 });

// ---------------- Generation ----------------
const CITY = {
  copenhagen: { country:'Denmark', airport:'CPH', hotel:['citizenM Radhuspladsen','Steel House Copenhagen'], sights:['Nyhavn & harbour walk','Designmuseum Danmark','Torvehallerne food hall','Nørrebro & Jægersborggade','Reffen street food','Louisiana Museum of Modern Art'], food:55, hotelNight:150 },
  stockholm: { country:'Sweden', airport:'ARN', hotel:['Hotel Frantz','Generator Stockholm'], sights:['Gamla Stan old town','Vasa Museum','Djurgården island','Fotografiska','Södermalm cafes','Archipelago boat trip'], food:60, hotelNight:160 },
  oslo: { country:'Norway', airport:'OSL', hotel:['Citybox Oslo','The Thief'], sights:['Opera House roof','MUNCH museum','Vigeland Park','Akershus Fortress','Mathallen food hall','Fjord cruise'], food:70, hotelNight:170 },
  bergen: { country:'Norway', airport:'BGO', hotel:['Citybox Bergen','Hotel Norge by Scandic'], sights:['Bryggen wharf','Fløibanen funicular','Fish Market','Mount Ulriken cable car','Fjord day trip to Flåm','KODE art museums'], food:65, hotelNight:150 },
  helsinki: { country:'Finland', airport:'HEL', hotel:['Hotel Helka','Forenom Hostel Kamppi'], sights:['Helsinki Cathedral','Suomenlinna fortress island','Design District','Löyly sauna','Market Square','Oodi library'], food:55, hotelNight:140 },
  reykjavik: { country:'Iceland', airport:'KEF', hotel:['Center Hotels Plaza','Kex Hostel'], sights:['Hallgrímskirkja','Golden Circle tour','Sky Lagoon','Old Harbour','Harpa concert hall','South Coast waterfalls'], food:75, hotelNight:180 },
  tromso: { country:'Norway', airport:'TOS', hotel:['Clarion Hotel The Edge','Enter Backpack Hotel'], sights:['Northern lights chase','Arctic Cathedral','Fjellheisen cable car','Polar Museum','Dog sledding','Whale watching (seasonal)'], food:70, hotelNight:190 },
  rovaniemi: { country:'Finland', airport:'RVN', hotel:['Arctic City Hotel','Hostel Cafe Koti'], sights:['Santa Claus Village','Arktikum museum','Northern lights tour','Reindeer farm','Husky safari','Snowmobile trip'], food:55, hotelNight:160 },
};
function cityInfo(dest) {
  const key = Object.keys(CITY).find(k => (dest || '').toLowerCase().includes(k));
  return key ? { name: key[0].toUpperCase() + key.slice(1), ...CITY[key] }
             : { name: dest || 'Copenhagen', country:'Scandinavia', airport:'CPH', hotel:['Central boutique hotel','Design hostel'], sights:['Old town walk','Main museum','Food market','Harbour area','Design district','Day trip nearby'], food:60, hotelNight:150 };
}
function nightsBetween(a, b) {
  const d = (new Date(b) - new Date(a)) / 864e5;
  return Number.isFinite(d) && d > 0 ? Math.round(d) : 3;
}
function demoItinerary(trip) {
  const c = cityInfo(trip.destination);
  const nights = nightsBetween(trip.startDate, trip.endDate);
  const travellers = Math.max(1, +trip.travellers || 2);
  const flightTotal = 115 * travellers;
  const hotelTotal = c.hotelNight * nights;
  const foodTotal = c.food * travellers * (nights + 1);
  const activities = 45 * travellers * Math.max(1, nights - 1);
  const days = Array.from({ length: nights + 1 }, (_, i) => ({
    title: i === 0 ? `Arrive in ${c.name}` : i === nights ? 'Last morning & fly home' : c.sights[(i - 1) % c.sights.length],
    plan: i === 0 ? `Fly in, check in, easy evening around ${c.sights[0]}. Early night.`
      : i === nights ? 'Slow breakfast, one last walk, head to the airport.'
      : `${c.sights[(i - 1) % c.sights.length]}, then ${c.sights[i % c.sights.length].toLowerCase()}. Dinner near the hotel.`,
  }));
  return {
    mode: 'demo',
    summary: `${nights + 1} days in ${c.name}, ${c.country} for ${travellers} — built around ${trip.interests || 'food and design'}. Demo data: connect n8n/Gemini/SerpApi for live prices.`,
    flights: [{ route: `${trip.origin || 'Riga'} → ${c.name} (${c.airport}) return`, detail: 'Direct where available, economy, cabin bag included (demo)', price: flightTotal }],
    hotels: [
      { name: c.hotel[0], detail: `Central, ${nights} nights, breakfast included (demo)`, price: hotelTotal },
      { name: c.hotel[1], detail: `Budget pick, ${nights} nights (demo)`, price: Math.round(hotelTotal * 0.45) },
    ],
    days,
    budget: [
      { label: 'Flights', amount: flightTotal },
      { label: `Hotel (${nights} nights, option 1)`, amount: hotelTotal },
      { label: 'Food & drink', amount: foodTotal },
      { label: 'Activities & local transport', amount: activities },
    ],
    tips: ['Card payments everywhere; cash rarely needed.', 'Book popular restaurants ahead.', 'Prices are estimates until live search is connected.'],
  };
}
// ---- Live generation: SerpApi (flights/hotels) + Gemini, no n8n needed ----
const AIRPORTS = { riga:'RIX', copenhagen:'CPH', stockholm:'ARN', oslo:'OSL', bergen:'BGO', helsinki:'HEL', reykjavik:'KEF', tromso:'TOS', rovaniemi:'RVN', tallinn:'TLL', vilnius:'VNO', kaunas:'KUN', london:'LON', berlin:'BER', warsaw:'WAW' };
const iata = s => { const v = String(s || '').trim(); if (/^[A-Z]{3}$/.test(v)) return v; const k = Object.keys(AIRPORTS).find(x => v.toLowerCase().includes(x)); return k ? AIRPORTS[k] : null; };
function kbExcerpt(dest) {
  try {
    const kb = fs.readFileSync(path.join(__dirname, '..', 'knowledge-base', 'scandinavia-guide.md'), 'utf8');
    const name = (dest || '').split(/[,\s]/)[0];
    const idx = name ? kb.toLowerCase().indexOf('### ' + name.toLowerCase()) : -1;
    return idx >= 0 ? kb.slice(idx, idx + 6000) : kb.slice(0, 6000);
  } catch { return ''; }
}
async function serp(params) {
  const u = new URL('https://serpapi.com/search.json');
  Object.entries({ ...params, api_key: process.env.SERPAPI_KEY }).forEach(([k, v]) => v != null && v !== '' && u.searchParams.set(k, v));
  const res = await fetch(u);
  if (!res.ok) throw new Error('SerpApi ' + res.status);
  return res.json();
}
const compactFlights = d => [...(d.best_flights || []), ...(d.other_flights || [])].slice(0, 5).map(f => ({
  price: f.price, type: f.type, total_duration_min: f.total_duration,
  legs: (f.flights || []).map(l => ({ airline: l.airline, flight: l.flight_number, from: l.departure_airport?.id, depart: l.departure_airport?.time, to: l.arrival_airport?.id, arrive: l.arrival_airport?.time })),
}));
const compactHotels = d => (d.properties || []).slice(0, 6).map(h => ({
  name: h.name, price_per_night: h.rate_per_night?.extracted_lowest, total: h.total_rate?.extracted_lowest,
  rating: h.overall_rating, reviews: h.reviews, type: h.type, amenities: (h.amenities || []).slice(0, 5),
}));
function parseJsonLoose(text) {
  const clean = String(text).replace(/```json|```/g, '').trim();
  try { return JSON.parse(clean); } catch {}
  const a = clean.indexOf('{'), b = clean.lastIndexOf('}');
  if (a >= 0 && b > a) return JSON.parse(clean.slice(a, b + 1));
  throw new Error('Gemini did not return JSON');
}
function normaliseItinerary(raw, trip) {
  const base = demoItinerary(trip);
  const num = v => Math.max(0, Math.round(+v || 0));
  const budget = (Array.isArray(raw.budget) && raw.budget.length ? raw.budget : base.budget)
    .map(b => ({ label: String(b.label || 'Item'), amount: num(b.amount) })).filter(b => b.amount > 0);
  return {
    mode: 'live',
    summary: String(raw.summary || base.summary).slice(0, 1500),
    flights: (raw.flights?.length ? raw.flights : base.flights).slice(0, 3).map(f => ({ route: String(f.route || ''), detail: String(f.detail || ''), price: num(f.price) })),
    hotels: (raw.hotels?.length ? raw.hotels : base.hotels).slice(0, 3).map(h => ({ name: String(h.name || ''), detail: String(h.detail || ''), price: num(h.price) })),
    days: (raw.days?.length ? raw.days : base.days).slice(0, 14).map(d => ({ title: String(d.title || ''), plan: String(d.plan || '') })),
    budget: budget.length ? budget : base.budget,
    tips: (raw.tips?.length ? raw.tips : base.tips).slice(0, 5).map(String),
  };
}
async function generateLive(trip) {
  const travellers = Math.max(1, +trip.travellers || 2);
  const [flights, hotels] = await Promise.all([
    iata(trip.origin) && iata(trip.destination)
      ? serp({ engine: 'google_flights', departure_id: iata(trip.origin), arrival_id: iata(trip.destination), outbound_date: trip.startDate, return_date: trip.endDate, adults: travellers, currency: 'EUR' }).then(compactFlights).catch(e => { console.warn('flights:', e.message); return []; })
      : Promise.resolve([]),
    serp({ engine: 'google_hotels', q: trip.destination, check_in_date: trip.startDate, check_out_date: trip.endDate, adults: travellers, currency: 'EUR' }).then(compactHotels).catch(e => { console.warn('hotels:', e.message); return []; }),
  ]);
  const model = process.env.GEMINI_MODEL || 'gemini-3-flash-preview';
  const prompt = `You are a human travel agent writing a client quote. Concise, simple, warm. No AI-sounding filler, no emojis.
Trip: ${JSON.stringify(trip)}
Live flight options (EUR, total for all travellers unless stated): ${JSON.stringify(flights)}
Live hotel options (EUR): ${JSON.stringify(hotels)}
Destination knowledge (estimates only): ${kbExcerpt(trip.destination)}
Rules: use ONLY the live prices above for flights/hotels, never invent live prices; if a list is empty, say price to confirm and estimate clearly in budget. Pick best-value flight and 2 hotels (one comfortable, one budget). Budget lines must sum sensibly vs client budget €${trip.budget || '?'}. Day plan short, one line each.
Reply with ONLY valid JSON, this exact shape:
{"summary":"2-3 short sentences","flights":[{"route":"","detail":"","price":0}],"hotels":[{"name":"","detail":"","price":0}],"days":[{"title":"","plan":""}],"budget":[{"label":"Flights","amount":0},{"label":"Hotel","amount":0},{"label":"Food & drink","amount":0},{"label":"Activities & local transport","amount":0}],"tips":["","",""]}`;
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.4, responseMimeType: 'application/json' } }),
  });
  if (!res.ok) throw new Error('Gemini ' + res.status + ' ' + (await res.text()).slice(0, 200));
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.map(p => p.text).join('') || '';
  return normaliseItinerary(parseJsonLoose(text), trip);
}
async function generateViaN8n(trip) {
  const res = await fetch(process.env.N8N_WEBHOOK_URL, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chatInput: `Plan a trip: from ${trip.origin} to ${trip.destination}, ${trip.startDate} to ${trip.endDate}, ${trip.travellers} travellers, budget €${trip.budget}, interests: ${trip.interests}. Notes: ${trip.notes || ''}. Reply concise like a travel agent with flights, hotels, day plan and total.`, trip }),
  });
  if (!res.ok) throw new Error('n8n webhook ' + res.status);
  const data = await res.json().catch(async () => ({ output: await res.text() }));
  const text = data.output || data.text || data.reply || JSON.stringify(data);
  const base = demoItinerary(trip);
  return { ...base, mode: 'n8n', summary: String(text).slice(0, 4000) };
}
async function generateItinerary(trip) {
  if (process.env.N8N_WEBHOOK_URL) {
    try { return await generateViaN8n(trip); }
    catch (e) { console.warn('n8n generation failed, trying next:', e.message); }
  }
  if (process.env.GEMINI_API_KEY && process.env.SERPAPI_KEY) {
    try { return await generateLive(trip); }
    catch (e) {
      console.warn('live generation failed, demo fallback:', e.message);
      const d = demoItinerary(trip);
      d.summary += ` (Live search failed: ${e.message} — demo fallback shown.)`;
      return d;
    }
  }
  return demoItinerary(trip);
}
const genMode = () => process.env.N8N_WEBHOOK_URL ? 'n8n' : (process.env.GEMINI_API_KEY && process.env.SERPAPI_KEY) ? 'live' : 'demo';

// ---------------- Email ----------------
function quoteEmailHtml(q) {
  const it = q.itinerary;
  const total = it.budget.reduce((s, b) => s + (+b.amount || 0), 0);
  const rows = it.budget.map(b => `<tr><td style="padding:6px 0">${esc(b.label)}</td><td style="text-align:right">${eur(b.amount)}</td></tr>`).join('');
  const days = it.days.map((d, i) => `<p><b>Day ${i + 1} — ${esc(d.title)}</b><br>${esc(d.plan)}</p>`).join('');
  const flights = it.flights.map(f => `<li>${esc(f.route)} — ${esc(f.detail)} — <b>${eur(f.price)}</b></li>`).join('');
  const hotels = it.hotels.map(h => `<li>${esc(h.name)} — ${esc(h.detail)} — <b>${eur(h.price)}</b></li>`).join('');
  return `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#17202a;max-width:640px;margin:auto;padding:24px">
  <h1 style="color:#0b5563">Your trip to ${esc(q.trip.destination)}</h1>
  <p>Hi ${esc(q.trip.clientName)},</p><p>${esc(it.summary)}</p>
  <p><b>Dates:</b> ${esc(q.trip.startDate)} → ${esc(q.trip.endDate)} · <b>Travellers:</b> ${esc(q.trip.travellers)}</p>
  <h3>Flights</h3><ul>${flights}</ul><h3>Hotel options</h3><ul>${hotels}</ul>
  <h3>Day by day</h3>${days}
  <h3>Quote</h3><table style="width:100%;border-collapse:collapse">${rows}
  <tr style="border-top:2px solid #0b5563;font-weight:bold"><td style="padding:8px 0">Total</td><td style="text-align:right">${eur(total)}</td></tr></table>
  <p style="color:#666;font-size:13px">Prices subject to availability at booking. Reply to this email and we'll lock it in.</p>
  <p>— Scandinavian Travel Assistant</p></body></html>`;
}
async function sendEmail(q) {
  const html = quoteEmailHtml(q);
  const subject = `Your ${q.trip.destination} trip quote — ${q.trip.startDate} to ${q.trip.endDate}`;
  // Gmail API with a user OAuth access token (placeholder integration)
  if (process.env.GMAIL_ACCESS_TOKEN && process.env.GMAIL_FROM) {
    const raw = Buffer.from(`From: ${process.env.GMAIL_FROM}\r\nTo: ${q.trip.clientEmail}\r\nSubject: ${subject}\r\nMIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\n\r\n${html}`).toString('base64url');
    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST', headers: { Authorization: `Bearer ${process.env.GMAIL_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ raw }),
    });
    if (!res.ok) throw new Error('Gmail API ' + res.status);
    return { mode: 'gmail', to: q.trip.clientEmail, subject };
  }
  // SMTP via nodemailer if installed and configured
  if (process.env.SMTP_HOST || (process.env.SMTP_USER && process.env.SMTP_PASS)) {
    let nodemailer; try { nodemailer = require('nodemailer'); } catch { throw new Error('SMTP configured but nodemailer not installed: npm i nodemailer'); }
    // SMTP_USER + SMTP_PASS alone = Gmail with an App Password (smtp.gmail.com)
    const t = nodemailer.createTransport({ host: process.env.SMTP_HOST || 'smtp.gmail.com', port: +process.env.SMTP_PORT || 587, secure: process.env.SMTP_SECURE === 'true', auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined });
    await t.sendMail({ from: process.env.SMTP_FROM || process.env.SMTP_USER, to: q.trip.clientEmail, subject, html });
    return { mode: 'smtp', to: q.trip.clientEmail, subject };
  }
  // Demo: preview only, nothing leaves the machine
  const dir = path.join(__dirname, 'data', 'sent-previews');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, q.id + '.html');
  fs.writeFileSync(file, html);
  return { mode: 'demo-preview', to: q.trip.clientEmail, subject, previewFile: 'data/sent-previews/' + q.id + '.html' };
}

// ---------------- HTTP ----------------
function json(res, code, obj) { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); }
function body(req) { return new Promise(r => { let d = ''; req.on('data', c => d += c); req.on('end', () => { try { r(JSON.parse(d || '{}')); } catch { r({}); } }); }); }
const MIME = { '.html':'text/html', '.css':'text/css', '.js':'text/javascript', '.svg':'image/svg+xml' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;
  try {
    if (p === '/api/health') return json(res, 200, { ok: true, mode: genMode(), email: (process.env.GMAIL_ACCESS_TOKEN || process.env.SMTP_HOST || process.env.SMTP_USER) ? 'live' : 'demo-preview' });
    if (p === '/api/itineraries' && req.method === 'POST') {
      const trip = await body(req);
      if (!trip.destination || !trip.clientEmail) return json(res, 400, { error: 'destination and clientEmail required' });
      const itinerary = await generateItinerary(trip);
      const quote = { id: crypto.randomUUID().slice(0, 8), createdAt: new Date().toISOString(), status: 'draft', trip, itinerary, total: itinerary.budget.reduce((s, b) => s + (+b.amount || 0), 0) };
      const quotes = loadQuotes(); quotes.unshift(quote); saveQuotes(quotes);
      return json(res, 201, quote);
    }
    if (p === '/api/itineraries' && req.method === 'GET') return json(res, 200, loadQuotes());
    const m = p.match(/^\/api\/itineraries\/([\w-]+)(\/send)?$/);
    if (m) {
      const quotes = loadQuotes(); const q = quotes.find(x => x.id === m[1]);
      if (!q) return json(res, 404, { error: 'not found' });
      if (req.method === 'GET' && !m[2]) return json(res, 200, q);
      if (req.method === 'PATCH' && !m[2]) {
        const patch = await body(req);
        if (patch.itinerary) { q.itinerary = patch.itinerary; q.total = q.itinerary.budget.reduce((s, b) => s + (+b.amount || 0), 0); }
        if (patch.trip) q.trip = { ...q.trip, ...patch.trip };
        if (patch.status === 'approved') { if (q.status === 'sent') return json(res, 409, { error: 'already sent' }); q.status = 'approved'; q.approvedAt = new Date().toISOString(); }
        if (patch.status === 'draft' && q.status !== 'sent') q.status = 'draft';
        saveQuotes(quotes); return json(res, 200, q);
      }
      if (req.method === 'POST' && m[2] === '/send') {
        // Human approval gate, enforced server-side
        if (q.status !== 'approved') return json(res, 403, { error: 'Quote must be approved by a human before sending.' });
        const result = await sendEmail(q);
        q.status = 'sent'; q.sentAt = new Date().toISOString(); q.sendResult = result;
        saveQuotes(quotes); return json(res, 200, q);
      }
    }
    if (p.startsWith('/quote/')) {
      const q = loadQuotes().find(x => x.id === p.split('/')[2]);
      if (!q) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': 'text/html' });
      return res.end(quoteEmailHtml(q).replace('</body>', '<script>/* printable */</script></body>'));
    }
    // static
    const file = path.join(PUBLIC, p === '/' ? 'index.html' : p);
    if (file.startsWith(PUBLIC) && fs.existsSync(file) && fs.statSync(file).isFile()) {
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'text/plain' });
      return res.end(fs.readFileSync(file));
    }
    res.writeHead(404); res.end('Not found');
  } catch (e) { console.error(e); json(res, 500, { error: e.message }); }
});
if (require.main === module) server.listen(PORT, () => console.log(`Scandinavian Travel Assistant → http://localhost:${PORT} (${genMode()} mode)`));
module.exports = server;
