import { GoogleGenAI } from "@google/genai";
import fs from "fs";
import path from "path";
import { createRequire } from "module";
import { logger } from "./logger";

const require = createRequire(import.meta.url);

function getClient(): GoogleGenAI {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set");
  return new GoogleGenAI({ apiKey: key });
}

interface TranscriptSegment {
  text: string;
  offset: number;
  duration: number;
  lang?: string;
}

async function fetchYouTubeCaptions(url: string): Promise<string> {
  const { fetchTranscript } = require("youtube-transcript");
  // fetchTranscript returns segments in whatever language captions exist
  const segments: TranscriptSegment[] = await fetchTranscript(url);
  // Join all segments into one clean text preserving original language
  const rawText = segments
    .map((s) => s.text.trim())
    .filter(Boolean)
    .join(" ");
  // Decode HTML entities that YouTube encodes in captions
  return rawText
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\s+/g, " ")
    .trim();
}

export async function transcribeFromUrl(url: string): Promise<string> {
  // Strategy 1: Use YouTube's own captions (exact, verbatim, any language)
  try {
    logger.info({ url }, "Fetching YouTube captions");
    const transcript = await fetchYouTubeCaptions(url);
    if (transcript && transcript.length > 20) {
      logger.info({ chars: transcript.length }, "YouTube captions fetched successfully");
      return transcript;
    }
  } catch (err) {
    logger.warn({ err: (err as Error).message }, "YouTube captions not available, falling back to Gemini");
  }

  // Strategy 2: Gemini multimodal — send YouTube URL directly (works for many public videos)
  logger.info({ url }, "Using Gemini multimodal transcription");
  const ai = getClient();
  const result = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `Transcribe EVERY spoken word from this YouTube video EXACTLY as said, in the original language spoken. Do not translate, summarize, paraphrase, or modify anything. Do not add timestamps, speaker labels, or punctuation beyond what was spoken. Output ONLY the raw spoken words:\n\n${url}`,
          },
        ],
      },
    ],
  });
  return result.text ?? "";
}

export async function processTranscriptWithAI(
  text: string,
  action: string,
  options?: { customPrompt?: string; targetLanguage?: string }
): Promise<string> {
  const ai = getClient();

  let prompt = "";
  switch (action) {
    case "summarize":
      prompt = `Summarize the following transcript into a concise paragraph capturing the main points:\n\n${text}`;
      break;
    case "translate":
      const lang = options?.targetLanguage ?? "Spanish";
      prompt = `Translate the following transcript to ${lang}. Return only the translated text:\n\n${text}`;
      break;
    case "rewrite":
      prompt = `Rewrite the following transcript to improve clarity, grammar, and flow while preserving the meaning. Return only the rewritten text:\n\n${text}`;
      break;
    case "correct":
      prompt = `Correct any grammar, spelling, and punctuation errors in the following transcript. Return only the corrected text:\n\n${text}`;
      break;
    case "custom":
      prompt = `${options?.customPrompt ?? "Process the following text:"}\n\n${text}`;
      break;
    default:
      prompt = text;
  }

  const result = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: [{ role: "user", parts: [{ text: prompt }] }],
  });
  return result.text ?? "";
}

export async function generateTTS(
  text: string,
  voiceName: string = "Kore",
  outputPath: string
): Promise<void> {
  const ai = getClient();

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ role: "user", parts: [{ text }] }],
    config: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
    },
  });

  const data = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  if (!data?.data) {
    throw new Error("No audio data returned from Gemini TTS");
  }

  const audioBuffer = Buffer.from(data.data, "base64");

  // Convert raw PCM to WAV
  const sampleRate = 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = audioBuffer.length;
  const wavHeader = Buffer.alloc(44);

  wavHeader.write("RIFF", 0);
  wavHeader.writeUInt32LE(36 + dataSize, 4);
  wavHeader.write("WAVE", 8);
  wavHeader.write("fmt ", 12);
  wavHeader.writeUInt32LE(16, 16);
  wavHeader.writeUInt16LE(1, 20); // PCM
  wavHeader.writeUInt16LE(numChannels, 22);
  wavHeader.writeUInt32LE(sampleRate, 24);
  wavHeader.writeUInt32LE(byteRate, 28);
  wavHeader.writeUInt16LE(blockAlign, 32);
  wavHeader.writeUInt16LE(bitsPerSample, 34);
  wavHeader.write("data", 36);
  wavHeader.writeUInt32LE(dataSize, 40);

  const wavData = Buffer.concat([wavHeader, audioBuffer]);

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, wavData);
  logger.info({ outputPath }, "WAV file written");
}

export async function generateSceneBreakdown(transcript: string): Promise<Array<{
  id: string;
  text: string;
  imagePrompt: string;
}>> {
  const ai = getClient();

  const prompt = `Break the following transcript into 4-8 scenes for a video slideshow. For each scene, provide:
1. A short excerpt from the transcript (1-3 sentences) that belongs to that scene
2. A detailed image generation prompt describing a visual scene that matches the content

Return a JSON array with this structure:
[
  {
    "text": "transcript excerpt",
    "imagePrompt": "detailed visual description for image generation"
  }
]

Transcript:
${transcript}

Return only valid JSON, no markdown, no code blocks.`;

  const result = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: [{ role: "user", parts: [{ text: prompt }] }],
  });

  const raw = result.text ?? "[]";
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```\s*$/i, "").trim();

  const parsed = JSON.parse(cleaned) as Array<{ text: string; imagePrompt: string }>;
  return parsed.map((scene, i) => ({
    id: `scene-${Date.now()}-${i}`,
    text: scene.text,
    imagePrompt: scene.imagePrompt,
  }));
}

export async function generateSceneImageBase64(prompt: string): Promise<string> {
  const ai = getClient();

  const response = await ai.models.generateImages({
    model: "imagen-3.0-generate-002",
    prompt,
    config: { numberOfImages: 1, outputMimeType: "image/jpeg" },
  });

  const imageData = response.generatedImages?.[0]?.image?.imageBytes;
  if (!imageData) throw new Error("No image data returned");

  return imageData;
}
