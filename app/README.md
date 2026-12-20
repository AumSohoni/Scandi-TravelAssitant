# Scandinavian Travel Assistant — Quote Studio (app)

A mini-Toursoft for Aum Sohoni's portfolio: create a trip, generate an AI
itinerary, edit the quote, **human-approve it**, then send a client-ready
quote by email. Zero dependencies, no build step — plain Node + vanilla JS.

![Screenshot placeholder](docs/screenshot.png)

## Architecture

```mermaid
flowchart LR
    UI[Browser SPA<br/>public/] -->|REST| API[Node server<br/>server.js]
    API -->|N8N_WEBHOOK_URL set| N8N[n8n RAG assistant<br/>Gemini + vector KB<br/>SerpApi Flights/Hotels<br/>Open-Meteo]
    API -->|no keys| DEMO[Demo generator<br/>realistic sample data]
    API --> STORE[(data/quotes.json)]
    API -->|approved only| MAIL[Gmail API / SMTP<br/>or demo preview file]
```

Quote lifecycle: `draft → approved → sent`. The approval gate is enforced
**server-side**: `POST /send` returns 403 until a human approves.

## Run

```bash
cd app
node server.js          # http://localhost:3000
npm test                # smoke tests
```

Works immediately in **demo mode** (labelled in the UI): realistic sample
itineraries for Copenhagen, Stockholm, Oslo, Bergen, Helsinki, Reykjavik,
Tromsø, Rovaniemi; email "sending" saves an HTML preview to
`data/sent-previews/` instead of sending.

## Go live

Copy `.env.example` to `.env` (never commit it):

| Variable | Purpose |
|---|---|
| `N8N_WEBHOOK_URL` | Live generation via the n8n RAG workflow in `../workflows/` (Gemini + knowledge base + SerpApi Google Flights/Hotels + weather). Publish the workflow / add a Webhook trigger and paste its URL. |
| `GEMINI_API_KEY` | Reserved for direct Gemini generation. |
| `SERPAPI_KEY` | Reserved for direct flights/hotels calls (currently used inside n8n). |
| `GMAIL_FROM` + `GMAIL_ACCESS_TOKEN` | Send quotes via Gmail API. |
| `SMTP_HOST/PORT/USER/PASS/FROM` | Or send via SMTP (`npm i nodemailer` first). |

## API

| Endpoint | What |
|---|---|
| `POST /api/itineraries` | Generate itinerary + draft quote |
| `GET /api/itineraries` | Saved quotes with status |
| `GET /api/itineraries/:id` | One quote |
| `PATCH /api/itineraries/:id` | Edit itinerary/trip, or `{status:"approved"}` |
| `POST /api/itineraries/:id/send` | Send quote email (approved only) |
| `GET /quote/:id` | Printable client quote page |
| `GET /api/health` | Mode check (demo vs n8n, email live vs preview) |

## Files

- `server.js` — API, generation (n8n/demo), email (Gmail/SMTP/preview), static hosting
- `public/` — SPA: new-trip form, quote view, editor, approve/send, saved list
- `data/quotes.json` — JSON store (created at runtime, gitignore it)
- `test/smoke.js` — end-to-end smoke test incl. approval gate

## Roadmap

- [ ] Structured JSON output from n8n (flights/hotels/budget as fields, not text)
- [ ] PDF quote export, agency branding/logo per user
- [ ] Client reply tracking (Gmail watch → status updates)
- [ ] Auth + multi-agent accounts, SQLite/Postgres store
- [ ] Deploy: frontend anywhere static, backend + n8n on a small VPS
