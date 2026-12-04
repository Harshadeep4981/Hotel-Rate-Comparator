import { afterAll, beforeAll, describe, it, expect } from "vitest";
import { TestWorkflowEnvironment } from "@temporalio/testing";
import { Worker } from "@temporalio/worker";
import { createServer, type Server } from "node:http";
import request from "supertest";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { app } from "../src/server.js";
import * as activities from "../src/temporal/activities.js";
let env: TestWorkflowEnvironment;
let worker: Worker;
let workerRun: Promise<void>;
let server: Server;
describe("full search path with a real local Temporal server", () => {
  beforeAll(async () => {
    env = await TestWorkflowEnvironment.createLocal();
    process.env.TEMPORAL_ADDRESS = env.address;
    process.env.TEMPORAL_NAMESPACE = env.namespace ?? "default";
    process.env.TEMPORAL_TASK_QUEUE = "staycompare-e2e";
    server = createServer(app);
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const address = server.address();
    if (!address || typeof address === "string")
      throw Error("Missing supplier test server port");
    const base = `http://127.0.0.1:${address.port}`;
    process.env.SUPPLIER_A_BASE_URL = `${base}/supplierA/hotels`;
    process.env.SUPPLIER_B_BASE_URL = `${base}/supplierB/hotels`;
    worker = await Worker.create({
      connection: env.nativeConnection,
      namespace: env.namespace,
      taskQueue: "staycompare-e2e",
      workflowsPath: resolve(
        dirname(fileURLToPath(import.meta.url)),
        "../src/temporal/workflows.ts",
      ),
      activities,
    });
    workerRun = worker.run();
  }, 120000);
  afterAll(async () => {
    if (worker) {
      await worker.shutdown();
      await workerRun;
    }
    if (server)
      await new Promise<void>((resolve) => server.close(() => resolve()));
    if (env) await env.teardown();
    delete process.env.TEMPORAL_ADDRESS;
    delete process.env.SUPPLIER_A_BASE_URL;
    delete process.env.SUPPLIER_B_BASE_URL;
  }, 120000);
  it("runs Express ? Temporal ? Worker ? real supplier HTTP ? final result and Inspector", async () => {
    const launch = await request(app)
      .post("/api/search-hotels")
      .send({ city: "Paris", checkIn: "2027-06-10", checkOut: "2027-06-12" });
    if (launch.status !== 202) throw Error(JSON.stringify(launch.body));
    const id = launch.body.workflowId as string;
    let data: any;
    for (let i = 0; i < 100; i++) {
      const poll = await request(app).get(`/api/search-hotels/${id}`);
      if (poll.status === 200 && poll.body.status === "completed") {
        data = poll.body;
        break;
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    expect(data).toBeDefined();
    expect(data.best.supplier).toBe("Supplier B");
    expect(data.hotels.length).toBeGreaterThan(0);
    expect(
      data.suppliers.every((s: { status: string }) => s.status === "success"),
    ).toBe(true);
    const inspection = await request(app)
      .get(`/api/workflows/${id}/inspection`)
      .expect(200);
    expect(inspection.body.workflowId).toBe(id);
    expect(inspection.body.nativeHistory.length).toBeGreaterThan(0);
  });
});
