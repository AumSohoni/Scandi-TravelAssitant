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

Generation priority: **n8n webhook → Gemini + SerpApi live → demo**.
Copy `.env.example` to `.env` locally (never commit it), or in Codespaces set
secrets under **repo Settings → Secrets and variables → Codespaces**, then
restart the codespace — they arrive as env vars automatically.

### Recommended in Codespaces: Gemini + SerpApi

Set two secrets, restart, done — live Google Flights + Google Hotels prices
feed Gemini with the knowledge-base excerpt, returning structured quote JSON:

| Secret | Where to get it |
|---|---|
| `GEMINI_API_KEY` | Google AI Studio → API keys |
| `SERPAPI_KEY` | serpapi.com → dashboard |
| `GEMINI_MODEL` | Optional, default `gemini-3-flash-preview` |

### Alternative: n8n webhook

| Variable | Purpose |
|---|---|
| `N8N_WEBHOOK_URL` | Live generation via the n8n RAG workflow in `../workflows/`. Publish the workflow / add a Webhook trigger and paste its URL. Takes priority when set. |

> **Tunnel note:** a Codespace cannot reach n8n on your laptop's
> `localhost:5678`. Either run this app locally next to n8n, expose n8n with a
> tunnel (Cloudflare Tunnel / ngrok) and use that public webhook URL, or use
> the Gemini + SerpApi mode above, which needs no n8n at runtime.

### Sending quotes by Gmail

| Variable | Purpose |
|---|---|
| `GMAIL_FROM` + `GMAIL_ACCESS_TOKEN` | Send via Gmail API with an OAuth access token for the sending account (tokens expire ~1h; fine for demos). |
| `SMTP_USER` + `SMTP_PASS` | Easier: Gmail **App Password** (Google Account → Security → 2-Step Verification → App passwords). Defaults to `smtp.gmail.com:587`. Run `npm i nodemailer` first. Set as Codespace secrets too. |

Sending stays blocked until a human approves the quote, in every mode.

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
