# Scandinavian Travel Itinerary AI Assistant (RAG)

A portfolio project by **Aum Sohoni**: a conversational AI travel planner for
Norway, Sweden, Denmark, Finland and Iceland, built in **n8n** with
**Google Gemini**, **retrieval-augmented generation (RAG)** over a curated
Scandinavia knowledge base, and **live tools** for flights, hotels and weather.

Ask it for a trip — destination, dates, interests, budget — and it returns a
structured Markdown itinerary: live flight options, 2–3 hotel picks per city,
a day-by-day plan, a budget table, and practical tips. Estimates from the
knowledge base are always labelled as estimates; live prices come from tools.
Replies are kept short and plain, like a human travel agent, not AI fluff.

## Quote Studio app (`app/`)

A mini-Toursoft front end on top of the assistant, zero dependencies
(plain Node + vanilla JS, no build step):

- **New Trip form** — client, origin, destination, dates, travellers,
  budget, interests → AI generates the itinerary and a draft quote
- **Human approval gate** — quotes move `draft → approved → sent`, and
  sending is blocked server-side (403) until a human approves
- **Client email** — approved quotes send as a professional quote email
  via Gmail (SMTP App Password or Gmail API); demo mode saves a preview
- **Saved quotes** with status, editable quote, printable quote page
- **Three generation modes**, in priority order: n8n webhook
  (`POST /webhook/travel-quote` on the published workflow) →
  direct Gemini + SerpApi live mode → realistic demo data

