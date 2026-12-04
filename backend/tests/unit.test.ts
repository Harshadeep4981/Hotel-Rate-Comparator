import { describe, it, expect } from "vitest";
import { selectBest, groupHotelOffers } from "../src/domain/comparison.js";
import type { Hotel } from "../src/temporal/workflows.js";
import { calculateAnalytics } from "../src/domain/analytics.js";
import type { ExecutionRecord } from "../src/domain/executionStore.js";
const a = (price: number): Hotel => ({
    hotelId: "a",
    name: "A hotel",
    price,
    supplier: "Supplier A",
  }),
  b = (price: number): Hotel => ({
    hotelId: "b",
    name: "B hotel",
    price,
    supplier: "Supplier B",
  });
describe("rate comparison", () => {
  it("1 selects cheaper Supplier A", () =>
    expect(selectBest([a(80), b(100)])?.supplier).toBe("Supplier A"));
  it("2 selects cheaper Supplier B", () =>
    expect(selectBest([a(120), b(100)])?.supplier).toBe("Supplier B"));
  it("3 breaks equal rates in favor of Supplier A deterministically", () =>
    expect(selectBest([b(100), a(100)])?.supplier).toBe("Supplier A"));
  it("4 retains an available supplier result when the other fails", () =>
    expect(selectBest([b(101)])?.price).toBe(101));
  it("5 yields no result when both suppliers fail", () =>
    expect(selectBest([])).toBeNull());
  it("6 uses available rates when one supplier is empty", () =>
    expect(selectBest([a(99)])?.hotelId).toBe("a"));
  it("7 returns no hotels when both are empty", () =>
    expect(selectBest([])).toBeNull());
  it("rejects invalid prices", () =>
    expect(selectBest([{ ...a(-1) }, { ...b(Number.NaN) }])).toBeNull());
  it("groups offers by canonical hotel and computes comparable nightly and stay savings", () => {
    const offers = [
      {
        ...a(100),
        hotelId: "same",
        currency: "INR",
        occupancy: 2,
        roomType: "standard",
      },
      {
        ...b(120),
        hotelId: "same",
        currency: "INR",
        occupancy: 2,
        roomType: "standard",
      },
    ];
    const [group] = groupHotelOffers(offers, 3);
    expect(group.offers).toHaveLength(2);
    expect(group.nightlySavings).toBe(20);
    expect(group.savingsPercent).toBeCloseTo(16.67, 1);
    expect(group.totalStayPrice).toBe(300);
  });
  it("does not claim savings across incompatible room conditions", () => {
    const [group] = groupHotelOffers(
      [
        { ...a(100), hotelId: "same", roomType: "suite" },
        { ...b(120), hotelId: "same", roomType: "standard" },
      ],
      2,
    );
    expect(group.nightlySavings).toBeNull();
  });

  it("calculates analytics from observations, excluding cancelled suppliers from failure denominators", () => {
    const base: ExecutionRecord = {
      workflowId: "w1",
      runId: "r1",
      city: "London",
      checkIn: "2027-01-01",
      checkOut: "2027-01-02",
      startedAt: 10,
      completedAt: 50,
      status: "completed",
      best: { supplier: "Supplier A" },
      source: "explore",
      suppliers: [
        {
          name: "Supplier A",
          status: "success",
          attempts: 3,
          startedAt: 10,
          completedAt: 30,
        },
        {
          name: "Supplier B",
          status: "timed_out",
          startedAt: 10,
          completedAt: 40,
        },
      ],
    };
    const cancelled: ExecutionRecord = {
      ...base,
      workflowId: "w2",
      status: "cancelled",
      suppliers: [{ name: "Supplier A", status: "cancelled" }],
    };
    const metrics = calculateAnalytics([base, cancelled]);
    expect(metrics.searchCount).toBe(2);
    expect(metrics.cancelled).toBe(1);
    expect(metrics.suppliers[0].observations).toBe(1);
    expect(metrics.suppliers[0].retryRecoveryCount).toBe(1);
    expect(metrics.suppliers[0].retryRecoveryRate).toBe(1);
    expect(metrics.suppliers[1].timeoutRate).toBe(1);
    expect(metrics.suppliers[1].p95Ms).toBe(30);
  });
  it("returns honest empty analytics when there are no execution records", () => {
    const metrics = calculateAnalytics([]);
    expect(metrics.searchCount).toBe(0);
    expect(metrics.suppliers[0].averageMs).toBeNull();
    expect(metrics.suppliers[0].successRate).toBe(0);
  });
});

