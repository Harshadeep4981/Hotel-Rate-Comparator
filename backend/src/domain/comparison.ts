import type { Hotel } from "../temporal/workflows.js";
export function selectBest(hotels: Hotel[]): Hotel | null {
  let best: Hotel | null = null;
  for (const h of hotels) {
    if (!Number.isFinite(h.price) || h.price <= 0) continue;
    if (
      !best ||
      h.price < best.price ||
      (h.price === best.price &&
        h.supplier === "Supplier A" &&
        best.supplier !== "Supplier A") ||
      (h.price === best.price &&
        h.supplier === best.supplier &&
        h.hotelId.localeCompare(best.hotelId) < 0)
    )
      best = h;
  }
  return best;
}
export type GroupedHotel = {
  hotelId: string;
  name: string;
  city?: string;
  stars?: number;
  amenities?: string[];
  offers: Hotel[];
  best: Hotel;
  nightlySavings: number | null;
  savingsPercent: number | null;
  totalStayPrice: number;
};
export function groupHotelOffers(
  offers: Hotel[],
  nights: number,
): GroupedHotel[] {
  const groups = new Map<string, Hotel[]>();
  for (const offer of offers) {
    const list = groups.get(offer.hotelId) ?? [];
    list.push(offer);
    groups.set(offer.hotelId, list);
  }
  return [...groups.entries()].map(([hotelId, items]) => {
    const sorted = [...items].sort(
      (a, b) =>
        a.price - b.price ||
        (a.supplier === b.supplier ? 0 : a.supplier === "Supplier A" ? -1 : 1),
    );
    const best = sorted[0];
    const comparable = items.every(
      (x) =>
        (x.currency ?? "INR") === (best.currency ?? "INR") &&
        (x.occupancy ?? 2) === (best.occupancy ?? 2) &&
        (x.roomType ?? "standard") === (best.roomType ?? "standard"),
    );
    const max = comparable
      ? Math.max(...items.map((x) => x.price))
      : best.price;
    const savings = comparable && items.length > 1 ? max - best.price : null;
    return {
      hotelId,
      name: best.name,
      city: best.city,
      stars: best.stars,
      amenities: best.amenities,
      offers: sorted,
      best,
      nightlySavings: savings,
      savingsPercent:
        savings !== null && max > 0 ? (savings / max) * 100 : null,
      totalStayPrice: best.price * nights,
    };
  });
}

