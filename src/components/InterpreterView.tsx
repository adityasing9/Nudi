import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeftRight,
  Check,
  Copy,
  Maximize2,
  Mic,
  MicOff,
  Moon,
  RotateCcw,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { SUPPORTED_LANGUAGES, VOICE_OPTIONS, getLanguage } from "../lib/languages";
import {
  formatKannadaText,
  type KannadaScriptMode,
} from "../lib/transliterate";
import type { ConnectionStatus, FullscreenCardData, TranscriptTurn } from "../types";
import { AudioMeter } from "./AudioMeter";
import { ScriptToggle } from "./ScriptToggle";

interface InterpreterViewProps {
  sourceLang: string;
  targetLang: string;
  voiceName: string;
  audioPlayback: boolean;
  kannadaScript: KannadaScriptMode;
  status: ConnectionStatus;
  errorMessage: string | null;
  sessionSeconds: number;
  liveSourceText: string;
  interimSourceText: string;
  liveTargetText: string;
  showingPreviousTurn: boolean;
  detectedInputLang: string | null;
  micSilentWarning: boolean;
  inputLevel: number;
  outputLevel: number;
  sessionTurns: TranscriptTurn[];
  isDark: boolean;
  onToggleTheme: () => void;
  onSourceLangChange: (code: string) => void;
  onTargetLangChange: (code: string) => void;
  onSwapLanguages: (startIfIdle?: boolean) => void;
  onVoiceChange: (voice: string) => void;
  onKannadaScriptChange: (mode: KannadaScriptMode) => void;
  onToggleAudioPlayback: () => void;
  onStart: () => void;
  onStop: () => void;
  onClearStage: () => void;
  onOpenCard: (data: FullscreenCardData) => void;
}

