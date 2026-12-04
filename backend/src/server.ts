import express from "express";
import { z } from "zod";
import { temporalClient } from "./temporal/client.js";
import { hotels, shouldFailFlaky, destinations, type Mode } from "./suppliers/data.js";
import { advancedRouter } from "./routes/advanced.js";
import { recordExecution } from "./domain/executionStore.js";
import type { SearchResult } from "./temporal/workflows.js";
const modes = [
  "normal",
  "slow",
  "empty",
  "error",
  "flaky",
  "equal",
  "a-cheaper",
] as const;
export const app = express();
app.use((req, res, next) => {
  res.header(
    "Access-Control-Allow-Origin",
    process.env.FRONTEND_ORIGIN ?? "http://localhost:5174",
  );
  res.header("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type,Idempotency-Key");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});
app.use(express.json({ limit: "32kb" }));
app.use("/api", advancedRouter);
const port = Number(process.env.PORT ?? 4000);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD format").refine((value) => {
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}, "Enter a valid calendar date");
const searchFields = z.object({
    city: z.string().trim().min(2).max(80),
    checkIn: isoDate,
    checkOut: isoDate,
    supplierA: z.enum(modes).optional(),
    supplierB: z.enum(modes).optional(),
    source: z.enum(["explore", "lab"]).optional(),
    supplierADelayMs: z.number().int().min(0).max(15000).optional(),
    supplierBDelayMs: z.number().int().min(0).max(15000).optional(),
  });
const schema = searchFields
  .refine((x) => x.checkOut > x.checkIn, {
    message: "Check-out must be after check-in",
    path: ["checkOut"],
  }).refine((x) => x.checkIn >= new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date()), {
    message: "Check-in cannot be in the past (Asia/Kolkata)", path: ["checkIn"],
  }).refine((x) => destinations.some((d) => d.city.toLowerCase() === x.city.toLowerCase()), {
    message: "Unsupported destination", path: ["city"],
  });
const supplierRequestSchema = schema;
async function attemptsFor(handle: any): Promise<number[]> {
  try {
    const events = (await handle.fetchHistory()).events ?? [];
    const scheduled = events.filter((e: any) => Number(e.eventType) === 10);
    const started = events.filter((e: any) => Number(e.eventType) === 11);
    return scheduled.map(
      (e: any) =>
        started.filter(
          (s: any) =>
            String(s.activityTaskStartedEventAttributes?.scheduledEventId) ===
            String(e.eventId),
        ).length,
    );
  } catch {
    return [];
  }
}
app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.get("/destinations", (_req, res) => res.json({ destinations }));
for (const supplier of ["A", "B"] as const)
  app.get(`/supplier${supplier}/hotels`, (req, res) => {
    const parsed = supplierRequestSchema.safeParse(req.query);
    if (!parsed.success) return res.status(400).json({ error: "Invalid supplier search details", details: parsed.error.flatten().fieldErrors });
    const city = parsed.data.city;
    const mode = req.query.mode as Mode | undefined;
    if (mode === "error")
      return res
        .status(500)
        .json({ error: "Supplier temporarily unavailable" });
    if (
      mode === "flaky" &&
      shouldFailFlaky(String(req.query.searchId ?? "demo"), supplier)
    )
      return res.status(503).json({ error: "Temporary supplier failure" });
    let rows = hotels(String(req.query.city ?? "London"), supplier);
    if (mode === "equal")
      rows = rows.map((h) => ({
        ...h,
        price: h.price + (supplier === "B" ? 12 : 0),
      }));
    if (mode === "a-cheaper")
      rows = rows.map((h) => ({
        ...h,
        price: h.price + (supplier === "A" ? -20 : 12),
      }));
    const payload = { hotels: mode === "empty" ? [] : rows };
    const requested = Number(req.query.delayMs ?? 0);
    const delay =
      mode === "slow"
        ? 8000
        : Math.min(
            15000,
            Math.max(0, Number.isFinite(requested) ? requested : 0),
          );
    if (delay > 0) return setTimeout(() => res.json(payload), delay);
    res.json(payload);
  });
