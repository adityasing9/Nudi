import "dotenv/config";
import express from "express";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Modality } from "@google/genai";
import type { LiveServerMessage } from "@google/genai";
import { WebSocket, WebSocketServer } from "ws";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

const apiKey = process.env.GEMINI_API_KEY;

const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Live API (BidiGenerateContent) requires v1beta
const liveAi = new GoogleGenAI({
  apiKey,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const ALLOWED_VOICES = new Set([
  "Kore",
  "Zephyr",
  "Puck",
  "Charon",
  "Fenrir",
  "Aoede",
  "Leda",
  "Orus",
]);

const LANG_NAMES: Record<string, { name: string; scriptHint?: string }> = {
  kn: { name: "Kannada", scriptHint: "Kannada script (ಕನ್ನಡ ಲಿಪಿ)" },
  en: { name: "English", scriptHint: "English Latin script" },
  hi: { name: "Hindi", scriptHint: "Devanagari script (हिन्दी)" },
  ta: { name: "Tamil", scriptHint: "Tamil script (தமிழ்)" },
  te: { name: "Telugu", scriptHint: "Telugu script (తెలుగు)" },
  ml: { name: "Malayalam", scriptHint: "Malayalam script (മലയാളം)" },
  mr: { name: "Marathi", scriptHint: "Devanagari script (मराठी)" },
  bn: { name: "Bengali", scriptHint: "Bengali script (বাংলা)" },
  gu: { name: "Gujarati", scriptHint: "Gujarati script (ગુજરાતી)" },
  ne: { name: "Nepali", scriptHint: "Devanagari script (नेपाली)" },
  mai: { name: "Maithili", scriptHint: "Devanagari script (मैथिली)" },
  es: { name: "Spanish" },
  fr: { name: "French" },
  de: { name: "German" },
  it: { name: "Italian" },
  pt: { name: "Portuguese" },
  ja: { name: "Japanese" },
  ko: { name: "Korean" },
  zh: { name: "Mandarin Chinese" },
  ar: { name: "Arabic" },
  th: { name: "Thai" },
  vi: { name: "Vietnamese" },
};

const LANG_CODE_REGEX = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})?$/;

const ALLOWED_LANG_NAMES = new Map<string, string>(
  Object.values(LANG_NAMES).map((meta) => [meta.name.toLowerCase(), meta.name])
);
ALLOWED_LANG_NAMES.set("mandarin", "Mandarin Chinese");

type ClientMessage =
  | {
      type: "start";
      targetLanguageCode: string;
      sourceLanguageCode?: string;
      voiceName?: string;
    }
  | {
      type: "audio";
      data: string;
    }
  | {
      type: "stop";
    };

type ActiveSession = Awaited<ReturnType<typeof liveAi.live.connect>>;

function sendJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function formatErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }
  if (typeof err === "string" && err.trim()) {
    return err;
  }
  return "Live translation connection failed.";
}

