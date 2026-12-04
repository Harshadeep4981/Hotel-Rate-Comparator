import { Worker } from "@temporalio/worker";
import * as activities from "./activities.js";
const worker = await Worker.create({
  workflowsPath: new URL("./workflows.ts", import.meta.url).pathname,
  activities,
  taskQueue: process.env.TEMPORAL_TASK_QUEUE ?? "hotel-search",
});
await worker.run();
