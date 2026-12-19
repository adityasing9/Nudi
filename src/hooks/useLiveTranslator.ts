import { useCallback, useEffect, useRef, useState } from "react";
import {
  PcmAudioPlayer,
  computeRms,
  createSafeAudioContext,
  downsampleTo16k,
  floatTo16BitPcmBase64,
} from "../lib/audio";
import type { ConnectionStatus, TranscriptTurn } from "../types";

const STORAGE_KEY = "nudi_transcript_turns_v1";
const PREFS_KEY = "nudi_interpreter_prefs_v1";

// gemini-4-live-translate streams continuously and does not emit turnComplete,
// so commit the active utterance to history after a natural pause in text chunks.
// The stage keeps showing the latest text until a new utterance starts.
const PAUSE_COMMIT_MS = 2600;

interface SavedPrefs {
  sourceLang: string;
  targetLang: string;
  voiceName: string;
  audioPlayback: boolean;
}

function loadSavedTurns(): TranscriptTurn[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as TranscriptTurn[];
    return Array.isArray(parsed) ? parsed.slice(0, 200) : [];
  } catch {
    return [];
  }
}

function loadSavedPrefs(): SavedPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) {
      return {
        sourceLang: "kn",
        targetLang: "en",
        voiceName: "mirror",
        audioPlayback: true,
      };
    }
    const parsed = JSON.parse(raw) as Partial<SavedPrefs>;
    return {
      sourceLang: typeof parsed.sourceLang === "string" ? parsed.sourceLang : "kn",
      targetLang: typeof parsed.targetLang === "string" ? parsed.targetLang : "en",
      voiceName: typeof parsed.voiceName === "string" ? parsed.voiceName : "mirror",
      audioPlayback:
        typeof parsed.audioPlayback === "boolean" ? parsed.audioPlayback : true,
    };
  } catch {
    return {
      sourceLang: "kn",
      targetLang: "en",
      voiceName: "mirror",
      audioPlayback: true,
    };
  }
}

function appendTranscriptDelta(current: string, incoming: string): string {
  if (!incoming) return current;
  if (!current) return incoming.trimStart();

  const trimmedIncoming = incoming.trim();
  if (!trimmedIncoming) return current;

  const isPunctuationOnly = /^[.,!?;:)\]]+$/.test(trimmedIncoming);
  if (isPunctuationOnly) {
    return `${current.trimEnd()}${trimmedIncoming}`;
  }

  return `${current.trimEnd()} ${trimmedIncoming}`;
}

