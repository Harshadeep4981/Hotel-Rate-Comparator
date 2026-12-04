import {
  proxyActivities,
  defineQuery,
  setHandler,
  CancellationScope,
  isCancellation,
  workflowInfo,
  sleep,
} from "@temporalio/workflow";
import { selectBest } from "../domain/comparison.js";
export type SearchInput = {
  city: string;
  checkIn: string;
  checkOut: string;
  searchId: string;
  supplierA?: string;
  supplierB?: string;
  supplierADelayMs?: number;
  supplierBDelayMs?: number;
  source?: string;
};
export type Hotel = {
  hotelId: string;
  name: string;
  price: number;
  supplier: "Supplier A" | "Supplier B";
  city?: string;
  stars?: number;
  amenities?: string[];
  offers?: HotelOffer[];
  currency?: string;
  occupancy?: number;
  roomType?: string;
  image?: string;
};
export type HotelOffer = {
  supplier: "Supplier A" | "Supplier B";
  price: number;
  occupancy?: number;
  roomType?: string;
  currency?: string;
};
export type SupplierState = {
  name: string;
  status:
    | "pending"
    | "running"
    | "success"
    | "empty"
    | "failed"
    | "timed_out"
    | "cancelled";
  attempts?: number;
  error?: string;
  startedAt?: number;
  completedAt?: number;
};
export type SearchResult = {
  best: Hotel | null;
  hotels: Hotel[];
  suppliers: SupplierState[];
  status: "running" | "completed";
  workflowId: string;
  runId: string;
  startedAt: number;
  completedAt?: number;
  search?: {
    city: string;
    checkIn: string;
    checkOut: string;
    source?: string;
    supplierA?: string;
    supplierB?: string;
    supplierADelayMs?: number;
    supplierBDelayMs?: number;
  };
};
const progress = defineQuery<SearchResult>("searchProgress");
const { fetchSupplier } = proxyActivities<{
  fetchSupplier: (name: "A" | "B", input: SearchInput) => Promise<Hotel[]>;
}>({
  startToCloseTimeout: "6 seconds",
  scheduleToCloseTimeout: "7 seconds",
  heartbeatTimeout: "1 second",
  retry: {
    initialInterval: "100ms",
    maximumInterval: "300ms",
    maximumAttempts: 3,
  },
});
export async function hotelSearch(input: SearchInput): Promise<SearchResult> {
  const info = workflowInfo();
  const now = () => Date.now();
  const result: SearchResult = {
    best: null,
    hotels: [],
    suppliers: [
      { name: "Supplier A", status: "pending" },
      { name: "Supplier B", status: "pending" },
    ],
    status: "running",
    workflowId: info.workflowId,
    runId: info.runId,
    startedAt: now(),
    search: {
      city: input.city,
      checkIn: input.checkIn,
      checkOut: input.checkOut,
      source: input.source,
      supplierA: input.supplierA,
      supplierB: input.supplierB,
      supplierADelayMs: input.supplierADelayMs,
      supplierBDelayMs: input.supplierBDelayMs,
    },
  };
  setHandler(progress, () => result);
  const requests = (["A", "B"] as const).map(async (key) => {
    const ix = key === "A" ? 0 : 1;
    result.suppliers[ix] = {
      ...result.suppliers[ix],
      status: "running",
      startedAt: now(),
    };
    try {
      const offers = await CancellationScope.withTimeout("5 seconds", () =>
        fetchSupplier(key, input),
      );
      result.suppliers[ix] = {
        ...result.suppliers[ix],
        status: offers.length ? "success" : "empty",
        completedAt: now(),
      };
      result.hotels.push(
        ...offers.map((h) => ({
          ...h,
          supplier:
            key === "A" ? ("Supplier A" as const) : ("Supplier B" as const),
        })),
      );
      result.best = selectBest(result.hotels);
    } catch (e) {
      if (isCancellation(e)) throw e;
      const message = e instanceof Error ? e.message : "Supplier failed";
      result.suppliers[ix] = {
        ...result.suppliers[ix],
        status: /timeout/i.test(message) ? "timed_out" : "failed",
        error: message,
        completedAt: now(),
      };
    }
  });
  await Promise.all(requests);
  result.status = "completed";
  result.completedAt = now();
  result.best = selectBest(result.hotels);
  return result;
}

/** Separate long-running recovery demonstration; it does not alter the five-second hotel search workflow. */
export async function durableRecoveryDemo(
  input: SearchInput,
): Promise<SearchResult> {
  const info = workflowInfo();
  const now = () => Date.now();
  const result: SearchResult = {
    best: null,
    hotels: [],
    suppliers: [
      { name: "Supplier A", status: "running", startedAt: now() },
      { name: "Supplier B", status: "pending" },
    ],
    status: "running",
    workflowId: info.workflowId,
    runId: info.runId,
    startedAt: now(),
    search: {
      city: input.city,
      checkIn: input.checkIn,
      checkOut: input.checkOut,
      source: "lab",
    },
  };
  setHandler(progress, () => result);
  try {
    const first = await CancellationScope.withTimeout("5 seconds", () =>
      fetchSupplier("A", input),
    );
    result.suppliers[0] = {
      name: "Supplier A",
      status: first.length ? "success" : "empty",
      startedAt: result.suppliers[0].startedAt,
      completedAt: now(),
    };
    result.hotels.push(
      ...first.map((h) => ({ ...h, supplier: "Supplier A" as const })),
    );
    result.best = selectBest(result.hotels);
    await sleep("30 seconds");
    result.suppliers[1] = {
      name: "Supplier B",
      status: "running",
      startedAt: now(),
    };
    const second = await CancellationScope.withTimeout("5 seconds", () =>
      fetchSupplier("B", input),
    );
    result.suppliers[1] = {
      name: "Supplier B",
      status: second.length ? "success" : "empty",
      startedAt: result.suppliers[1].startedAt,
      completedAt: now(),
    };
    result.hotels.push(
      ...second.map((h) => ({ ...h, supplier: "Supplier B" as const })),
    );
    result.best = selectBest(result.hotels);
    result.status = "completed";
    result.completedAt = now();
    return result;
  } catch (error) {
    if (isCancellation(error)) throw error;
    throw error;
  }
}
