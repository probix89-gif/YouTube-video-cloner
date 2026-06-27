import { pgTable, text, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const settingsTable = pgTable("settings", {
  id: integer("id").primaryKey().default(1),
  openaiKey: text("openai_key").notNull().default(""),
  geminiKey: text("gemini_key").notNull().default(""),
  elevenlabsKey: text("elevenlabs_key").notNull().default(""),
  voiceProvider: text("voice_provider").notNull().default("gemini"),
  selectedVoice: text("selected_voice").notNull().default("Kore"),
  voiceSpeed: text("voice_speed").notNull().default("1.0"),
  voicePitch: text("voice_pitch").notNull().default("0"),
});

export const insertSettingsSchema = createInsertSchema(settingsTable);
export type InsertSettings = z.infer<typeof insertSettingsSchema>;
export type Settings = typeof settingsTable.$inferSelect;
