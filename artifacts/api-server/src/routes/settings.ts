import { Router, type IRouter } from "express";
import { db, settingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { GetSettingsResponse, SaveSettingsBody, SaveSettingsResponse } from "@workspace/api-zod";

const router: IRouter = Router();

async function getOrCreateSettings() {
  const rows = await db.select().from(settingsTable).where(eq(settingsTable.id, 1));
  if (rows.length > 0) return rows[0];
  const [created] = await db.insert(settingsTable).values({ id: 1 }).returning();
  return created;
}

router.get("/settings", async (req, res): Promise<void> => {
  const settings = await getOrCreateSettings();
  res.json(GetSettingsResponse.parse({
    openaiKey: settings.openaiKey,
    geminiKey: settings.geminiKey,
    elevenlabsKey: settings.elevenlabsKey,
    voiceProvider: settings.voiceProvider,
    selectedVoice: settings.selectedVoice,
    voiceSpeed: parseFloat(settings.voiceSpeed),
    voicePitch: parseFloat(settings.voicePitch),
  }));
});

router.post("/settings", async (req, res): Promise<void> => {
  const parsed = SaveSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const update: Record<string, string> = {};
  if (parsed.data.openaiKey != null) update.openaiKey = parsed.data.openaiKey;
  if (parsed.data.geminiKey != null) update.geminiKey = parsed.data.geminiKey;
  if (parsed.data.elevenlabsKey != null) update.elevenlabsKey = parsed.data.elevenlabsKey;
  if (parsed.data.voiceProvider != null) update.voiceProvider = parsed.data.voiceProvider;
  if (parsed.data.selectedVoice != null) update.selectedVoice = parsed.data.selectedVoice;
  if (parsed.data.voiceSpeed != null) update.voiceSpeed = String(parsed.data.voiceSpeed);
  if (parsed.data.voicePitch != null) update.voicePitch = String(parsed.data.voicePitch);

  await getOrCreateSettings();
  await db.update(settingsTable).set(update).where(eq(settingsTable.id, 1));

  res.json(SaveSettingsResponse.parse({ success: true }));
});

export default router;
