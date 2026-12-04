import { fileURLToPath } from "node:url";
import { resolve, dirname } from "node:path";
import { createServer } from "node:http";
process.env.STAYCOMPARE_MANAGED_SERVER = "true";
process.env.ENABLE_DEMO_MODE = "true";
const { TestWorkflowEnvironment } = await import("@temporalio/testing");
const { Worker } = await import("@temporalio/worker");
const { createServer: createViteServer } = await import("vite");
const activities = await import("./temporal/activities.js");
const { app } = await import("./server.js");
const { closeTemporalClient } = await import("./temporal/client.js");
const root = resolve(process.cwd(), "..");
const env = await TestWorkflowEnvironment.createLocal();
process.env.TEMPORAL_ADDRESS = env.address;
process.env.TEMPORAL_NAMESPACE = env.namespace ?? "default";
process.env.TEMPORAL_TASK_QUEUE = "staycompare-local";
process.env.PORT = process.env.PORT ?? "4000";
const worker = await Worker.create({
  connection: env.nativeConnection,
  namespace: env.namespace ?? "default",
  taskQueue: process.env.TEMPORAL_TASK_QUEUE,
  workflowsPath: resolve(
    dirname(fileURLToPath(import.meta.url)),
    "temporal/workflows.ts",
  ),
  activities,
});
const api = createServer(app);
const apiPort = Number(process.env.PORT);
await new Promise<void>((resolve, reject) => {
  api.once("error", reject);
  api.listen(apiPort, "127.0.0.1", resolve);
});
const vite = await createViteServer({
  root: resolve(root, "frontend"),
  server: { host: "127.0.0.1", port: 5174, strictPort: true },
  appType: "spa",
});
await vite.listen();
console.log(`StayCompare API: http://localhost:${apiPort}`);
console.log("StayCompare frontend: http://localhost:5174");
console.log(
  `Temporal server: ${env.address} (local ephemeral development server)`,
);
let shuttingDown = false;
const stop = async () => {
  if (shuttingDown) return;
  shuttingDown = true;
  await vite.close();
  await new Promise<void>((resolve) => api.close(() => resolve()));
  await worker.shutdown();
  await closeTemporalClient();
  await env.teardown();
  process.exit(0);
};
process.once("SIGINT", () => void stop());
process.once("SIGTERM", () => void stop());
await worker.run();
