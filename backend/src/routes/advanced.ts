import { Router } from "express";
import { temporalClient } from "../temporal/client.js";
import { listExecutions } from "../domain/executionStore.js";
import { calculateAnalytics } from "../domain/analytics.js";
export const advancedRouter = Router();
advancedRouter.get("/history", async (_req, res) =>
  res.json(await listExecutions()),
);
advancedRouter.get("/analytics", async (req, res) => {
  const source = req.query.source;
  const records = (await listExecutions()).filter(
    (r) => !source || source === "all" || r.source === source,
  );
  res.json(calculateAnalytics(records));
});
advancedRouter.get("/workflows/:workflowId/inspection", async (req, res) => {
  try {
    const handle = (await temporalClient()).workflow.getHandle(
      req.params.workflowId,
    );
    const d = await handle.describe();
    let state;
    try {
      state =
        d.status.name === "COMPLETED"
          ? await handle.result()
          : await handle.query("searchProgress");
    } catch {}
    const nativeHistory = [];
    const history = await handle.fetchHistory();
    for (const e of history.events ?? []) {
      const t = e.eventTime as
        { seconds?: number | bigint; nanos?: number } | undefined;
      const ms =
        t?.seconds === undefined
          ? undefined
          : Number(t.seconds) * 1000 + (t.nanos ?? 0) / 1e6;
      const eventType =
        (
          {
            1: "WORKFLOW_EXECUTION_STARTED",
            2: "WORKFLOW_EXECUTION_COMPLETED",
            3: "WORKFLOW_EXECUTION_FAILED",
            4: "WORKFLOW_EXECUTION_TIMED_OUT",
            5: "WORKFLOW_TASK_SCHEDULED",
            6: "WORKFLOW_TASK_STARTED",
            7: "WORKFLOW_TASK_COMPLETED",
            8: "WORKFLOW_TASK_TIMED_OUT",
            9: "WORKFLOW_TASK_FAILED",
            10: "ACTIVITY_TASK_SCHEDULED",
            11: "ACTIVITY_TASK_STARTED",
            12: "ACTIVITY_TASK_COMPLETED",
            13: "ACTIVITY_TASK_FAILED",
            14: "ACTIVITY_TASK_TIMED_OUT",
            15: "ACTIVITY_TASK_CANCEL_REQUESTED",
            16: "ACTIVITY_TASK_CANCELED",
            17: "TIMER_STARTED",
            18: "TIMER_FIRED",
            19: "TIMER_CANCELED",
            20: "WORKFLOW_EXECUTION_CANCEL_REQUESTED",
            21: "WORKFLOW_EXECUTION_CANCELED",
          } as Record<number, string>
        )[Number(e.eventType)] ?? String(e.eventType);
      const rawEvent = e as unknown as Record<
        string,
        { activityId?: string; attempt?: number }
      >;
      const started = rawEvent.activityTaskStartedEventAttributes;
      const scheduled = rawEvent.activityTaskScheduledEventAttributes;
      nativeHistory.push({
        eventId: String(e.eventId),
        eventType,
        ...((started?.attempt ?? undefined) !== undefined
          ? { attempt: started.attempt }
          : {}),
        ...(started?.activityId || scheduled?.activityId
          ? { activityId: started?.activityId ?? scheduled?.activityId }
          : {}),
        ...(ms ? { timestamp: new Date(ms).toISOString() } : {}),
      });
    }
    res.json({
      workflowId: req.params.workflowId,
      runId: state?.runId ?? d.runId,
      status: d.status.name.toLowerCase(),
      startedAt: state?.startedAt ?? d.startTime?.getTime(),
      completedAt: state?.completedAt,
      search: state?.search,
      suppliers: state?.suppliers ?? [],
      best: state?.best ?? null,
      nativeHistory,
      temporalUiUrl: process.env.TEMPORAL_UI_URL
        ? `${process.env.TEMPORAL_UI_URL}/namespaces/${process.env.TEMPORAL_NAMESPACE ?? "default"}/workflows/${req.params.workflowId}`
        : null,
    });
  } catch {
    return res
      .status(404)
      .json({ error: "Workflow inspection is unavailable" });
  }
});
