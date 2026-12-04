import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { dirname, join } from "node:path";
export type ExecutionRecord = {
  workflowId: string;
  runId: string;
  city: string;
  checkIn: string;
  checkOut: string;
  startedAt: number;
  completedAt: number;
  status: string;
  best: unknown;
  suppliers: Array<{
    name: string;
    status: string;
    attempts?: number;
    startedAt?: number;
    completedAt?: number;
  }>;
  source: "explore" | "lab";
  supplierA?: string;
  supplierB?: string;
};
const file =
  process.env.STAYCOMPARE_HISTORY_FILE ??
  join(process.cwd(), "data", "executions.json");
let records: ExecutionRecord[] | undefined;
let writeQueue = Promise.resolve();
async function load() {
  if (records) return records;
  try {
    records = JSON.parse(await readFile(file, "utf8")) as ExecutionRecord[];
  } catch {
    records = [];
  }
  return records;
}
export async function listExecutions() {
  return [...(await load())].sort((a, b) => b.startedAt - a.startedAt);
}
export async function recordExecution(record: ExecutionRecord) {
  const all = await load();
  if (all.some((x) => x.workflowId === record.workflowId)) return;
  all.push(record);
  if (all.length > 500) all.splice(0, all.length - 500);
  writeQueue = writeQueue
    .catch(() => undefined)
    .then(async () => {
      await mkdir(dirname(file), { recursive: true });
      const temp = `${file}.${record.workflowId}.tmp`;
      await writeFile(temp, JSON.stringify(all, null, 2), "utf8");
      await rename(temp, file);
    });
  try {
    await writeQueue;
  } catch (error) {
    console.error(
      "Search history persistence failed",
      error instanceof Error ? error.message : "unknown storage error",
    );
  }
}