function formatTimer(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getScriptFontClass(isKannadaLang: boolean, mode: KannadaScriptMode): string {
  if (!isKannadaLang) return "";
  return mode === "devanagari" ? "font-[var(--font-devanagari)]" : "";
}

export function InterpreterView({
  sourceLang,
  targetLang,
  voiceName,
  audioPlayback,
  kannadaScript,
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
  sessionTurns,
  isDark,
  onToggleTheme,
  onSourceLangChange,
  onTargetLangChange,
  onSwapLanguages,
  onVoiceChange,
  onKannadaScriptChange,
  onToggleAudioPlayback,
  onStart,
  onStop,
  onClearStage,
  onOpenCard,
}: InterpreterViewProps) {
  const [copiedSide, setCopiedSide] = useState<"source" | "target" | null>(null);
  const [dismissedError, setDismissedError] = useState<string | null>(null);

  useEffect(() => {
    setDismissedError(null);
  }, [errorMessage]);

  const src = getLanguage(sourceLang);
  const tgt = getLanguage(targetLang);
  const involvesKannada = src.isKannada || tgt.isKannada;

  const isLive = status === "connected";
  const isConnecting = status === "connecting";
  const visibleError = errorMessage && errorMessage !== dismissedError ? errorMessage : null;

  const latestCompleted = sessionTurns[0] ?? null;

  const rawSourceDisplay = liveSourceText || interimSourceText || "";
  const formattedLiveSource = formatKannadaText(liveSourceText, kannadaScript);
  const formattedInterimSource = formatKannadaText(interimSourceText, kannadaScript);
  const formattedSourceDisplay = formattedLiveSource || formattedInterimSource || "";
  const formattedLiveTarget = formatKannadaText(liveTargetText, kannadaScript);

  const scriptLabel = kannadaScript === "devanagari" ? "Devanagari" : "English letters";

  const copyText = async (text: string, side: "source" | "target") => {
    if (!text.trim()) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSide(side);
      window.setTimeout(() => setCopiedSide(null), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleOpenLatestCard = () => {
    const rawPrimary = liveTargetText || latestCompleted?.targetText;
    const rawSecondary = rawSourceDisplay || latestCompleted?.sourceText;
    if (!rawPrimary) return;

    const primaryLangCode = liveTargetText
      ? targetLang
      : latestCompleted?.targetLang ?? targetLang;
    const secondaryLangCode = rawSourceDisplay
      ? sourceLang
      : latestCompleted?.sourceLang ?? sourceLang;

    onOpenCard({
      primaryText: formatKannadaText(rawPrimary, kannadaScript),
      secondaryText: rawSecondary
        ? formatKannadaText(rawSecondary, kannadaScript)
        : undefined,
      primaryLangCode,
      secondaryLangCode,
      label: "Live translation",
    });
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Compact Session & Language Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-[#E4E7EB] dark:border-[#242C36]">
        {/* Language Pair Picker */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-3">
          <div className="flex-1 sm:flex-none min-w-[155px]">
            <label htmlFor="source-lang" className="sr-only">
              Source language
            </label>
            <select
              id="source-lang"
              value={sourceLang}
              onChange={(e) => onSourceLangChange(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg bg-[#FFFFFF] dark:bg-[#141A21] border border-[#E4E7EB] dark:border-[#242C36] text-sm font-medium text-[#11161C] dark:text-[#EEF1F4] focus:outline-none focus:ring-2 focus:ring-[#0F6A63]/30 focus:border-[#0F6A63] transition-colors cursor-pointer"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name}
                  {lang.nativeName !== lang.name ? ` · ${lang.nativeName}` : ""}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => onSwapLanguages(false)}
            aria-label={`Swap languages (${tgt.name} to ${src.name})`}
            title="Swap languages"
            className="min-h-[44px] min-w-[44px] rounded-lg border border-[#E4E7EB] dark:border-[#242C36] bg-[#FFFFFF] dark:bg-[#141A21] text-[#374151] dark:text-[#CBD5E1] hover:text-[#0F6A63] dark:hover:text-[#49B8AE] hover:border-[#0F6A63]/40 transition-colors flex items-center justify-center shrink-0 cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>

          <div className="flex-1 sm:flex-none min-w-[155px]">
            <label htmlFor="target-lang" className="sr-only">
              Target language
            </label>
            <select
              id="target-lang"
              value={targetLang}
              onChange={(e) => onTargetLangChange(e.target.value)}
              className="w-full min-h-[44px] px-3.5 py-2 rounded-lg bg-[#FFFFFF] dark:bg-[#141A21] border border-[#E4E7EB] dark:border-[#242C36] text-sm font-medium text-[#11161C] dark:text-[#EEF1F4] focus:outline-none focus:ring-2 focus:ring-[#0F6A63]/30 focus:border-[#0F6A63] transition-colors cursor-pointer"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name}
                  {lang.nativeName !== lang.name ? ` · ${lang.nativeName}` : ""}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Script, Audio, Voice & Theme Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {involvesKannada && (
            <ScriptToggle
              value={kannadaScript}
              onChange={onKannadaScriptChange}
            />
          )}

          <button
            type="button"
            onClick={onToggleAudioPlayback}
            className={`min-h-[44px] px-3.5 py-2 rounded-lg border text-sm font-medium transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
              audioPlayback
                ? "bg-[#F0F6F5] dark:bg-[#102020] border-[#0F6A63]/30 text-[#0F6A63] dark:text-[#65CFC5]"
                : "bg-[#FFFFFF] dark:bg-[#141A21] border-[#E4E7EB] dark:border-[#242C36] text-[#4B5563] dark:text-[#9CA3AF]"
            }`}
          >
            {audioPlayback ? (
              <Volume2 className="w-4 h-4 shrink-0" />
            ) : (
              <VolumeX className="w-4 h-4 shrink-0" />
            )}
            <span>{audioPlayback ? "Audio playback" : "Text only"}</span>
          </button>

          <label htmlFor="voice-select" className="sr-only">
            Translation voice
          </label>
          <select
            id="voice-select"
            value={voiceName}
            onChange={(e) => onVoiceChange(e.target.value)}
            disabled={!audioPlayback}
            className="min-h-[44px] px-3 py-2 rounded-lg bg-[#FFFFFF] dark:bg-[#141A21] border border-[#E4E7EB] dark:border-[#242C36] text-sm font-medium text-[#11161C] dark:text-[#EEF1F4] disabled:opacity-50 focus:outline-none focus:ring-2 focus:ring-[#0F6A63]/30 focus:border-[#0F6A63] transition-colors cursor-pointer"
          >
            {VOICE_OPTIONS.map((voice) => (
              <option key={voice.id} value={voice.id}>
                Voice: {voice.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
            title={isDark ? "Light mode" : "Dark mode"}
            className="min-h-[44px] min-w-[44px] rounded-lg border border-[#E4E7EB] dark:border-[#242C36] bg-[#FFFFFF] dark:bg-[#141A21] text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#11161C] dark:hover:text-[#EEF1F4] transition-colors flex items-center justify-center shrink-0 cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Inline Error Banner */}
      {visibleError && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 px-4 py-3 rounded-xl bg-[#FEF2F2] dark:bg-[#2A1414] border border-[#FECACA] dark:border-[#5C2222] text-sm text-[#991B1B] dark:text-[#FCA5A5]"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{visibleError}</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                setDismissedError(null);
                onStart();
              }}
              className="px-2.5 py-1 rounded-md text-xs font-medium hover:bg-[#FEE2E2] dark:hover:bg-[#3F1B1B] transition-colors flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
            <button
              type="button"
              onClick={() => setDismissedError(errorMessage)}
              aria-label="Dismiss error"
              className="p-1 rounded-md hover:bg-[#FEE2E2] dark:hover:bg-[#3F1B1B] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Side-by-Side Live Captions Stage */}
      <section
        aria-label="Live side-by-side captions"
        className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-5 items-stretch"
      >
        {/* Left Pane: Listening / Source Language */}
        <article className="flex flex-col min-h-[240px] sm:min-h-[300px] lg:min-h-[380px] rounded-2xl bg-[#FFFFFF] dark:bg-[#141A21] border border-[#E4E7EB] dark:border-[#242C36] overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#F1F3F5] dark:border-[#1E2630]">
            <div className="flex items-center gap-2 text-sm text-[#4B5563] dark:text-[#9CA3AF] min-w-0">
              <span className="font-semibold text-[#11161C] dark:text-[#EEF1F4] whitespace-nowrap">
                {src.name}
              </span>
              {src.isKannada ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{scriptLabel}</span>
                </>
              ) : null}
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">
                {isLive
                  ? showingPreviousTurn
                    ? "Listening"
                    : "Speaking"
                  : isConnecting
                  ? "Connecting"
                  : showingPreviousTurn
                  ? "Last spoken"
                  : "Heard"}
              </span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <AudioMeter level={inputLevel} active={isLive} tone="crimson" />
              <button
                type="button"
                onClick={() => copyText(formattedSourceDisplay, "source")}
                disabled={!formattedSourceDisplay}
                aria-label={`Copy ${src.name} caption`}
                className="min-h-[36px] min-w-[36px] rounded-md text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#11161C] dark:hover:text-[#EEF1F4] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2630] disabled:opacity-35 transition-colors flex items-center justify-center cursor-pointer"
              >
                {copiedSide === "source" ? (
                  <Check className="w-4 h-4 text-[#0F6A63]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div className="flex-1 p-5 sm:p-7 flex flex-col justify-between gap-6">
            {formattedSourceDisplay ? (
              <div className="space-y-2">
                {formattedLiveSource && (
                  <p
                    className={`text-2xl sm:text-[28px] lg:text-[32px] font-medium leading-[1.5] text-[#11161C] dark:text-[#EEF1F4] ${getScriptFontClass(
                      Boolean(src.isKannada),
                      kannadaScript
                    )}`}
                  >
                    {formattedLiveSource}
                  </p>
                )}
                {formattedInterimSource && (
                  <p
                    className={`text-xl sm:text-2xl leading-[1.5] text-[#6B7280] dark:text-[#8A94A0] ${getScriptFontClass(
                      Boolean(src.isKannada),
                      kannadaScript
                    )}`}
                  >
                    {formattedInterimSource}
                  </p>
                )}
              </div>
            ) : isLive ? (
              <div className="my-auto py-8">
                <p className="text-lg sm:text-xl text-[#6B7280] dark:text-[#8A94A0]">
                  Listening for {src.name} speech...
                </p>
                <p className="text-sm text-[#9CA3AF] dark:text-[#6B7280] mt-1.5">
                  {src.isKannada
                    ? `Live ${src.name} captions will display in ${scriptLabel.toLowerCase()}.`
                    : "Speak naturally near the microphone. Live captions appear here as you speak."}
                </p>
              </div>
            ) : (
              <div className="my-auto py-8">
                <p className="text-lg sm:text-xl font-medium text-[#374151] dark:text-[#CBD5E1]">
                  Ready to listen in {src.name}
                </p>
                <p className="text-sm text-[#6B7280] dark:text-[#8A94A0] mt-2 max-w-md leading-relaxed">
                  {src.isKannada
                    ? "Switch Kannada display above between English letters and Devanagari anytime."
                    : `Start listening to transcribe spoken ${src.name} on the left and translate it into live ${tgt.name} text on the right.`}
                </p>
              </div>
            )}

            <div className="text-xs text-[#6B7280] dark:text-[#8A94A0] flex items-center gap-2">
              {isLive ? (
                <>
                  <span className="inline-block w-2 h-2 rounded-full bg-[#C93B2B] animate-pulse" />
                  <span>
                    {micSilentWarning
                      ? "No sound detected yet — check microphone input"
                      : detectedInputLang && detectedInputLang !== sourceLang
                      ? `Hearing ${getLanguage(detectedInputLang).name}`
                      : "Microphone active"}
                  </span>
                </>
              ) : (
                <span>16 kHz live speech input</span>
              )}
            </div>
          </div>
        </article>

        {/* Right Pane: Translated / Target Language */}
        <article className="flex flex-col min-h-[240px] sm:min-h-[300px] lg:min-h-[380px] rounded-2xl bg-[#F0F6F5] dark:bg-[#102020] border border-[#D4E3E1] dark:border-[#1E3635] overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-[#DCEAE8] dark:border-[#192F2E]">
            <div className="flex items-center gap-2 text-sm text-[#2D5551] dark:text-[#8CC6BF] min-w-0">
              <span className="font-semibold text-[#0B3D38] dark:text-[#D9F2EE] whitespace-nowrap">
                {tgt.name} translation
              </span>
              {tgt.isKannada ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{scriptLabel}</span>
                </>
              ) : null}
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">
                {outputLevel > 0.05
                  ? "Speaking"
                  : showingPreviousTurn
                  ? "Last result"
                  : "Live"}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <AudioMeter level={outputLevel} active={isLive && audioPlayback} tone="accent" />
              <button
                type="button"
                onClick={handleOpenLatestCard}
                disabled={!formattedLiveTarget && !latestCompleted?.targetText}
                aria-label="Show large translation card"
                title="Show full-screen card"
                className="min-h-[36px] min-w-[36px] rounded-md text-[#3B6B66] dark:text-[#8CC6BF] hover:text-[#0B3D38] dark:hover:text-[#EEF1F4] hover:bg-[#E1EFED] dark:hover:bg-[#1A3332] disabled:opacity-35 transition-colors flex items-center justify-center cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => copyText(formattedLiveTarget, "target")}
                disabled={!formattedLiveTarget}
                aria-label={`Copy ${tgt.name} translation`}
                className="min-h-[36px] min-w-[36px] rounded-md text-[#3B6B66] dark:text-[#8CC6BF] hover:text-[#0B3D38] dark:hover:text-[#EEF1F4] hover:bg-[#E1EFED] dark:hover:bg-[#1A3332] disabled:opacity-35 transition-colors flex items-center justify-center cursor-pointer"
              >
                {copiedSide === "target" ? (
                  <Check className="w-4 h-4 text-[#0F6A63]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div className="flex-1 p-5 sm:p-7 flex flex-col justify-between gap-6">
            {formattedLiveTarget ? (
              <p
                className={`text-2xl sm:text-[28px] lg:text-[32px] font-medium leading-[1.48] text-[#0B3D38] dark:text-[#E2F5F2] ${getScriptFontClass(
                  Boolean(tgt.isKannada),
                  kannadaScript
                )}`}
              >
                {formattedLiveTarget}
              </p>
            ) : isLive && detectedInputLang === targetLang && rawSourceDisplay ? (
              <div className="my-auto py-8 space-y-3">
                <p className="text-lg sm:text-xl font-medium text-[#184E49] dark:text-[#C5E8E3]">
                  Heard {tgt.name} (already the target language)
                </p>
                <p className="text-sm text-[#4A7570] dark:text-[#7FAEA8] max-w-md leading-relaxed">
                  To translate your spoken {tgt.name} into {src.name}, switch direction below.
                </p>
                <button
                  type="button"
                  onClick={() => onSwapLanguages(true)}
                  className="min-h-[42px] px-4 py-2 rounded-lg bg-[#0F6A63] hover:bg-[#0B5650] text-white text-sm font-medium transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <ArrowLeftRight className="w-4 h-4" />
                  <span>Switch to {tgt.name} → {src.name}</span>
                </button>
              </div>
            ) : isLive ? (
              <div className="my-auto py-8">
                <p className="text-lg sm:text-xl text-[#3B6B66] dark:text-[#8CC6BF]">
                  Waiting for {tgt.name} translation...
                </p>
                <p className="text-sm text-[#58837E] dark:text-[#6E9E98] mt-1.5">
                  {audioPlayback
                    ? `Spoken ${tgt.name} audio and captions stream automatically.`
                    : `Text-only mode is active. Live ${tgt.name} captions will appear silently.`}
                </p>
              </div>
            ) : (
              <div className="my-auto py-8">
                <p className="text-lg sm:text-xl font-medium text-[#184E49] dark:text-[#C5E8E3]">
                  Live {tgt.name} captions appear here
                </p>
                <p className="text-sm text-[#4A7570] dark:text-[#7FAEA8] mt-2 max-w-md leading-relaxed">
                  Tap <span className="font-medium">Speak {tgt.name} → {src.name}</span> below anytime to flip direction and speak back.
                </p>
              </div>
            )}

            <div className="text-xs text-[#4A7570] dark:text-[#7FAEA8] flex items-center justify-between gap-3">
              <span>
                {audioPlayback ? "Natural audio playback enabled" : "Silent text-only mode"}
              </span>
              {formattedLiveTarget && (
                <button
                  type="button"
                  onClick={handleOpenLatestCard}
                  className="font-medium text-[#0F6A63] dark:text-[#65CFC5] hover:underline cursor-pointer"
                >
                  Show to speaker
                </button>
              )}
            </div>
          </div>
        </article>
      </section>

      {/* Primary Action Dock */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2.5">
          {isLive || isConnecting ? (
            <button
              type="button"
              onClick={onStop}
              className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#C93B2B] hover:bg-[#B03123] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MicOff className="w-4 h-4" />
              <span>{isConnecting ? "Cancel" : "Stop listening"}</span>
              {isLive && (
                <span className="font-mono tabular-nums text-xs opacity-90 pl-1 border-l border-white/25">
                  {formatTimer(sessionSeconds)}
                </span>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={onStart}
              className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#0F6A63] hover:bg-[#0B5650] text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Mic className="w-4 h-4" />
              <span>Listen · {src.name}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => onSwapLanguages(true)}
            className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#FFFFFF] dark:bg-[#141A21] border border-[#E4E7EB] dark:border-[#242C36] hover:border-[#0F6A63]/50 text-[#11161C] dark:text-[#EEF1F4] text-sm font-medium transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeftRight className="w-4 h-4 text-[#0F6A63] dark:text-[#65CFC5]" />
            <span>Speak {tgt.name} → {src.name}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleOpenLatestCard}
            disabled={!formattedLiveTarget && !latestCompleted?.targetText}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-[#E4E7EB] dark:border-[#242C36] bg-[#FFFFFF] dark:bg-[#141A21] text-sm font-medium text-[#374151] dark:text-[#CBD5E1] hover:text-[#11161C] dark:hover:text-[#EEF1F4] disabled:opacity-40 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Maximize2 className="w-4 h-4" />
            <span>Show card</span>
          </button>

          <button
            type="button"
            onClick={onClearStage}
            disabled={!formattedSourceDisplay && !formattedLiveTarget && sessionTurns.length === 0}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-[#E4E7EB] dark:border-[#242C36] bg-[#FFFFFF] dark:bg-[#141A21] text-sm font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#C93B2B] dark:hover:text-[#F87171] disabled:opacity-40 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Clear</span>
          </button>
        </div>
      </div>

      {/* Synced Recent Turns in This Session */}
      {sessionTurns.length > 0 && (
        <section aria-label="Recent conversation turns" className="pt-4">
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="text-sm font-semibold text-[#11161C] dark:text-[#EEF1F4]">
              Current conversation
            </h2>
            <span className="text-xs font-mono tabular-nums text-[#6B7280] dark:text-[#8A94A0]">
              {sessionTurns.length} {sessionTurns.length === 1 ? "turn" : "turns"}
            </span>
          </div>

          <div className="rounded-xl border border-[#E4E7EB] dark:border-[#242C36] bg-[#FFFFFF] dark:bg-[#141A21] divide-y divide-[#EEF0F2] dark:divide-[#1F2731]">
            {sessionTurns.map((turn) => {
              const turnSrc = getLanguage(turn.sourceLang);
              const turnTgt = getLanguage(turn.targetLang);
              const dispSrc = formatKannadaText(turn.sourceText, kannadaScript);
              const dispTgt = formatKannadaText(turn.targetText, kannadaScript);

              return (
                <div
                  key={turn.id}
                  className="grid grid-cols-1 lg:grid-cols-2 gap-3 lg:gap-6 px-5 py-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-[#6B7280] dark:text-[#8A94A0]">
                      <span className="font-mono tabular-nums">
                        {formatTime(turn.timestamp)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{turnSrc.name}</span>
                    </div>
                    <p
                      className={`text-base leading-relaxed text-[#11161C] dark:text-[#EEF1F4] ${getScriptFontClass(
                        Boolean(turnSrc.isKannada),
                        kannadaScript
                      )}`}
                    >
                      {dispSrc || "—"}
                    </p>
                  </div>

                  <div className="space-y-1 lg:pl-4 lg:border-l lg:border-[#F1F3F5] lg:dark:border-[#1E2630]">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#4A7570] dark:text-[#7FAEA8]">
                      <span>{turnTgt.name}</span>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenCard({
                            primaryText: dispTgt,
                            secondaryText: dispSrc,
                            primaryLangCode: turn.targetLang,
                            secondaryLangCode: turn.sourceLang,
                            label: "Saved turn",
                          })
                        }
                        className="hover:underline font-medium cursor-pointer"
                      >
                        Show card
                      </button>
                    </div>
                    <p
                      className={`text-base leading-relaxed text-[#0B3D38] dark:text-[#D5F0EC] ${getScriptFontClass(
                        Boolean(turnTgt.isKannada),
                        kannadaScript
                      )}`}
                    >
                      {dispTgt || "—"}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
