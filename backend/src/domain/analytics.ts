import type { ExecutionRecord } from "./executionStore.js";
export function calculateAnalytics(records: ExecutionRecord[]) {
  const suppliers = (["Supplier A", "Supplier B"] as const).map((name) => {
    const outcomes = records.flatMap((r) =>
      r.suppliers.filter((s) => s.name === name && s.status !== "cancelled"),
    );
    const durations = outcomes
      .flatMap((s) =>
        s.startedAt !== undefined && s.completedAt !== undefined
          ? [Math.max(0, s.completedAt - s.startedAt)]
          : [],
      )
      .sort((a, b) => a - b);
    const count = (status: string) =>
      outcomes.filter((s) => s.status === status).length;
    const recoveries = outcomes.filter(
      (s) => s.status === "success" && (s.attempts ?? 1) > 1,
    ).length;
    return {
      name,
      observations: outcomes.length,
      success: count("success"),
      failed: count("failed"),
      timedOut: count("timed_out"),
      empty: count("empty"),
      successRate: outcomes.length ? count("success") / outcomes.length : 0,
      failureRate: outcomes.length ? count("failed") / outcomes.length : 0,
      timeoutRate: outcomes.length ? count("timed_out") / outcomes.length : 0,
      emptyRate: outcomes.length ? count("empty") / outcomes.length : 0,
      averageMs: durations.length
        ? durations.reduce((a, b) => a + b, 0) / durations.length
        : null,
      medianMs: durations.length
        ? durations[Math.floor((durations.length - 1) / 2)]
        : null,
      p95Ms: durations.length
        ? durations[Math.ceil(durations.length * 0.95) - 1]
        : null,
      retryRecoveryCount: recoveries,
      retryRecoveryRate: outcomes.length ? recoveries / outcomes.length : 0,
      bestPriceWins: records.filter(
        (r) => (r.best as { supplier?: string } | null)?.supplier === name,
      ).length,
    };
  });
  const terminal = records.filter((r) => r.status !== "cancelled");
  return {
    searchCount: records.length,
    successfulSearches: records.filter(
      (r) =>
        r.status === "completed" &&
        r.suppliers.every((s) => s.status === "success"),
    ).length,
    partialSuccess: records.filter(
      (r) =>
        r.suppliers.some((s) => s.status === "success") &&
        r.suppliers.some((s) =>
          ["failed", "timed_out", "empty"].includes(s.status),
        ),
    ).length,
    failedSearches: terminal.filter(
      (r) => !r.suppliers.some((s) => s.status === "success"),
    ).length,
    cancelled: records.filter((r) => r.status === "cancelled").length,
    suppliers,
    denominator:
      "Per supplier outcome rates divide by that supplier�s recorded non-cancelled observations. Latency metrics use actual supplier start-to-settlement timestamps; retry recovery rate uses recorded supplier observations.",
  };
}
