# StayCompare

StayCompare compares simulated hotel offers from two supplier APIs. It is a local evaluation app, not live inventory or a whole-market price guarantee.

The mock catalog contains 25 supported destinations and 15 fictional hotels per destination (375 unique hotel records). Supplier A and Supplier B return overlapping but independently filtered inventories, with deterministic simulated INR nightly prices. Hotel names, prices, amenities, ratings, and imagery are illustrative and do not represent bookable inventory or real properties. The local hotel image collection contains 32 original AI-generated illustrative assets; it is not photography of the listed hotels.

## Run locally

Requirements: Node.js 22+ and npm.

```powershell
npm install
npm run dev:local
```

Open the Vite app at http://localhost:5174. The launcher starts an ephemeral local Temporal development server, the Express API on port 4000, a Temporal Worker, and Vite. Stop the processes with Ctrl+C. Temporal state is in memory and disappears when the launcher stops. For separate services connected to an existing Temporal server, configure `.env` from `.env.example`, then run `npm run dev`.

`ENABLE_DEMO_MODE` defaults to `false`. The local launcher enables it for its own process. Demo supplier fault modes and the durable-recovery demonstration are intended for local evaluation only.

## App sections

- **Explore Hotels:** live progressive supplier status and a provisional best offer; grouped hotel cards; stay totals; filters for name, price, stars, amenities, supplier, and sort order. Rates and hotel details are simulated.
- **Workflow Inspector:** workflow and run IDs, search status, supplier state, Temporal history event names/timestamps, and an optional link to the Temporal Web UI when `TEMPORAL_UI_URL` is configured.
- **Reliability Lab:** ten workflow scenarios, custom supplier modes and delays, run results, observed retry attempts when available from Temporal history, and links to inspect executions.
- **Supplier Analytics:** metrics calculated from recorded search observations. Cancellations are counted separately; latency uses observed supplier start-to-settlement timestamps. Retry recovery uses attempt counts read from Temporal history and stored with observed executions.
- **Search History:** completed and cancelled searches, city/status/source/date filters, rerun, Inspector links, and two-record contextual comparisons.

## API

- `POST /api/search-hotels` starts a search. Required fields: `city`, ISO `checkIn`, and `checkOut`; optional `supplierA`, `supplierB`, `supplierADelayMs`, `supplierBDelayMs`, and `source` (`explore` or `lab`).
- `GET /api/search-hotels/:id` returns query-backed progress or the final result.
- `DELETE /api/search-hotels/:id` requests workflow cancellation.
- `GET /api/workflows/:workflowId/inspection` returns workflow metadata and native Temporal history.
- `GET /api/history` and `GET /api/analytics?source=all` expose recorded data.
- `/supplierA/hotels` and `/supplierB/hotels` are simulated supplier APIs.

Supplier modes: `normal`, `slow`, `empty`, `error`, `flaky`, `equal`, and `a-cheaper`. The deadline is five seconds per supplier; `slow` waits eight seconds. `flaky` fails twice then recovers. Custom delay is capped at 15 seconds.

## Verify

```powershell
npm run typecheck
npm test
npm run test:integration
npm run build
```

Temporal workflow tests use an ephemeral local server and cover deadline handling, retries, cancellation, progressive results, and Worker restart recovery. The application integration test exercises Express, Temporal, the Worker, an HTTP supplier, and Inspector. A full browser automation/screenshot pass is not available in this environment.

## Persistence and limits

The execution history is stored in `data/executions.json` (override with `STAYCOMPARE_HISTORY_FILE`), capped at 500 observed terminal executions, and written atomically on a best-effort basis. A search enters history when the API observes its terminal result or cancellation. Temporal workflow history is separate and lives only as long as the configured Temporal server retains it. Local demo server history is ephemeral; the JSON execution log persists across API restarts on the same machine. The store does not use a database or cross-process locking.

See [the demo guide](docs/demo-guide.md) and [requirement traceability](docs/requirement-traceability.md).
