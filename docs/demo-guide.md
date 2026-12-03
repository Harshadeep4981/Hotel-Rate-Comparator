# StayCompare local demo guide

## Start

From PowerShell in the project root:

```powershell
npm install
npm run dev:local
```

The launcher starts an in-memory Temporal dev server, the API, a Worker, and Vite together. Open http://localhost:5173. Ctrl+C stops the stack. No separate Temporal CLI or Docker service is needed for this local evaluation path. The in-memory Temporal server discards its workflow database when stopped.

For a pre-existing Temporal server, set the connection variables in `.env.example` and use `npm run dev`, which starts API, Worker, and frontend separately.

## Walkthrough

1. Search a city using future check-in and check-out dates. Observe the independent supplier statuses and the provisional best price while a supplier is still running.
2. Compare matched hotel cards. Offers use canonical hotel IDs, show nightly prices and stay totals, and show price differences only within the same matched hotel.
3. Open **Workflow Inspector** to see workflow/run identity, query state, and native event names/timestamps. A Temporal Web UI link is shown only if `TEMPORAL_UI_URL` is configured.
4. In **Reliability Lab**, run the flaky scenario and inspect the execution to see retry events. Run the slow-supplier scenario to exercise the five-second activity deadline, and the cancellation scenario to request Temporal cancellation. Custom modes and supplier delays are available.
5. Review **Supplier Analytics** and **Search History** after terminal executions are observed by the API. History is persisted locally in a bounded JSON file; Temporal workflow state for the built-in local server is ephemeral.

## Demo modes

`normal`, `slow`, `empty`, `error`, `flaky`, `equal`, and `a-cheaper` are simulated supplier responses. `slow` takes eight seconds, `flaky` returns two temporary failures before succeeding, and delay fields accept 0–15,000 ms. `ENABLE_DEMO_MODE` defaults to false in normal server configuration; `npm run dev:local` enables it in its managed local process. Do not expose fault injection to a public deployment.

All hotels, rates, star ratings, and amenities are simulated. The demo is not connected to booking providers.

## Verification status

The automated checks are `npm run typecheck`, `npm test`, `npm run test:integration`, and `npm run build`. The integration test starts a real local Temporal server through the SDK testing environment and exercises HTTP supplier calls and Inspector output. Browser automation and screenshot review were unavailable in this environment.
