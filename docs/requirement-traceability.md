# Requirement traceability and verification

| Capability | Implementation | Verification |
|---|---|---|
| Search form and progressive results | `frontend/src/main.tsx`, `backend/src/server.ts`, `backend/src/temporal/workflows.ts` | Typecheck/build; progressive workflow test |
| Parallel supplier HTTP Activities | `backend/src/temporal/activities.ts`, mock supplier routes | API and full application integration tests |
| Supplier deadline, retries, cancellation | Temporal workflow/activity policies and DELETE route | Workflow tests: timeout, retry recovery, cancellation |
| Lowest-rate selection and deterministic tie | `backend/src/domain/comparison.ts` | Unit tests; O(n) minimum scan |
| Canonical hotel matching and comparable offers | `backend/src/suppliers/data.ts`, grouping/comparison domain functions | Unit tests for matching, savings, and incompatible conditions |
| Explore filters and hotel cards | `frontend/src/main.tsx` | Typecheck/build; browser layout not visually reviewed |
| Temporal Inspector | `backend/src/routes/advanced.ts`, frontend Inspector section | Full application integration verifies native history endpoint; browser interaction not automated |
| Reliability Lab scenarios and custom faults | frontend lab and per-search supplier modes | Workflow and integration suites cover individual core scenarios; all ten UI scenarios not executed as a browser suite |
| Search history and analytics calculations | `backend/src/domain/executionStore.ts`, `backend/src/domain/analytics.ts` | Unit tests cover analytics math; no separate on-disk persistence/restart test |
| Durable workflow replay after Worker restart | `durableRecoveryDemo` workflow | Temporal workflow test confirms a completed activity is not repeated after Worker restart |
| Live local app and screenshot acceptance | CUA/browser automation | Not verified: browser access host unavailable |

The built-in `npm run dev:local` starts a local in-memory Temporal development server via the SDK testing package, plus the API, Worker, and Vite. This confirms a genuine local Temporal workflow path without requiring an installed standalone CLI or Docker daemon. The in-memory workflow database is not durable across launcher restarts. Durable recovery is exercised separately against a live local Temporal server while replacing the Worker process.

The local JSON history is bounded and best-effort. Only terminal workflows observed through search polling or cancellation are recorded. Supplier retry attempts are counted from native Temporal activity-start events and stored with observed terminal records. Retry recovery metrics therefore reflect the actual local executions recorded by the API.
