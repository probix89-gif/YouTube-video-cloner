import { Router, type IRouter } from "express";
import { db, jobsTable } from "@workspace/db";
import { eq, desc, count, sql } from "drizzle-orm";
import { randomUUID } from "crypto";
import path from "path";
import {
  CreateJobBody,
  CreateJobResponse,
  GetJobParams,
  GetJobResponse,
  DeleteJobParams,
  DeleteJobResponse,
  CancelJobParams,
  CancelJobResponse,
  EditJobTranscriptParams,
  EditJobTranscriptBody,
  EditJobTranscriptResponse,
  GenerateScenesParams,
  GenerateScenesResponse,
  GenerateSceneImageParams,
  GenerateSceneImageResponse,
  UpdateSceneParams,
  UpdateSceneBody,
  UpdateSceneResponse,
  ListJobsResponse,
  GetStatsResponse,
} from "@workspace/api-zod";
import {
  transcribeFromUrl,
  generateSceneBreakdown,
  generateSceneImageBase64,
} from "../lib/gemini";
import { logger } from "../lib/logger";

const router: IRouter = Router();

const workspaceRoot = process.cwd().endsWith(path.join("artifacts", "api-server"))
  ? path.resolve(process.cwd(), "../..")
  : process.cwd();

const generatedDir = path.resolve(workspaceRoot, "artifacts/api-server/generated");

function serializeJob(job: typeof jobsTable.$inferSelect) {
  return {
    ...job,
    speed: job.speed != null ? parseFloat(job.speed) : null,
    pitch: job.pitch != null ? parseFloat(job.pitch) : null,
    createdAt: job.createdAt.toISOString(),
  };
}

router.get("/stats", async (req, res): Promise<void> => {
  const [totalRow] = await db.select({ count: count() }).from(jobsTable);
  const [completedRow] = await db.select({ count: count() }).from(jobsTable).where(eq(jobsTable.status, "completed"));
  const [failedRow] = await db.select({ count: count() }).from(jobsTable).where(eq(jobsTable.status, "failed"));

  res.json(GetStatsResponse.parse({
    jobsCount: totalRow?.count ?? 0,
    completedCount: completedRow?.count ?? 0,
    failedCount: failedRow?.count ?? 0,
    totalAudioSeconds: 0,
  }));
});

router.get("/jobs", async (req, res): Promise<void> => {
  const jobs = await db.select().from(jobsTable).orderBy(desc(jobsTable.createdAt));
  res.json(ListJobsResponse.parse(jobs.map(serializeJob)));
});

router.post("/jobs", async (req, res): Promise<void> => {
  const parsed = CreateJobBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { type, url, fileName } = parsed.data;
  const id = randomUUID();
  const name = fileName ?? (url ? new URL(url).pathname.split("/").pop() ?? url : `Job ${id.slice(0, 8)}`);

  await db.insert(jobsTable).values({
    id,
    name,
    type,
    url: url ?? null,
    status: "queued",
    progress: 0,
  });

  // Start async transcription
  processJobAsync(id, type, url ?? null).catch((err) => {
    logger.error({ err, jobId: id }, "Error processing job");
  });

  res.json(CreateJobResponse.parse({ success: true, jobId: id }));
});

async function processJobAsync(id: string, type: string, url: string | null) {
  try {
    await db.update(jobsTable).set({ status: "transcribing", progress: 10 }).where(eq(jobsTable.id, id));

    let transcript = "";
    if (type === "youtube" && url) {
      transcript = await transcribeFromUrl(url);
    } else {
      transcript = "Audio file uploaded. Transcript not yet available — use AI processing to generate transcript.";
    }

    await db.update(jobsTable).set({
      status: "completed",
      progress: 100,
      transcript,
    }).where(eq(jobsTable.id, id));
  } catch (err) {
    logger.error({ err, jobId: id }, "Job processing failed");
    await db.update(jobsTable).set({
      status: "failed",
      error: err instanceof Error ? err.message : String(err),
    }).where(eq(jobsTable.id, id));
  }
}

router.get("/jobs/:id", async (req, res): Promise<void> => {
  const params = GetJobParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [job] = await db.select().from(jobsTable).where(eq(jobsTable.id, params.data.id));
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  res.json(GetJobResponse.parse(serializeJob(job)));
});

router.delete("/jobs/:id", async (req, res): Promise<void> => {
  const params = DeleteJobParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [job] = await db.delete(jobsTable).where(eq(jobsTable.id, params.data.id)).returning();
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  res.json(DeleteJobResponse.parse({ success: true }));
});

