# DubAI — Vocal Synth Suite

YouTube-to-AI-Speech converter: paste a YouTube URL, get a transcript, edit it with AI, generate speech, and create video slideshows with AI images.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm --filter @workspace/dubai run dev` — run the frontend (port 23424)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string, `GEMINI_API_KEY` — Google Gemini API key

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + Tailwind v4 + shadcn/ui (artifacts/dubai)
- API: Express 5 (artifacts/api-server, port 8080)
- DB: PostgreSQL + Drizzle ORM
- AI: Google Gemini 2.5 Flash (transcription, AI copilot, TTS, image gen)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth for API contract)
- `lib/db/src/schema/jobs.ts` — jobs table (id, name, type, url, status, progress, transcript, scenes as jsonb, audioUrl, etc.)
- `lib/db/src/schema/settings.ts` — settings table (id=1 singleton, API keys, voice defaults)
- `artifacts/api-server/src/routes/` — jobs.ts, settings.ts, ai.ts, health.ts
- `artifacts/api-server/src/lib/gemini.ts` — Gemini AI: transcription, AI copilot, TTS (WAV generation), scene breakdown, image gen
- `artifacts/api-server/generated/` — runtime directory for generated audio (WAV) and scene images (JPEG)
- `artifacts/dubai/src/pages/` — dashboard.tsx, new-job.tsx, settings.tsx, job/transcript.tsx, job/audio.tsx, job/video.tsx
- `artifacts/dubai/src/App.tsx` — main layout with sidebar navigation

## Architecture decisions

- Settings stored as a single-row table (id=1) in PostgreSQL — getOrCreate pattern on every read
- Job scenes stored as JSONB column in the jobs table (no separate scenes table)
- Audio files generated as WAV (PCM header added manually) and served statically from `artifacts/api-server/generated/`
- Scene images generated via Imagen 3 and saved as JPEG in the same `generated/` directory
- TTS uses `gemini-2.5-flash-preview-tts` model with `responseModalities: ["AUDIO"]`
- voice/speed/pitch stored as TEXT in DB (parseFloat on read)
- Frontend dark mode: `document.documentElement.classList.add("dark")` in main.tsx (Tailwind v4 `@apply dark` doesn't work in CSS)
- Static files served at `/api/generated/*` route (Express static middleware added before router)

## Product

- Dashboard: job list with status, stats cards (total/completed/failed)
- New Job: YouTube URL or upload type job creation
- Transcript Editor: view/edit transcript, AI copilot (summarize/translate/rewrite/correct/custom)
- Audio Output: voice provider/voice/speed/pitch controls, TTS generation, audio playback
- Video Generator: AI-generated scenes with image generation per scene
- Settings: API keys (Gemini/OpenAI/ElevenLabs), voice defaults

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- After adding new DB schema files, run `pnpm run typecheck:libs` before leaf artifact checks (stale declarations)
- Tailwind v4 does not support `@apply dark` in CSS — use `document.documentElement.classList.add("dark")` in JS
- Gemini TTS returns raw PCM; must manually prepend a WAV header (24kHz, mono, 16-bit)
- `gemini-3.5-flash` is invalid — use `gemini-2.5-flash`
- OpenAPI body schemas must be entity-named (not operation-named like `CreateJobResponse`) to avoid TS2308 collision
- `artifacts/dubai` workflow is named `artifacts/dubai: web` (not the artifact title)

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
