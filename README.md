# Scandi — Scandinavian Travel Assistant

AI travel planner for Scandinavia. Describe a trip, get a client-ready quote with live flight and hotel prices, approve it, send it.

## How it works

1. Enter client, route, dates, travellers, budget and interests.
2. Live prices are checked (Google Flights + Google Hotels via SerpApi).
3. Gemini writes the itinerary using those prices and a curated Scandinavia knowledge base — concise, human travel-agent tone.
4. Quote saves as a draft. Sending is blocked until a human approves it.

## Architecture

```mermaid
flowchart LR
    U[Web app] --> API[Node API]
    API --> FL[SerpApi Google Flights]
    API --> HO[SerpApi Google Hotels]
    API --> KB[Scandinavia knowledge base]
    FL --> AI[Gemini]
    HO --> AI
    KB --> AI
    AI --> Q[Quote draft]
    Q -->|human approval| MAIL[Gmail]
    N8N[n8n RAG workflow] -.webhook.-> API
```

The same assistant also runs as an n8n RAG workflow (chat + webhook): vector-store knowledge base, live flight/hotel/weather tools, Wikipedia.

## Features

- Live flight + hotel pricing, budget table with total vs client budget
- Day-by-day itinerary, destination flags and scenic quote hero
- Human approval gate enforced server-side before any email sends
- Saved quotes with draft / approved / sent status, printable quote page
- Demo mode with sample data when no API keys are configured

## Tech

Node.js (zero dependencies) · Gemini · SerpApi · n8n · Open-Meteo · Vercel · GitHub Codespaces

## Try these prompts

- "Plan 3 days in Copenhagen in May for 2 people, budget €1,200, food and design, from Riga."
- "Weekend in Stockholm for 2, €500, museums and old town."
- "Northern lights trip to Tromsø in January, 3 nights."

## Limitations

- Hotel totals can mix pre/post-tax figures from Google Hotels.
- Live mode needs Gemini + SerpApi keys; without them it runs on demo data.
- Quote storage is a JSON file (ephemeral on serverless) — a database is next.

## Roadmap

- Structured JSON output from the n8n workflow
- Database-backed quotes and client history
- PDF quotes, multi-currency, more destinations