Runs anywhere: `cd app && node server.js` (http://localhost:3000), or open
the repo in **GitHub Codespaces** — the devcontainer forwards port 3000.
See [`app/README.md`](app/README.md) for env vars and the API.

**Live test (20 Dec 2026):** Riga → Copenhagen, 14–17 May 2027, 2 people,
€1,200 budget → airBaltic direct €201, hotels €265–€430, total quote
**€1,191**, generated in Codespaces live mode and saved as a draft.

## Architecture

```mermaid
flowchart LR
    subgraph Ingestion["01 · KB Ingestion (run once / after edits)"]
        M[Manual Trigger] --> C[Code node<br/>embedded guide text<br/>chunked ~1200 chars]
        C --> VS1[(Simple Vector Store<br/>memoryKey: scandinavia_kb<br/>mode: insert)]
        DL[Default Data Loader] --> VS1
        TS[Recursive Character<br/>Text Splitter 1200/150] --> DL
        E1[Gemini Embeddings<br/>gemini-embedding-001] --> VS1
    end

    subgraph Assistant["02 · Travel Assistant"]
        CT[Chat Trigger<br/>hosted chat] --> AG[AI Agent<br/>Gemini 3 Flash<br/>system prompt + intake]
        WH[Webhook<br/>POST /webhook/travel-quote] --> AG
        APP[Quote Studio app<br/>draft → approve → send] --> WH
        MEM[Simple Memory<br/>window 20] --> AG
        AG -->|tool| KB[scandinavia_knowledge_base<br/>Vector Store Tool]
        KB --> VS2[(Simple Vector Store<br/>scandinavia_kb<br/>retrieve-as-tool, topK 6)]
        E2[Gemini Embeddings] --> VS2
        AG -->|tool| FL[search_flights<br/>SerpApi Google Flights]
        AG -->|tool| HO[search_hotels<br/>SerpApi Google Hotels]
        AG -->|tool| WE[get_weather<br/>Open-Meteo, free]
        AG -->|tool| WI[Wikipedia]
    end

    VS1 -. same in-memory store .-> VS2
```

## How the RAG works here

1. **Corpus** — `knowledge-base/scandinavia-guide.md` (~23k characters): cities
   (Oslo, Bergen, Tromsø, Stockholm, Gothenburg, Copenhagen, Aarhus, Helsinki,
   Rovaniemi, Reykjavik), neighbourhoods, hotel price bands by tier, transport
   logic, sights with typical costs, seasons / northern lights / midnight sun,
   budget tiers, sample 3/5/7-day itineraries, and practical tips (currencies,
   cards, tipping, alcohol rules, sauna etiquette).
2. **Ingestion** — workflow `01` embeds the guide text directly in a Code node
   (standalone, no file hosting needed), chunks it on paragraph boundaries
   (~1,200 chars), passes chunks through a Default Data Loader + Recursive
   Character Text Splitter (1,200/150 overlap), embeds them with Gemini
   `gemini-embedding-001`, and inserts them into n8n's Simple (in-memory)
   Vector Store under the key `scandinavia_kb`.
3. **Retrieval** — in workflow `02`, the agent's first tool is a Vector Store
   Tool over the same `scandinavia_kb` store (retrieve-as-tool, topK 6). The
   system prompt forces knowledge-base-first planning, then live tools for
   date-specific prices.
4. **Live tools** — flights and hotels via SerpApi's Google Flights / Google
   Hotels engines (HTTP Request Tools with `$fromAI()` parameters the agent
   fills in), weather via the free Open-Meteo API (no key), Wikipedia for
   background facts.
5. **Guardrails in the prompt** — never invent exact live prices; label
   estimates vs live results; structured itinerary output; reply in the
   user's language; ask at most 3 intake questions at a time.

> ⚠️ The Simple Vector Store is **in-memory**: it lives inside the running
> n8n instance and is shared between workflows by `memoryKey`. Re-run the
> ingestion workflow after restarting n8n, and before demoing. For production,
> swap it for Qdrant/Pinecone/pgvector (same node family, persistent).

## Setup

### Prerequisites
- n8n (self-hosted or cloud), recent version with LangChain nodes.
- **Google Gemini API key** (free tier is fine) — [Google AI Studio](https://aistudio.google.com/).
- **SerpApi key** (free tier ~100 searches/month) — [serpapi.com](https://serpapi.com/).
  Each flight/hotel tool call uses one search credit.

### Import steps
1. In n8n: **Workflows → Import from file** → import
   `workflows/01-scandinavia-kb-ingestion.json`, then
   `workflows/02-scandinavian-travel-assistant.json`.
2. **Credentials:** the Gemini nodes reference a credential named
   `Google Gemini(PaLM) Api account` (matching the original workflow). If n8n
   shows them as unconnected, open each Gemini node (chat model + both
   embeddings nodes) and re-select your Gemini credential. Credential IDs in
   the JSON are placeholders.
3. **SerpApi key:** open the `search_flights` and `search_hotels` HTTP Request
   Tool nodes and replace the `api_key` query parameter value
   `YOUR_SERPAPI_KEY` with your real key. (Better for sharing: move it into a
   generic credential / environment variable and reference that instead —
   never commit a real key to git.)
4. **Run ingestion:** open workflow `01`, click **Execute Workflow**. It chunks
   and embeds the guide into `scandinavia_kb` (a few seconds, ~26 chunks).
5. **Chat:** open workflow `02`, click **Open Chat** (or publish/activate it
   for the hosted chat URL) and start planning.

### Things to verify in the n8n UI after import
Node parameter schemas evolve between n8n versions. If a node shows a warning,
check these first (they are the most version-sensitive):
- **Simple Vector Store**: `mode` (`insert` / `retrieve-as-tool`) and
  `memoryKey` = `scandinavia_kb` in both workflows; `topK` = 6 on retrieve.
- **Default Data Loader**: data type JSON, expression `={{ $json.text }}`,
  text splitting = custom (so the splitter sub-node is used).
- **Chat Trigger**: hosted chat mode, public, initial message.
- **HTTP Request Tools**: `$fromAI()` expressions in query parameters; if your
  version wants them defined via the tool's parameter schema UI, re-add them
  there with the same names (`departure_id`, `arrival_id`, `outbound_date`,
  `return_date`, `adults`, `q`, `check_in_date`, `check_out_date`,
  `latitude`, `longitude`).
- **Gemini model names**: `models/gemini-3-flash-preview` (chat) and
  `models/gemini-embedding-001` (embeddings) — swap to whatever your API key
  has access to. Ingestion and retrieval embeddings **must** use the same model.

## Test prompts

1. **Full itinerary with live prices**
   > "Plan a 4-day trip to Stockholm for 2 adults from Riga, 12–15 June 2027.
   > Mid-range budget, we love food, museums and the archipelago."
   *Expected:* agent calls the knowledge base (neighbourhoods, sights), then
   `search_flights` (RIX→ARN) and `search_hotels`, then returns the structured
   itinerary with a budget table separating live prices from estimates.

2. **Aurora trip, intake questions**
   > "I want to see the northern lights this winter, somewhere not too expensive."
   *Expected:* agent asks about dates/length/budget (max 3 questions), then
   recommends Tromsø vs Abisko vs Rovaniemi from the knowledge base with
   seasonal odds and tour price estimates, clearly labelled as estimates.

3. **Multilingual + weather**
   > "Hej! Vad ska jag göra i Köpenhamn i helgen? Jag gillar mat och cyklar."
   *Expected:* replies in Swedish, uses knowledge base for Copenhagen food/
   cycling picks, calls `get_weather` for the weekend forecast, suggests
   Tivoli/Nyhavn/Reffen with typical costs.

## Limitations

- In-memory vector store: re-ingest after n8n restarts; not shared across
  instances. Swap in Qdrant/Pinecone/Supabase for persistence.
- SerpApi free tier limits live searches; prices are snapshots, not bookings.
  The assistant does not book anything.
- Knowledge-base prices are curated estimates (2024–2026 levels) and drift;
  the prompt labels them as such, but always verify before paying.
- Single embedded corpus file; chunking is paragraph-based, not semantic.
- No user accounts, payments, or calendar integration (yet).

## Roadmap

- Persistent vector store (Qdrant) + scheduled KB refresh from source files.
- Evaluation set: labelled itinerary prompts scored for grounding (no invented
  prices), structure, and budget maths — see the companion AI agent evaluation
  dataset project.
- More tools: trains (Vy/SJ/DSB/VR), ferries, activities (GetYourGuide),
  currency conversion, Google Maps distances.
- Booking deep-links per hotel/flight result; export itinerary to PDF/Notion.
- Multi-agent split: researcher (RAG) → planner → budget checker.

## Files

```
scandinavian-travel-assistant/
├── README.md
├── .devcontainer/                    # Codespaces: port 3000 forwarded
├── app/                              # Quote Studio (see app/README.md)
│   ├── server.js                     # API, generation modes, email, approval gate
│   ├── public/                       # SPA: trip form, quote view, editor
│   └── test/smoke.js                 # end-to-end smoke tests
├── knowledge-base/
│   └── scandinavia-guide.md          # RAG corpus (source of truth)
└── workflows/
    ├── 01-scandinavia-kb-ingestion.json
    └── 02-scandinavian-travel-assistant.json
```

When you edit the guide, paste the new text into the Code node in workflow
`01` (between the backticks) and re-run ingestion.