export function useLiveTranslator() {
  const initialPrefs = useRef<SavedPrefs>(loadSavedPrefs());
  const initialTurns = useRef<TranscriptTurn[]>(loadSavedTurns());

  const [sourceLang, setSourceLangState] = useState<string>(initialPrefs.current.sourceLang);
  const [targetLang, setTargetLangState] = useState<string>(initialPrefs.current.targetLang);
  const [voiceName, setVoiceNameState] = useState<string>(initialPrefs.current.voiceName);
  const [audioPlayback, setAudioPlaybackState] = useState<boolean>(
    initialPrefs.current.audioPlayback
  );

  const [status, setStatus] = useState<ConnectionStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [sessionSeconds, setSessionSeconds] = useState<number>(0);

  // Keep the most recent utterance visible on the main stage instead of blanking out
  const [liveSourceText, setLiveSourceText] = useState<string>(
    initialTurns.current[0]?.sourceText ?? ""
  );
  const [interimSourceText, setInterimSourceText] = useState<string>("");
  const [liveTargetText, setLiveTargetText] = useState<string>(
    initialTurns.current[0]?.targetText ?? ""
  );
  const [showingPreviousTurn, setShowingPreviousTurn] = useState<boolean>(
    Boolean(initialTurns.current[0])
  );
  const [detectedInputLang, setDetectedInputLang] = useState<string | null>(null);
  const [micSilentWarning, setMicSilentWarning] = useState<boolean>(false);

  const [inputLevel, setInputLevel] = useState<number>(0);
  const [outputLevel, setOutputLevel] = useState<number>(0);

  const [turns, setTurns] = useState<TranscriptTurn[]>(initialTurns.current);
  const [sessionTurnIds, setSessionTurnIds] = useState<string[]>([]);

  // Refs for callbacks to avoid stale closures
  const wsRef = useRef<WebSocket | null>(null);
  const statusRef = useRef<ConnectionStatus>("idle");
  const sourceLangRef = useRef<string>(sourceLang);
  const targetLangRef = useRef<string>(targetLang);
  const voiceNameRef = useRef<string>(voiceName);
  const audioPlaybackRef = useRef<boolean>(audioPlayback);

  const inputAudioCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const playerRef = useRef<PcmAudioPlayer | null>(null);

  const activeSourceBufRef = useRef<string>("");
  const activeTargetBufRef = useRef<string>("");
  const sourceNeedsResetRef = useRef<boolean>(Boolean(initialTurns.current[0]));
  const targetNeedsResetRef = useRef<boolean>(Boolean(initialTurns.current[0]));
  const pauseCommitTimerRef = useRef<number | null>(null);
  const outputDecayTimerRef = useRef<number | null>(null);
  const lastMeterUpdateRef = useRef<number>(0);
  const lastNonSilentAtRef = useRef<number>(0);
  const lastOutputMeterUpdateRef = useRef<number>(0);
  const manualStopRef = useRef<boolean>(false);
  const connectAttemptRef = useRef<number>(0);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    sourceLangRef.current = sourceLang;
  }, [sourceLang]);

  useEffect(() => {
    targetLangRef.current = targetLang;
  }, [targetLang]);

  useEffect(() => {
    voiceNameRef.current = voiceName;
  }, [voiceName]);

  useEffect(() => {
    audioPlaybackRef.current = audioPlayback;
    playerRef.current?.setMuted(!audioPlayback);
  }, [audioPlayback]);

  useEffect(() => {
    try {
      const prefs: SavedPrefs = {
        sourceLang,
        targetLang,
        voiceName,
        audioPlayback,
      };
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota errors
    }
  }, [sourceLang, targetLang, voiceName, audioPlayback]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(turns));
    } catch {
      // Ignore storage quota errors
    }
  }, [turns]);

  useEffect(() => {
    if (status !== "connected") {
      setSessionSeconds(0);
      setMicSilentWarning(false);
      return;
    }
    lastNonSilentAtRef.current = Date.now();
    const interval = window.setInterval(() => {
      setSessionSeconds((s) => s + 1);
      const silentForMs = Date.now() - lastNonSilentAtRef.current;
      setMicSilentWarning(silentForMs > 8000);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [status]);

  const clearPauseTimer = useCallback(() => {
    if (pauseCommitTimerRef.current !== null) {
      window.clearTimeout(pauseCommitTimerRef.current);
      pauseCommitTimerRef.current = null;
    }
  }, []);

  const commitLiveTurn = useCallback(() => {
    clearPauseTimer();
    const src = activeSourceBufRef.current.trim();
    const tgt = activeTargetBufRef.current.trim();
    if (!src && !tgt) return;

    const newTurn: TranscriptTurn = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      timestamp: Date.now(),
      sourceLang: sourceLangRef.current,
      targetLang: targetLangRef.current,
      sourceText: src,
      targetText: tgt,
    };

    // Save turn to history AND keep the text visible on the main stage
    // until a new utterance begins streaming.
    activeSourceBufRef.current = "";
    activeTargetBufRef.current = "";
    sourceNeedsResetRef.current = true;
    targetNeedsResetRef.current = true;
    setInterimSourceText("");
    setShowingPreviousTurn(true);

    setTurns((prev) => [newTurn, ...prev].slice(0, 200));
    setSessionTurnIds((prev) => [newTurn.id, ...prev].slice(0, 40));
  }, [clearPauseTimer]);

  const schedulePauseCommit = useCallback(() => {
    clearPauseTimer();
    pauseCommitTimerRef.current = window.setTimeout(() => {
      commitLiveTurn();
    }, PAUSE_COMMIT_MS);
  }, [clearPauseTimer, commitLiveTurn]);

  const stopMicCapture = useCallback(() => {
    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      try {
        processorRef.current.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      processorRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      sourceNodeRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((track) => track.stop());
      micStreamRef.current = null;
    }
    if (inputAudioCtxRef.current && inputAudioCtxRef.current.state !== "closed") {
      void inputAudioCtxRef.current.close();
      inputAudioCtxRef.current = null;
    }
    setInputLevel(0);
    setMicSilentWarning(false);
  }, []);

  const stop = useCallback(() => {
    manualStopRef.current = true;
    connectAttemptRef.current += 1;
    if (outputDecayTimerRef.current) {
      window.clearTimeout(outputDecayTimerRef.current);
      outputDecayTimerRef.current = null;
    }
    commitLiveTurn();
    stopMicCapture();
    playerRef.current?.interrupt();
    setOutputLevel(0);

    const ws = wsRef.current;
    wsRef.current = null;
    if (ws) {
      try {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "stop" }));
        }
        ws.close();
      } catch {
        // Ignore close errors
      }
    }
    setStatus("idle");
    setErrorMessage(null);
  }, [commitLiveTurn, stopMicCapture]);

  const startMicCapture = useCallback(async () => {
    if (micStreamRef.current && inputAudioCtxRef.current && processorRef.current) {
      if (inputAudioCtxRef.current.state === "suspended") {
        await inputAudioCtxRef.current.resume();
      }
      return;
    }

    stopMicCapture();

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    try {
      const ctx = createSafeAudioContext(16000);
      if (ctx.state === "suspended") {
        await ctx.resume();
      }

      const source = ctx.createMediaStreamSource(stream);
      const bufferSize = ctx.sampleRate > 24000 ? 4096 : 2048;
      const processor = ctx.createScriptProcessor(bufferSize, 1, 1);

      processor.onaudioprocess = (event) => {
        const channelData = event.inputBuffer.getChannelData(0);
        // Zero output buffer so mic audio is never echoed to speakers
        const outputData = event.outputBuffer.getChannelData(0);
        outputData.fill(0);

        const rms = computeRms(channelData);
        if (rms > 0.018) {
          lastNonSilentAtRef.current = Date.now();
        }

        const now = performance.now();
        if (now - lastMeterUpdateRef.current > 90) {
          lastMeterUpdateRef.current = now;
          setInputLevel(rms);
        }

        const ws = wsRef.current;
        if (!ws || ws.readyState !== WebSocket.OPEN) return;
        if (statusRef.current !== "connected") return;

        const pcm16k =
          ctx.sampleRate === 16000
            ? channelData
            : downsampleTo16k(channelData, ctx.sampleRate);

        const base64 = floatTo16BitPcmBase64(pcm16k);
        ws.send(JSON.stringify({ type: "audio", data: base64 }));
      };

      source.connect(processor);
      processor.connect(ctx.destination);

      micStreamRef.current = stream;
      inputAudioCtxRef.current = ctx;
      sourceNodeRef.current = source;
      processorRef.current = processor;
    } catch (err) {
      stream.getTracks().forEach((track) => track.stop());
      throw err;
    }
  }, [stopMicCapture]);

  const connectAndStart = useCallback(
    async (overrideTarget?: string, overrideVoice?: string, overrideSource?: string) => {
      const source = overrideSource ?? sourceLangRef.current;
      const target = overrideTarget ?? targetLangRef.current;
      const voice = overrideVoice ?? voiceNameRef.current;

      const myAttempt = (connectAttemptRef.current += 1);
      manualStopRef.current = false;
      setErrorMessage(null);
      setDetectedInputLang(null);

      try {
        if (!playerRef.current) {
          playerRef.current = new PcmAudioPlayer();
        }
        playerRef.current.setMuted(!audioPlaybackRef.current);
        playerRef.current.unlock();
      } catch {
        // Non-fatal: captions still work if output AudioContext fails
      }

      try {
        setStatus("connecting");
        await startMicCapture();
      } catch (err) {
        if (connectAttemptRef.current !== myAttempt || manualStopRef.current) {
          return;
        }
        const msg =
          err instanceof Error && err.name === "NotAllowedError"
            ? "Microphone access was denied. Please allow microphone permissions and try again."
            : err instanceof Error && err.name === "NotFoundError"
            ? "No microphone was found on this device."
            : "Could not access the microphone. Please check your device audio settings.";
        setErrorMessage(msg);
        setStatus("error");
        return;
      }

      if (connectAttemptRef.current !== myAttempt || manualStopRef.current) {
        stopMicCapture();
        return;
      }

      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        commitLiveTurn();
        playerRef.current?.interrupt();
        setOutputLevel(0);
        setStatus("connecting");
        wsRef.current.send(
          JSON.stringify({
            type: "start",
            sourceLanguageCode: source,
            targetLanguageCode: target,
            voiceName: voice,
          })
        );
        return;
      }

      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${protocol}//${window.location.host}/api/live-translate`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (wsRef.current !== ws) return;
        ws.send(
          JSON.stringify({
            type: "start",
            sourceLanguageCode: source,
            targetLanguageCode: target,
            voiceName: voice,
          })
        );
      };

      ws.onmessage = (event) => {
        if (wsRef.current !== ws) return;
        let msg: {
          type: string;
          status?: string;
          text?: string;
          languageCode?: string;
          data?: string;
          message?: string;
          reason?: string;
          code?: number;
        };
        try {
          msg = JSON.parse(event.data as string);
        } catch {
          return;
        }

        if (msg.type === "status") {
          if (msg.status === "connecting") {
            setStatus("connecting");
          } else if (msg.status === "connected") {
            setStatus("connected");
            setErrorMessage(null);
          } else if (msg.status === "stopped" || msg.status === "closed") {
            if (!manualStopRef.current && msg.status === "closed") {
              commitLiveTurn();
              stopMicCapture();
              if (msg.code && msg.code !== 1000 && msg.code !== 1001) {
                setErrorMessage(
                  msg.reason || `Live translation disconnected (code ${msg.code}).`
                );
                setStatus("error");
              } else {
                setStatus("idle");
              }
            }
          }
        } else if (msg.type === "interimInputTranscript" && msg.text) {
          if (msg.languageCode) {
            setDetectedInputLang(msg.languageCode);
          }
          setInterimSourceText(msg.text);
        } else if (msg.type === "inputTranscript" && msg.text) {
          setInterimSourceText("");
          if (msg.languageCode) {
            setDetectedInputLang(msg.languageCode);
          }
          if (sourceNeedsResetRef.current) {
            sourceNeedsResetRef.current = false;
            activeSourceBufRef.current = "";
            setShowingPreviousTurn(false);
            // If target hasn't started streaming for this new turn yet, clear the old translation
            if (targetNeedsResetRef.current) {
              setLiveTargetText("");
            }
          }
          activeSourceBufRef.current = appendTranscriptDelta(
            activeSourceBufRef.current,
            msg.text
          );
          setLiveSourceText(activeSourceBufRef.current);
          schedulePauseCommit();
        } else if (msg.type === "outputTranscript" && msg.text) {
          if (targetNeedsResetRef.current) {
            targetNeedsResetRef.current = false;
            activeTargetBufRef.current = "";
            setShowingPreviousTurn(false);
          }
          activeTargetBufRef.current = appendTranscriptDelta(
            activeTargetBufRef.current,
            msg.text
          );
          setLiveTargetText(activeTargetBufRef.current);
          schedulePauseCommit();
        } else if (msg.type === "audio" && msg.data) {
          if (audioPlaybackRef.current) {
            playerRef.current?.enqueue(msg.data, (level) => {
              const now = performance.now();
              if (now - lastOutputMeterUpdateRef.current > 80) {
                lastOutputMeterUpdateRef.current = now;
                setOutputLevel(level);
              }
              if (outputDecayTimerRef.current) {
                window.clearTimeout(outputDecayTimerRef.current);
              }
              outputDecayTimerRef.current = window.setTimeout(() => {
                setOutputLevel(0);
              }, 300);
            });
          }
        } else if (msg.type === "interrupted") {
          if (outputDecayTimerRef.current) {
            window.clearTimeout(outputDecayTimerRef.current);
            outputDecayTimerRef.current = null;
          }
          playerRef.current?.interrupt();
          setOutputLevel(0);
        } else if (msg.type === "turnComplete") {
          commitLiveTurn();
        } else if (msg.type === "error") {
          setErrorMessage(msg.message || "Live translation encountered an error.");
          setStatus("error");
          stopMicCapture();
        }
      };

      ws.onerror = () => {
        if (wsRef.current !== ws) return;
        setErrorMessage("Could not connect to the live translation service.");
        setStatus("error");
        stopMicCapture();
      };

      ws.onclose = () => {
        if (wsRef.current !== ws) return;
        wsRef.current = null;
        if (!manualStopRef.current && statusRef.current !== "error") {
          commitLiveTurn();
          stopMicCapture();
          setStatus("idle");
        }
      };
    },
    [commitLiveTurn, schedulePauseCommit, startMicCapture, stopMicCapture]
  );

  const setSourceLang = useCallback(
    (code: string) => {
      if (code === targetLangRef.current) {
        const prevSrc = sourceLangRef.current;
        setSourceLangState(code);
        setTargetLangState(prevSrc);
        sourceLangRef.current = code;
        targetLangRef.current = prevSrc;
        if (statusRef.current === "connected" || statusRef.current === "connecting") {
          void connectAndStart(prevSrc, undefined, code);
        }
        return;
      }
      setSourceLangState(code);
      sourceLangRef.current = code;
      if (statusRef.current === "connected" || statusRef.current === "connecting") {
        void connectAndStart(targetLangRef.current, undefined, code);
      }
    },
    [connectAndStart]
  );

  const setTargetLang = useCallback(
    (code: string) => {
      if (code === sourceLangRef.current) {
        const prevTgt = targetLangRef.current;
        setSourceLangState(prevTgt);
        setTargetLangState(code);
        sourceLangRef.current = prevTgt;
        targetLangRef.current = code;
        if (statusRef.current === "connected" || statusRef.current === "connecting") {
          void connectAndStart(code, undefined, prevTgt);
        }
      } else {
        setTargetLangState(code);
        targetLangRef.current = code;
        if (statusRef.current === "connected" || statusRef.current === "connecting") {
          void connectAndStart(code, undefined, sourceLangRef.current);
        }
      }
    },
    [connectAndStart]
  );

  const swapLanguages = useCallback(
    (startIfIdle = false) => {
      const nextSource = targetLangRef.current;
      const nextTarget = sourceLangRef.current;
      commitLiveTurn();
      setSourceLangState(nextSource);
      setTargetLangState(nextTarget);
      sourceLangRef.current = nextSource;
      targetLangRef.current = nextTarget;

      if (
        startIfIdle ||
        statusRef.current === "connected" ||
        statusRef.current === "connecting"
      ) {
        void connectAndStart(nextTarget, undefined, nextSource);
      }
    },
    [commitLiveTurn, connectAndStart]
  );

  const setVoiceName = useCallback(
    (nextVoice: string) => {
      setVoiceNameState(nextVoice);
      voiceNameRef.current = nextVoice;
      if (statusRef.current === "connected" || statusRef.current === "connecting") {
        void connectAndStart(targetLangRef.current, nextVoice, sourceLangRef.current);
      }
    },
    [connectAndStart]
  );

  const toggleAudioPlayback = useCallback(() => {
    setAudioPlaybackState((prev) => {
      const next = !prev;
      if (!next) {
        if (outputDecayTimerRef.current) {
          window.clearTimeout(outputDecayTimerRef.current);
          outputDecayTimerRef.current = null;
        }
        playerRef.current?.interrupt();
        setOutputLevel(0);
      } else {
        playerRef.current?.unlock();
      }
      return next;
    });
  }, []);

  const clearStage = useCallback(() => {
    clearPauseTimer();
    activeSourceBufRef.current = "";
    activeTargetBufRef.current = "";
    sourceNeedsResetRef.current = false;
    targetNeedsResetRef.current = false;
    setLiveSourceText("");
    setInterimSourceText("");
    setLiveTargetText("");
    setShowingPreviousTurn(false);
    setDetectedInputLang(null);
    setSessionTurnIds([]);
  }, [clearPauseTimer]);

  const deleteTurn = useCallback((id: string) => {
    setTurns((prev) => prev.filter((t) => t.id !== id));
    setSessionTurnIds((prev) => prev.filter((tid) => tid !== id));
  }, []);

  const clearAllTurns = useCallback(() => {
    setTurns([]);
    setSessionTurnIds([]);
  }, []);

  useEffect(() => {
    return () => {
      connectAttemptRef.current += 1;
      clearPauseTimer();
      if (outputDecayTimerRef.current) {
        window.clearTimeout(outputDecayTimerRef.current);
      }
      stopMicCapture();
      playerRef.current?.dispose();
      const ws = wsRef.current;
      wsRef.current = null;
      if (ws) {
        try {
          ws.close();
        } catch {
          // Ignore close errors
        }
      }
    };
  }, [clearPauseTimer, stopMicCapture]);

  const sessionTurns = sessionTurnIds
    .map((id) => turns.find((t) => t.id === id))
    .filter((t): t is TranscriptTurn => Boolean(t));

  return {
    sourceLang,
    targetLang,
    voiceName,
    audioPlayback,
    status,
    errorMessage,
    sessionSeconds,
    liveSourceText,
    interimSourceText,
    liveTargetText,
    showingPreviousTurn,
    detectedInputLang,
    micSilentWarning,
    inputLevel,
    outputLevel,
    turns,
    sessionTurns,
    setSourceLang,
    setTargetLang,
    swapLanguages,
    setVoiceName,
    toggleAudioPlayback,
    start: () => connectAndStart(),
    stop,
    clearStage,
    deleteTurn,
    clearAllTurns,
  };
}
