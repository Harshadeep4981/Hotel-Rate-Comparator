import type { SearchInput } from "./workflows.js";
import type { Mode } from "../suppliers/data.js";
import type { Hotel } from "./workflows.js";
export async function fetchSupplier(
  name: "A" | "B",
  input: SearchInput,
): Promise<Hotel[]> {
  const port = process.env.PORT ?? "4000";
  const base =
    name === "A"
      ? (process.env.SUPPLIER_A_BASE_URL ??
        `http://localhost:${port}/supplierA/hotels`)
      : (process.env.SUPPLIER_B_BASE_URL ??
        `http://localhost:${port}/supplierB/hotels`);
  const mode = (
    name === "A"
      ? (input.supplierA ?? process.env.SUPPLIER_A_MODE)
      : (input.supplierB ?? process.env.SUPPLIER_B_MODE)
  ) as Mode | undefined;
  const url = new URL(base);
  url.searchParams.set("city", input.city);
  url.searchParams.set("checkIn", input.checkIn);
  url.searchParams.set("checkOut", input.checkOut);
  url.searchParams.set("searchId", input.searchId);
  if (mode) url.searchParams.set("mode", mode);
  const delay = name === "A" ? input.supplierADelayMs : input.supplierBDelayMs;
  if (delay !== undefined) url.searchParams.set("delayMs", String(delay));
  const response = await fetch(url, { signal: AbortSignal.timeout(4800) });
  if (!response.ok)
    throw new Error(`Supplier ${name} returned HTTP ${response.status}`);
  const payload = (await response.json()) as { hotels?: Hotel[] };
  return Array.isArray(payload.hotels) ? payload.hotels : [];
}
