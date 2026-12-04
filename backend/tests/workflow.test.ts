import { fileURLToPath } from "node:url";
import { resolve, dirname } from "node:path";
import { describe, it, expect } from "vitest";
import { TestWorkflowEnvironment } from "@temporalio/testing";
import { Worker } from "@temporalio/worker";
import {
  hotelSearch,
  durableRecoveryDemo,
  type SearchInput,
  type Hotel,
  type SearchResult,
} from "../src/temporal/workflows.js";
const input: SearchInput = {
  city: "London",
  checkIn: "2027-01-01",
  checkOut: "2027-01-03",
  searchId: "test",
};
const offer = (id: string, p: number): Hotel => ({
  hotelId: id,
  name: id,
  price: p,
  supplier: id === "A" ? "Supplier A" : "Supplier B",
});
describe("hotelSearch Temporal workflow", () => {
  it("8 times out a slow supplier and returns the other result", async () => {
    const env = await TestWorkflowEnvironment.createTimeSkipping();
    try {
      const worker = await Worker.create({
        connection: env.nativeConnection,
        taskQueue: "t",
        workflowsPath: resolve(
          dirname(fileURLToPath(import.meta.url)),
          "../src/temporal/workflows.ts",
        ),
        activities: {
          fetchSupplier: async (k: "A" | "B") => {
            if (k === "A") await new Promise((r) => setTimeout(r, 7000));
            return [offer("B", 90)];
          },
        },
      });
      const result = await worker.runUntil(
        env.client.workflow.execute(hotelSearch, {
          workflowId: "slow",
          taskQueue: "t",
          args: [input],
        }),
      );
      expect(result.best?.supplier).toBe("Supplier B");
    } finally {
      await env.teardown();
    }
  });
  it("9 retries two temporary failures and succeeds on attempt three", async () => {
    const env = await TestWorkflowEnvironment.createTimeSkipping();
    let calls = 0;
    try {
      const worker = await Worker.create({
        connection: env.nativeConnection,
        taskQueue: "t",
        workflowsPath: resolve(
          dirname(fileURLToPath(import.meta.url)),
          "../src/temporal/workflows.ts",
        ),
        activities: {
          fetchSupplier: async (k: "A" | "B") => {
            if (k === "A" && ++calls < 3) throw Error("temporary");
            return [offer(k, k === "A" ? 80 : 100)];
          },
        },
      });
      const result = await worker.runUntil(
        env.client.workflow.execute(hotelSearch, {
          workflowId: "retry",
          taskQueue: "t",
          args: [input],
        }),
      );
      expect(calls).toBe(3);
      expect(result.best?.supplier).toBe("Supplier A");
    } finally {
      await env.teardown();
    }
  });
  it("10 propagates user workflow cancellation", async () => {
    const env = await TestWorkflowEnvironment.createTimeSkipping();
    try {
      let releaseB = () => {};
      const worker = await Worker.create({
        connection: env.nativeConnection,
        taskQueue: "t",
        workflowsPath: resolve(
          dirname(fileURLToPath(import.meta.url)),
          "../src/temporal/workflows.ts",
        ),
        activities: {
          fetchSupplier: async (k: "A" | "B") => {
            if (k === "B")
              await new Promise<void>((resolve) => {
                releaseB = resolve;
              });
            return [offer(k, k === "A" ? 120 : 80)];
          },
        },
      });
      const run = worker.runUntil(
        env.client.workflow.execute(hotelSearch, {
          workflowId: "cancel",
          taskQueue: "t",
          args: [input],
        }),
      );
      const cancelHandle = env.client.workflow.getHandle("cancel");
      let provisional: SearchResult | undefined;
      for (let i = 0; i < 80; i++) {
        try {
          const state =
            await cancelHandle.query<SearchResult>("searchProgress");
          if (
            state.suppliers[0]?.status === "success" &&
            state.suppliers[1]?.status === "running"
          ) {
            provisional = state;
            break;
          }
        } catch {}
        await new Promise((r) => setTimeout(r, 50));
      }
      expect(provisional?.suppliers[0]?.status).toBe("success");
      expect(provisional?.suppliers[1]?.status).toBe("running");
      const cancelHandleAgain = env.client.workflow.getHandle("cancel");
      await expect(cancelHandleAgain.cancel()).resolves.toBeDefined();
      let cancelled = false;
      for (let i = 0; i < 80; i++) {
        const description = await cancelHandleAgain.describe();
        if (description.status.name === "CANCELLED") {
          cancelled = true;
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      expect(cancelled).toBe(true);
      releaseB();
      await expect(run).rejects.toThrow();
    } finally {
      await env.teardown();
    }
  });
  it("exposes Supplier A provisionally while Supplier B is still running, then selects the cheaper B offer", async () => {
    const env = await TestWorkflowEnvironment.createTimeSkipping();
    try {
      const worker = await Worker.create({
        connection: env.nativeConnection,
        taskQueue: "progress",
        workflowsPath: resolve(
          dirname(fileURLToPath(import.meta.url)),
          "../src/temporal/workflows.ts",
        ),
        activities: {
          fetchSupplier: async (k: "A" | "B") => {
            if (k === "B") await new Promise((r) => setTimeout(r, 300));
            return [offer(k, k === "A" ? 120 : 80)];
          },
        },
      });
      const running = worker.runUntil(
        env.client.workflow.execute(hotelSearch, {
          workflowId: "progressive",
          taskQueue: "progress",
          args: [input],
        }),
      );
      const handle = env.client.workflow.getHandle("progressive");
      let provisional: SearchResult | undefined;
      for (let i = 0; i < 80; i++) {
        try {
          const state = await handle.query<SearchResult>("searchProgress");
          if (
            state.suppliers[0]?.status === "success" &&
            state.suppliers[1]?.status === "running"
          ) {
            provisional = state;
            break;
          }
        } catch {}
        await new Promise((r) => setTimeout(r, 100));
      }
      expect(provisional?.best?.supplier).toBe("Supplier A");
      expect(provisional?.status).toBe("running");
      const final = await running;
      expect(final.best?.supplier).toBe("Supplier B");
      expect(final.status).toBe("completed");
    } finally {
      await env.teardown();
    }
  });
  it("replays a recorded first supplier result after Worker restart without repeating the completed activity", async () => {
    const env = await TestWorkflowEnvironment.createLocal();
    let firstCalls = 0,
      secondCalls = 0;
    const wf = resolve(
      dirname(fileURLToPath(import.meta.url)),
      "../src/temporal/workflows.ts",
    );
    const activity = {
      fetchSupplier: async (k: "A" | "B") => {
        if (k === "A") firstCalls++;
        else secondCalls++;
        return [offer(k, k === "A" ? 100 : 90)];
      },
    };
    try {
      let worker = await Worker.create({
        connection: env.nativeConnection,
        namespace: env.namespace ?? "default",
        taskQueue: "recovery",
        workflowsPath: wf,
        activities: activity,
      });
      let running = worker.run();
      const handle = await env.client.workflow.start(durableRecoveryDemo, {
        workflowId: "recovery-demo",
        taskQueue: "recovery",
        args: [input],
      });
      let state: SearchResult | undefined;
      for (let i = 0; i < 80; i++) {
        state = await handle.query<SearchResult>("searchProgress");
        if (state.suppliers[0]?.status === "success") break;
        await new Promise((r) => setTimeout(r, 100));
      }
      expect(state?.suppliers[0]?.status).toBe("success");
      await worker.shutdown();
      await running;
      worker = await Worker.create({
        connection: env.nativeConnection,
        namespace: env.namespace ?? "default",
        taskQueue: "recovery",
        workflowsPath: wf,
        activities: activity,
      });
      running = worker.run();
      const final = await handle.result();
      expect(final.best?.supplier).toBe("Supplier B");
      expect(firstCalls).toBe(1);
      expect(secondCalls).toBe(1);
      await worker.shutdown();
      await running;
    } finally {
      await env.teardown();
    }
  }, 120000);
});
