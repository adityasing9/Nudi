# Nudi — Live Travel Interpreter

Real-time two-way travel interpreter with live speech translation, natural audio playback, side-by-side captions, an offline Kannada phrasebook, and a saved local transcript.

**Live demo:** https://nudi-delta.vercel.app

## Features

- **Real-time two-way voice translation:** Streams 16 kHz PCM microphone audio over WebSockets to Gemini (`gemini-4-live-translate`) and plays back translated 24 kHz audio with live side-by-side source and target captions across **22 languages** (Kannada, English, Hindi, Tamil, Telugu, Malayalam, Marathi, Bengali, Gujarati, Nepali, Maithili, Spanish, French, German, Italian, Portuguese, Japanese, Korean, Mandarin, Arabic, Thai, and Vietnamese).
- **Kannada script toggle:** Switch Kannada captions, transcripts, and phrases between **Roman (English letters)** and **Devanagari (`देवनागरी`)** using an offline character transliterator (`src/lib/transliterate.ts`).
- **Flexible audio controls:** Toggle between spoken audio playback and silent text-only mode, and choose **Mirror speaker** or preset voices (`Kore`, `Zephyr`, `Puck`, `Charon`, `Fenrir`, `Aoede`).
- **Long-session resilience:** Built for continuous conversations with 25s server-side WebSocket ping/pong heartbeats, Gemini `goAway` handling, make-before-break socket rotation ahead of serverless timeouts, exponential-backoff auto-reconnect, Screen Wake Lock while listening, and `visibilitychange` / `online` recovery.
- **Full-screen caption card:** Display any live translation, saved turn, or phrasebook entry in large high-contrast type to show directly to the other speaker.
- **Kannada phrasebook & quick translate:** Includes **20 curated offline travel phrases** across 5 categories (`Greetings`, `Transit & Auto`, `Dining`, `Shopping`, `Help`) with search and copy, plus a typed phrase translator (`POST /api/translate` via `gemini-helium`).
- **Local transcript & export:** Automatically saves completed turns in `localStorage` (up to 200 turns) with search, Kannada ↔ English direction filtering, copy, delete, and `.txt` export.
- **Offline-capable PWA & theming:** Installable progressive web app (`vite-plugin-pwa`) with Workbox precaching, offline status banner, iOS Add-to-Home-Screen instructions, and light/dark mode.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS 4, Lucide Icons, `vite-plugin-pwa`
- **Backend / Realtime:** Express 4, `ws`, `@google/genai`, Node.js HTTP/WebSocket server (`server.ts`) and Vercel Fluid Compute Functions (`api/`)
- **Models:** `gemini-4-live-translate` (Live API `v1beta`) and `gemini-helium` (typed translation)

## Run Locally

**Prerequisites:** Node.js `>= 22.18.0` (required for `npm start`, which executes `server.ts` directly via Node type-stripping; `npm run dev` uses `tsx`)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy [.env.example](.env.example) to `.env` and set your Gemini API key (the server reads `.env` via `dotenv/config`):
   ```bash
   cp .env.example .env
   ```
   ```env
   GEMINI_API_KEY="your_gemini_api_key"
   ```
3. Start the dev server (Express + Vite middleware + WebSocket endpoint on `http://localhost:3000`):
   ```bash
   npm run dev
   ```

To run the production build locally:

```bash
npm run build
NODE_ENV=production npm start
```

On Windows PowerShell:

```powershell
npm run build
$env:NODE_ENV="production"; npm start
```

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start development server (`tsx server.ts`) with Vite middleware |
| `npm run start` | Run production server (`node server.ts`, serves `dist/` when `NODE_ENV=production`) |
| `npm run build` | Build production frontend and PWA service worker into `dist/` |
| `npm run preview` | Preview built static frontend (`vite preview`) |
| `npm run lint` | Type-check the project (`tsc --noEmit`) |
| `npm run clean` | Remove `dist` and `server.js` |

## API & WebSocket Endpoints

Shared server logic lives in [server/liveTranslate.ts](server/liveTranslate.ts) and is used by both the local Express server ([server.ts](server.ts)) and the Vercel Functions (`api/`):

- `GET /api/health` — Returns `{ "ok": true }`.
- `POST /api/translate` — Translates typed text (max 600 chars) between allowlisted language names and returns `{ translation, transliteration }`. Rejects unsupported language names (`400`) and malformed model JSON (`502`).
- `WS /api/live-translate` — Bidirectional WebSocket bridge to `gemini-4-live-translate` (`maxPayload: 256 KiB`, audio chunk cap `128 KiB`). Sends RFC 6455 `ping` frames every 25s and emits `{ type: "rotate" }` on Gemini `goAway` or ahead of serverless `maxDuration`. Plain HTTP requests return `426`. (The local `server.ts` server also accepts `/ws/live-translate`.)

## Deploy on Vercel

The repository is configured via [vercel.json](vercel.json) for **Vercel Functions on Fluid Compute** with native WebSockets:

- `framework`: `vite` (`npm run build` → `dist/`)
- `fluid`: `true`
- `functions`: `api/live-translate.ts` configured with `maxDuration: 300` (Hobby plan maximum)
- `rewrites`: SPA fallback to `/index.html` excluding `/api` and `/ws`

Steps:

1. Import this repository into Vercel (or link with `vercel link`).
2. Add `GEMINI_API_KEY` as a **Secret** environment variable for Production (and Preview if needed).
3. Deploy — `api/live-translate.ts` proactively triggers a make-before-break rotation at `255s` (4m 15s) so continuous conversations continue past Vercel Hobby's 300s function limit without dropping the microphone or resetting the session timer.

## Project Structure

```text
api/
  health.ts             # Vercel Function: GET /api/health
  live-translate.ts     # Vercel Function: WS /api/live-translate (255s rotation)
  translate.ts          # Vercel Function: POST /api/translate
server/
  liveTranslate.ts      # Shared Gemini Live & translation logic + heartbeat
server.ts               # Local Express + Vite/static + WebSocket server
src/
  components/           # Interpreter, Transcript, Phrasebook, CaptionModal, PWA UI
  data/phrases.ts       # Curated offline Kannada travel phrases
  hooks/                # useLiveTranslator, useOnlineStatus, usePWAInstall
  lib/                  # audio (16k/24k PCM), languages, transliterate (KN → Roman/Devanagari)
  App.tsx               # App shell, navigation, theme & script state
  types.ts              # Shared TypeScript interfaces
vercel.json             # Fluid Compute, maxDuration, and SPA routing config
vite.config.ts          # Vite, Tailwind, and Workbox PWA configuration
```

## Privacy & Notes

- `GEMINI_API_KEY` is used strictly server-side and is never sent to the browser.
- Transcripts and user preferences (language pair, voice, script mode, theme) are stored locally in the browser's `localStorage`; clearing browser data removes them.
- Live speech and quick text translation require an internet connection. Saved transcripts, the curated phrasebook, full-screen cards, and Roman/Devanagari script switching work offline once loaded.
- Originally scaffolded in [Google AI Studio](https://ai.studio/apps/c96e4c55-4aca-42ae-9fdf-1251b3eb7b97).