router.post("/jobs/:id/cancel", async (req, res): Promise<void> => {
  const params = CancelJobParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [job] = await db.select().from(jobsTable).where(eq(jobsTable.id, params.data.id));
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  if (!["queued", "processing", "transcribing"].includes(job.status)) {
    res.status(400).json({ error: "Job cannot be cancelled in its current state" });
    return;
  }

  await db.update(jobsTable).set({ status: "cancelled" }).where(eq(jobsTable.id, params.data.id));

  res.json(CancelJobResponse.parse({ success: true }));
});

router.post("/jobs/:id/edit", async (req, res): Promise<void> => {
  const params = EditJobTranscriptParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = EditJobTranscriptBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  await db.update(jobsTable)
    .set({ editedTranscript: body.data.editedTranscript })
    .where(eq(jobsTable.id, params.data.id));

  res.json(EditJobTranscriptResponse.parse({ success: true }));
});

router.post("/jobs/:id/generate-scenes", async (req, res): Promise<void> => {
  const params = GenerateScenesParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [job] = await db.select().from(jobsTable).where(eq(jobsTable.id, params.data.id));
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  const text = job.editedTranscript ?? job.transcript ?? "";
  if (!text) {
    res.status(400).json({ error: "No transcript available to generate scenes from" });
    return;
  }

  const rawScenes = await generateSceneBreakdown(text);
  const scenes = rawScenes.map((s) => ({ ...s, status: "pending", imageUrl: null, audioUrl: null }));

  await db.update(jobsTable).set({ scenes }).where(eq(jobsTable.id, params.data.id));

  res.json(GenerateScenesResponse.parse({ success: true }));
});

router.post("/jobs/:id/scenes/:sceneId/generate-image", async (req, res): Promise<void> => {
  const params = GenerateSceneImageParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [job] = await db.select().from(jobsTable).where(eq(jobsTable.id, params.data.id));
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  const scenes = (job.scenes as any[]) ?? [];
  const sceneIdx = scenes.findIndex((s: any) => s.id === params.data.sceneId);
  if (sceneIdx === -1) {
    res.status(404).json({ error: "Scene not found" });
    return;
  }

  const scene = scenes[sceneIdx];
  scenes[sceneIdx] = { ...scene, status: "generating_image" };
  await db.update(jobsTable).set({ scenes }).where(eq(jobsTable.id, params.data.id));

  try {
    const base64 = await generateSceneImageBase64(scene.imagePrompt);
    const imageFileName = `${params.data.id}-${params.data.sceneId}.jpg`;
    const imagePath = path.join(generatedDir, imageFileName);

    const fs = await import("fs");
    fs.default.mkdirSync(generatedDir, { recursive: true });
    fs.default.writeFileSync(imagePath, Buffer.from(base64, "base64"));

    const imageUrl = `/api/generated/${imageFileName}`;
    scenes[sceneIdx] = { ...scene, status: "completed", imageUrl };
    await db.update(jobsTable).set({ scenes }).where(eq(jobsTable.id, params.data.id));

    res.json(GenerateSceneImageResponse.parse({ success: true }));
  } catch (err) {
    scenes[sceneIdx] = { ...scene, status: "error" };
    await db.update(jobsTable).set({ scenes }).where(eq(jobsTable.id, params.data.id));
    throw err;
  }
});

router.post("/jobs/:id/scenes/:sceneId/update", async (req, res): Promise<void> => {
  const params = UpdateSceneParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const body = UpdateSceneBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [job] = await db.select().from(jobsTable).where(eq(jobsTable.id, params.data.id));
  if (!job) {
    res.status(404).json({ error: "Job not found" });
    return;
  }

  const scenes = (job.scenes as any[]) ?? [];
  const sceneIdx = scenes.findIndex((s: any) => s.id === params.data.sceneId);
  if (sceneIdx === -1) {
    res.status(404).json({ error: "Scene not found" });
    return;
  }

  const updates: any = {};
  if (body.data.audioUrl != null) updates.audioUrl = body.data.audioUrl;
  if (body.data.imageUrl != null) updates.imageUrl = body.data.imageUrl;
  if (body.data.status != null) updates.status = body.data.status;

  scenes[sceneIdx] = { ...scenes[sceneIdx], ...updates };
  await db.update(jobsTable).set({ scenes }).where(eq(jobsTable.id, params.data.id));

  res.json(UpdateSceneResponse.parse({ success: true }));
});

export default router;