app.post("/api/search-hotels", async (req, res) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success)
    return res
      .status(400)
      .json({
        error: "Invalid search details",
        details: parsed.error.flatten().fieldErrors,
      });
  if (
    (parsed.data.source === "lab" ||
      parsed.data.supplierA !== undefined ||
      parsed.data.supplierB !== undefined) &&
    process.env.ENABLE_DEMO_MODE !== "true"
  )
    return res
      .status(403)
      .json({ error: "Reliability scenarios are disabled outside demo mode" });
  try {
    const client = await temporalClient(),
      id = `hotel-search-${crypto.randomUUID()}`;
    await client.workflow.start("hotelSearch", {
      taskQueue: process.env.TEMPORAL_TASK_QUEUE ?? "hotel-search",
      workflowId: id,
      args: [{ ...parsed.data, searchId: id }],
    });
    res.status(202).json({ searchId: id, workflowId: id });
  } catch (error) {
    console.error(
      "Temporal workflow start failed",
      error instanceof Error ? error.message : "unknown error",
    );
    return res
      .status(503)
      .json({ error: "Search service is unavailable. Please try again." });
  }
});
app.get("/api/search-hotels/:id", async (req, res) => {
  try {
    const h = (await temporalClient()).workflow.getHandle(req.params.id);
    const d = await h.describe();
    if (d.status.name === "COMPLETED") {
      const done = await h.result();
      const attempts = await attemptsFor(h);
      await recordExecution({
        workflowId: done.workflowId,
        runId: done.runId,
        city: done.search?.city ?? "",
        checkIn: done.search?.checkIn ?? "",
        checkOut: done.search?.checkOut ?? "",
        startedAt: done.startedAt,
        completedAt: done.completedAt ?? Date.now(),
        status: "completed",
        best: done.best,
        suppliers: done.suppliers.map((s: any, i: number) => ({
          ...s,
          attempts: attempts[i] || s.attempts,
        })),
        source: done.search?.source === "lab" ? "lab" : "explore",
        supplierA: done.search?.supplierA,
        supplierB: done.search?.supplierB,
      });
      return res.json(done);
    }
    if (d.status.name === "CANCELLED")
      return res.status(410).json({ status: "cancelled" });
    return res.json(await h.query("searchProgress"));
  } catch {
    return res.status(404).json({ error: "Search not found" });
  }
});
app.delete("/api/search-hotels/:id", async (req, res) => {
  try {
    const handle = (await temporalClient()).workflow.getHandle(req.params.id);
    let state;
    try {
      state = await handle.query<SearchResult>("searchProgress");
    } catch {}
    await handle.cancel();
    const attempts = await attemptsFor(handle);
    if (state)
      await recordExecution({
        workflowId: state.workflowId,
        runId: state.runId,
        city: state.search?.city ?? "",
        checkIn: state.search?.checkIn ?? "",
        checkOut: state.search?.checkOut ?? "",
        startedAt: state.startedAt,
        completedAt: Date.now(),
        status: "cancelled",
        best: state.best,
        suppliers: state.suppliers.map((s: any, i: number) => ({
          ...s,
          status: s.status === "running" ? "cancelled" : s.status,
          attempts: attempts[i] || s.attempts,
        })),
        source: state.search?.source === "lab" ? "lab" : "explore",
        supplierA: state.search?.supplierA,
        supplierB: state.search?.supplierB,
      });
    res.status(202).json({ status: "cancelling" });
  } catch {
    return res.status(404).json({ error: "Search not found" });
  }
});
app.post("/api/demo/durable-recovery", async (req, res) => {
  if (process.env.ENABLE_DEMO_MODE !== "true")
    return res.status(403).json({ error: "Demo mode is disabled" });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success)
    return res.status(400).json({ error: "Invalid search details" });
  try {
    const client = await temporalClient(),
      id = `durable-recovery-${crypto.randomUUID()}`;
    await client.workflow.start("durableRecoveryDemo", {
      taskQueue: process.env.TEMPORAL_TASK_QUEUE ?? "hotel-search",
      workflowId: id,
      args: [{ ...parsed.data, searchId: id, source: "lab" }],
    });
    res.status(202).json({ workflowId: id });
  } catch {
    return res
      .status(503)
      .json({ error: "Could not start the recovery demonstration" });
  }
});
if (
  process.env.NODE_ENV !== "test" &&
  process.env.STAYCOMPARE_MANAGED_SERVER !== "true"
)
  app.listen(port, () => console.log(`StayCompare API listening on ${port}`));