function buildTranslationHint(sourceCode: string | undefined, targetCode: string): string {
  const targetMeta = LANG_NAMES[targetCode];
  const targetName = targetMeta?.name ?? targetCode;

  if (sourceCode && LANG_NAMES[sourceCode] && sourceCode !== targetCode) {
    const srcMeta = LANG_NAMES[sourceCode];
    const scriptClause = srcMeta.scriptHint
      ? ` Always transcribe ${srcMeta.name} in ${srcMeta.scriptHint}.`
      : "";
    return `The primary speaker is speaking ${srcMeta.name} (${sourceCode}).${scriptClause} Translate spoken ${srcMeta.name} naturally into ${targetName} (${targetCode}).`;
  }

  return `Translate spoken conversation naturally into ${targetName} (${targetCode}).`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  // Typed phrase translation endpoint for the Phrasebook quick-translate tool
  app.post("/api/translate", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({
          error: "API key is not configured. Please check Settings > Secrets.",
        });
        return;
      }

      const rawText = typeof req.body?.text === "string" ? req.body.text.trim() : "";
      const rawSourceLang =
        typeof req.body?.sourceLang === "string" ? req.body.sourceLang.trim() : "Kannada";
      const rawTargetLang =
        typeof req.body?.targetLang === "string" ? req.body.targetLang.trim() : "English";

      const sourceLang = ALLOWED_LANG_NAMES.get(rawSourceLang.toLowerCase());
      const targetLang = ALLOWED_LANG_NAMES.get(rawTargetLang.toLowerCase());

      if (!sourceLang || !targetLang) {
        res.status(400).json({ error: "Unsupported source or target language." });
        return;
      }

      if (!rawText) {
        res.status(400).json({ error: "Please enter text to translate." });
        return;
      }
      if (rawText.length > 600) {
        res.status(400).json({ error: "Text must be 600 characters or fewer." });
        return;
      }

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction:
          "You are a concise, natural travel interpreter. Translate the user's text faithfully and idiomatically for everyday spoken conversation. Return only the requested JSON.",
        input: `Translate from ${sourceLang} to ${targetLang}. Provide the natural translation and a simple Latin phonetic transliteration (pronunciation guide for non-Latin scripts like Kannada, Hindi, Tamil, Telugu, Malayalam, Japanese, Korean, Arabic, etc.; if target is English, set transliteration to empty string).\n\nText: ${rawText}`,
        store: false,
        generation_config: {
          thinking_level: "minimal",
        },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              translation: {
                type: "string",
                description: "The translated text in the target language script.",
              },
              transliteration: {
                type: "string",
                description: "Easy-to-read Latin pronunciation guide, or empty string if target uses Latin script.",
              },
            },
            required: ["translation", "transliteration"],
          },
        },
      });

      const rawJson = interaction.output_text?.trim() || "{}";
      let parsed: {
        translation?: string;
        transliteration?: string;
      };
      try {
        parsed = JSON.parse(rawJson) as {
          translation?: string;
          transliteration?: string;
        };
      } catch {
        res.status(502).json({ error: "Invalid translation response. Please try again." });
        return;
      }

      if (!parsed.translation) {
        res.status(502).json({ error: "No translation returned. Please try again." });
        return;
      }

      res.json({
        translation: parsed.translation,
        transliteration: parsed.transliteration || "",
      });
    } catch (err) {
      console.error("[/api/translate] error:", err);
      res.status(500).json({
        error: formatErrorMessage(err),
      });
    }
  });

  const server = http.createServer(app);

  if (isProduction) {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (req, res) => {
        if (
          req.path === "/api" ||
          req.path.startsWith("/api/") ||
          req.path.startsWith("/ws/")
        ) {
          res.status(404).json({ error: "Not found" });
          return;
        }
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  } else {
    const { createServer: createViteServer } = await import("vite");
    const hmrEnabled = process.env.DISABLE_HMR !== "true";
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrEnabled ? { server } : false,
        ws: hmrEnabled ? undefined : false,
      },
      appType: "spa",
    });

    if (!hmrEnabled) {
      // Vite 8 in middlewareMode still emits /@vite/client with a WebSocket probe to
      // port 24678 even when hmr: false and ws: false. Disable the HMR socket client
      // while preserving updateStyle/removeStyle/createHotContext for CSS and React.
      app.get("/@vite/client", async (_req, res, next) => {
        try {
          const result = await vite.transformRequest("/@vite/client");
          if (!result?.code) {
            next();
            return;
          }
          const patched = result.code
            .replace(
              /transport\.connect\(createHMRHandler\(handleMessage\)\);?/,
              "/* HMR disabled: skipped transport.connect */"
            )
            .replace(
              /createConnection:\s*\(\)\s*=>\s*new WebSocket\([^)]*\)/g,
              "createConnection: () => ({ readyState: 3, OPEN: 1, addEventListener() {}, removeEventListener() {}, send() {}, close() {} })"
            )
            .replace(
              /send\(data\)\s*\{\s*ws\.send\(JSON\.stringify\(data\)\);\s*\}/,
              "send() {}"
            )
            .replace(
              /else throw new SendBeforeConnectError\("send was called before connect"\);/,
              "else return;"
            )
            .replace(
              /const socket = new WebSocket\(socketUrl, "vite-ping"\);/,
              "return false;"
            );

          res.setHeader("Content-Type", "text/javascript");
          res.setHeader("Cache-Control", "no-store");
          res.send(patched);
        } catch (err) {
          next(err);
        }
      });
    }

    app.use(vite.middlewares);
  }

  // Use noServer mode so non-translation upgrade requests (e.g. Vite) are never destroyed by ws
  const wss = new WebSocketServer({ noServer: true, maxPayload: 256 * 1024 });
  server.on("upgrade", (req, socket, head) => {
    let pathname = "";
    try {
      pathname = new URL(req.url || "/", "http://localhost").pathname;
    } catch {
      return;
    }
    if (pathname !== "/ws/live-translate") {
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit("connection", ws, req);
    });
  });

  wss.on("connection", (clientWs) => {
    let activeSession: ActiveSession | null = null;
    let activeToken = 0;
    let isClosing = false;
    let sessionReady = false;

    const closeActiveSession = () => {
      activeToken += 1;
      sessionReady = false;
      const toClose = activeSession;
      activeSession = null;
      if (toClose) {
        try {
          toClose.close();
        } catch {
          // Ignore errors when closing an already-closed upstream socket
        }
      }
    };

    const startLiveSession = async (
      targetLanguageCode: string,
      sourceLanguageCode?: string,
      voiceName?: string
    ) => {
      closeActiveSession();

      if (!process.env.GEMINI_API_KEY) {
        sendJson(clientWs, {
          type: "error",
          message:
            "API key is not configured. Please check your key in Settings > Secrets.",
        });
        return;
      }

      if (!LANG_CODE_REGEX.test(targetLanguageCode)) {
        sendJson(clientWs, {
          type: "error",
          message: `Unsupported language code: ${targetLanguageCode}`,
        });
        return;
      }

      const safeSourceCode =
        sourceLanguageCode && LANG_CODE_REGEX.test(sourceLanguageCode)
          ? sourceLanguageCode
          : undefined;

      const myToken = activeToken;
      sendJson(clientWs, {
        type: "status",
        status: "connecting",
        targetLanguageCode,
      });

      const usePresetVoice =
        typeof voiceName === "string" && ALLOWED_VOICES.has(voiceName);

      // Brief translation-only instruction anchors script selection (prevents Kannada
      // from being transcribed in Devanagari or Telugu script during auto-detection).
      const systemInstruction = buildTranslationHint(safeSourceCode, targetLanguageCode);

      try {
        const config: Parameters<typeof liveAi.live.connect>[0]["config"] = {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction,
          translationConfig: {
            targetLanguageCode,
            echoTargetLanguage: false,
          },
          ...(usePresetVoice
            ? {
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName },
                  },
                },
              }
            : {}),
        };

        const emitConnected = () => {
          if (myToken !== activeToken || isClosing || sessionReady) return;
          sessionReady = true;
          sendJson(clientWs, {
            type: "status",
            status: "connected",
            targetLanguageCode,
          });
        };

        const session = await liveAi.live.connect({
          model: "gemini-4-live-translate",
          config,
          callbacks: {
            onopen: () => {
              // Wait briefly for setupComplete before marking connected so early PCM isn't dropped
            },
            onmessage: (message: LiveServerMessage) => {
              if (myToken !== activeToken || isClosing) return;

              if (message.setupComplete) {
                emitConnected();
                return;
              }

              const content = message.serverContent;
              if (!content) return;

              if (content.interimInputTranscription?.text) {
                sendJson(clientWs, {
                  type: "interimInputTranscript",
                  text: content.interimInputTranscription.text,
                  languageCode:
                    (content.interimInputTranscription as { languageCode?: string })
                      .languageCode || undefined,
                });
              }

              if (content.inputTranscription?.text) {
                sendJson(clientWs, {
                  type: "inputTranscript",
                  text: content.inputTranscription.text,
                  languageCode:
                    (content.inputTranscription as { languageCode?: string })
                      .languageCode || undefined,
                  finished: Boolean(content.inputTranscription.finished),
                });
              }

              if (content.outputTranscription?.text) {
                sendJson(clientWs, {
                  type: "outputTranscript",
                  text: content.outputTranscription.text,
                  languageCode:
                    (content.outputTranscription as { languageCode?: string })
                      .languageCode || undefined,
                  finished: Boolean(content.outputTranscription.finished),
                });
              }

              for (const part of content.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  sendJson(clientWs, {
                    type: "audio",
                    data: part.inlineData.data,
                    mimeType: part.inlineData.mimeType || "audio/pcm;rate=24000",
                  });
                }
              }

              if (content.interrupted) {
                sendJson(clientWs, { type: "interrupted" });
              }

              if (content.turnComplete) {
                sendJson(clientWs, { type: "turnComplete" });
              }
            },
            onerror: (err) => {
              if (myToken !== activeToken || isClosing) return;
              console.error("[LiveTranslate] upstream error:", err);
              sendJson(clientWs, {
                type: "error",
                message: formatErrorMessage(
                  err instanceof Error ? err : (err as { message?: string })?.message
                ),
              });
            },
            onclose: (evt) => {
              if (myToken !== activeToken || isClosing) return;
              activeSession = null;
              sessionReady = false;
              const code = evt?.code;
              const reason = evt?.reason || "";
              if (code && code !== 1000 && code !== 1001) {
                console.warn("[LiveTranslate] upstream closed:", code, reason);
              }
              sendJson(clientWs, {
                type: "status",
                status: "closed",
                code,
                reason,
              });
            },
          },
        });

        if (myToken !== activeToken || isClosing) {
          try {
            session.close();
          } catch {
            // Ignore cleanup errors
          }
          return;
        }

        activeSession = session;

        // Safety fallback if setupComplete arrived before live.connect returned
        setTimeout(() => {
          if (myToken === activeToken && !isClosing && !sessionReady) {
            emitConnected();
          }
        }, 600);
      } catch (err) {
        if (myToken !== activeToken || isClosing) return;
        console.error("[LiveTranslate] connect failed:", err);
        sendJson(clientWs, {
          type: "error",
          message: formatErrorMessage(err),
        });
        sendJson(clientWs, {
          type: "status",
          status: "stopped",
        });
      }
    };

    clientWs.on("message", (raw) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(raw.toString()) as ClientMessage;
      } catch {
        return;
      }

      if (msg.type === "start") {
        if (typeof msg.targetLanguageCode !== "string") {
          sendJson(clientWs, {
            type: "error",
            message: "Missing target language code.",
          });
          return;
        }
        void startLiveSession(
          msg.targetLanguageCode,
          typeof msg.sourceLanguageCode === "string"
            ? msg.sourceLanguageCode
            : undefined,
          typeof msg.voiceName === "string" ? msg.voiceName : undefined
        );
      } else if (msg.type === "audio") {
        if (
          activeSession &&
          sessionReady &&
          typeof msg.data === "string" &&
          msg.data.length > 0 &&
          msg.data.length <= 128 * 1024
        ) {
          try {
            activeSession.sendRealtimeInput({
              audio: {
                data: msg.data,
                mimeType: "audio/pcm;rate=16000",
              },
            });
          } catch (err) {
            console.error("[LiveTranslate] sendRealtimeInput error:", err);
          }
        }
      } else if (msg.type === "stop") {
        closeActiveSession();
        sendJson(clientWs, { type: "status", status: "stopped" });
      }
    });

    clientWs.on("close", () => {
      isClosing = true;
      closeActiveSession();
    });

    clientWs.on("error", () => {
      isClosing = true;
      closeActiveSession();
    });
  });

  server.listen(PORT, "0.0.0.0", () => {
    console.log(`Nudi server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
