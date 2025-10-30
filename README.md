# AI HR Policy Extractor Agent

This Node.js project automatically extracts HR policy documents from official Indian government websites, summarizes them using Groq (AI), and stores structured data in MongoDB. It supports browsing and searching results via a simple built-in dashboard.

## Features
- Multi-site crawling: DoPT, Labour, PIB (easily add more)
- AI-powered summarization and deduplication with [Groq](https://console.groq.com/)
- MongoDB upsert: insert/update/skip based on content
- Built-in dashboard (http://localhost:3000)
- Robust error handling, logging, rate limiting

## Quick Setup
1. **Clone and install**:
   ```bash
   git clone https://github.com/Raaghav-1824/AI-Agent-HR-Policy-Extraction.git
   cd HR Policy Extractor Agent
   npm install
   ```
2. **Prepare environment**:
   - Copy `.env.example` to `.env` and set:
     - `MONGODB_URI` (MongoDB/Atlas connection string)
     - `GROQ_API_KEY` (get one free at https://console.groq.com/)
     - `LOG_LEVEL` (optional, e.g. `info`)

## Usage
To run the crawler and collect/update policies:
```bash
npm run crawl     # Fetches, summarizes, and inserts/updates in MongoDB
```
To launch the dashboard UI:
```bash
npm run ui        # Visit http://localhost:3000 to browse/search
```

## Adding a New Site
1. Create a file in `src/crawlers/`, e.g. `newgov.ts` with function `crawlNewGov()` (see existing examples).
2. Register it in `src/orchestrator.ts`:
   ```ts
   import { crawlNewGov } from './crawlers/newgov';
   // ...
   { site: 'newgov', fn: crawlNewGov },
   ```

## Data Model
Collection: `policies`
- `policyTitle`, `policyDescription`, `publicationDate`, `department`, `sourceUrl` (unique), `groqSummary`, `policyKeyHash`, `lastUpdated`, auto timestamps

## Troubleshooting
- "No data"/dashboard empty: Check `.env` is correct, Mongo is running, Groq API key valid
- Mongo Atlas: Allow your IP, use the correct DB name
- Selector/site changed: Adjust that crawler's selectors
- Groq issues: Renew/get API key from https://console.groq.com/

## License
MIT
