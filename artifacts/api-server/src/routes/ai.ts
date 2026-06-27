import { Router, type IRouter } from "express";
import path from "path";
import { randomUUID } from "crypto";
import {
  ProcessTranscriptBody,
  ProcessTranscriptResponse,
  GenerateSpeechBody,
  GenerateSpeechResponse,
} from "@workspace/api-zod";
import { processTranscriptWithAI, generateTTS } from "../lib/gemini";
import { db, jobsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "../lib/logger";

const router: IRouter = Router();

const workspaceRoot = process.cwd().endsWith(path.join("artifacts", "api-server"))
  ? path.resolve(process.cwd(), "../..")
  : process.cwd();

const generatedDir = path.resolve(workspaceRoot, "artifacts/api-server/generated");

router.post("/ai/process-transcript", async (req, res): Promise<void> => {
  const parsed = ProcessTranscriptBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { action, text, customPrompt, targetLanguage } = parsed.data;

  const result = await processTranscriptWithAI(text, action, { customPrompt: customPrompt ?? undefined, targetLanguage: targetLanguage ?? undefined });

  res.json(ProcessTranscriptResponse.parse({ success: true, result }));
});

router.post("/ai/tts", async (req, res): Promise<void> => {
  const parsed = GenerateSpeechBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { text, voiceName = "Kore", jobId } = parsed.data;

  const fileName = `tts-${jobId ?? randomUUID()}-${Date.now()}.wav`;
  const outputPath = path.join(generatedDir, fileName);

  await generateTTS(text, voiceName, outputPath);

  const audioUrl = `/api/generated/${fileName}`;

  if (jobId) {
    try {
      await db.update(jobsTable).set({ audioUrl }).where(eq(jobsTable.id, jobId));
    } catch (err) {
      logger.warn({ err, jobId }, "Could not update job audioUrl");
    }
  }

  res.json(GenerateSpeechResponse.parse({ success: true, audioUrl }));
});

export default router;
