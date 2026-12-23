import { GoogleGenAI, Modality } from "@google/genai";
import type { LiveServerMessage } from "@google/genai";
import type { WebSocket } from "ws";

export const ALLOWED_VOICES = new Set([
  "Kore",
  "Zephyr",
  "Puck",
  "Charon",
  "Fenrir",
  "Aoede",
  "Leda",
  "Orus",
]);

export const LANG_NAMES: Record<string, { name: string; scriptHint?: string }> = {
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

let cachedKey: string | undefined;
let cachedAi: GoogleGenAI | null = null;
let cachedLiveAi: GoogleGenAI | null = null;

function getAiClients() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!cachedAi || !cachedLiveAi || cachedKey !== apiKey) {
    cachedKey = apiKey;
    cachedAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
    // Live API (BidiGenerateContent) requires v1beta
    cachedLiveAi = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return { ai: cachedAi, liveAi: cachedLiveAi };
}

type ActiveSession = Awaited<
  ReturnType<ReturnType<typeof getAiClients>["liveAi"]["live"]["connect"]>
>;

function sendJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === ws.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

export function formatErrorMessage(err: unknown): string {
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

export interface TranslateOutcome {
  status: number;
  body: Record<string, unknown>;
}

export async function translatePhrase(body: unknown): Promise<TranslateOutcome> {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return {
        status: 503,
        body: {
          error: "API key is not configured. Please set GEMINI_API_KEY.",
        },
      };
    }

    const input = (body && typeof body === "object" ? body : {}) as {
      text?: unknown;
      sourceLang?: unknown;
      targetLang?: unknown;
    };

    const rawText = typeof input.text === "string" ? input.text.trim() : "";
    const rawSourceLang =
      typeof input.sourceLang === "string" ? input.sourceLang.trim() : "Kannada";
    const rawTargetLang =
      typeof input.targetLang === "string" ? input.targetLang.trim() : "English";

    const sourceLang = ALLOWED_LANG_NAMES.get(rawSourceLang.toLowerCase());
    const targetLang = ALLOWED_LANG_NAMES.get(rawTargetLang.toLowerCase());

    if (!sourceLang || !targetLang) {
      return {
        status: 400,
        body: { error: "Unsupported source or target language." },
      };
    }

    if (!rawText) {
      return {
        status: 400,
        body: { error: "Please enter text to translate." },
      };
    }
    if (rawText.length > 600) {
      return {
        status: 400,
        body: { error: "Text must be 600 characters or fewer." },
      };
    }

    const { ai } = getAiClients();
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
              description:
                "Easy-to-read Latin pronunciation guide, or empty string if target uses Latin script.",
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
      return {
        status: 502,
        body: { error: "Invalid translation response. Please try again." },
      };
    }

    if (!parsed.translation) {
      return {
        status: 502,
        body: { error: "No translation returned. Please try again." },
      };
    }

    return {
      status: 200,
      body: {
        translation: parsed.translation,
        transliteration: parsed.transliteration || "",
      },
    };
  } catch (err) {
    console.error("[/api/translate] error:", err);
    return {
      status: 500,
      body: {
        error: formatErrorMessage(err),
      },
    };
  }
}

export interface LiveTranslateSocketOptions {
  /** Proactively ask client to rotate before a serverless maxDuration cutoff. */
  maxSessionMs?: number;
  /** Interval for RFC 6455 WebSocket ping/pong heartbeat. */
  heartbeatMs?: number;
}

const DEFAULT_HEARTBEAT_MS = 25_000;

export function attachLiveTranslateSocket(
  clientWs: WebSocket,
  options: LiveTranslateSocketOptions = {}
) {
  let activeSession: ActiveSession | null = null;
  let activeToken = 0;
  let isClosing = false;
  let sessionReady = false;
  let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
  let rotateTimer: ReturnType<typeof setTimeout> | null = null;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  let missedPongs = 0;

  const clearFallbackTimer = () => {
    if (fallbackTimer !== null) {
      clearTimeout(fallbackTimer);
      fallbackTimer = null;
    }
  };

  const cleanupSocketTimers = () => {
    clearFallbackTimer();
    if (rotateTimer !== null) {
      clearTimeout(rotateTimer);
      rotateTimer = null;
    }
    if (heartbeatTimer !== null) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  };

  const heartbeatMs = options.heartbeatMs ?? DEFAULT_HEARTBEAT_MS;
  clientWs.on("pong", () => {
    missedPongs = 0;
  });
  heartbeatTimer = setInterval(() => {
    if (isClosing || clientWs.readyState !== clientWs.OPEN) {
      cleanupSocketTimers();
      return;
    }
    if (missedPongs >= 2) {
      isClosing = true;
      cleanupSocketTimers();
      closeActiveSession();
      clientWs.terminate();
      return;
    }
    missedPongs += 1;
    try {
      clientWs.ping();
    } catch {
      // Ignore ping failures on closing sockets
    }
  }, heartbeatMs);

  if (options.maxSessionMs && options.maxSessionMs > 0) {
    rotateTimer = setTimeout(() => {
      if (isClosing || clientWs.readyState !== clientWs.OPEN) return;
      sendJson(clientWs, {
        type: "rotate",
        reason: "Refreshing live connection before timeout.",
      });
    }, options.maxSessionMs);
  }

  const closeActiveSession = () => {
    activeToken += 1;
    sessionReady = false;
    clearFallbackTimer();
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
        message: "API key is not configured. Please set GEMINI_API_KEY.",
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
      const { liveAi } = getAiClients();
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

            if (message.goAway) {
              sendJson(clientWs, {
                type: "rotate",
                reason: "Refreshing Gemini Live session.",
              });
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
      fallbackTimer = setTimeout(() => {
        fallbackTimer = null;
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
    cleanupSocketTimers();
    closeActiveSession();
  });

  clientWs.on("error", () => {
    isClosing = true;
    cleanupSocketTimers();
    closeActiveSession();
  });
}
