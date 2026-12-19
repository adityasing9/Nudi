import { useEffect, useState } from "react";
import { BookOpen, History, Languages } from "lucide-react";
import { CaptionModal } from "./components/CaptionModal";
import { InterpreterView } from "./components/InterpreterView";
import { OfflineBanner } from "./components/OfflineBanner";
import { PhrasebookView } from "./components/PhrasebookView";
import { PWAInstallButton } from "./components/PWAInstallButton";
import { TranscriptView } from "./components/TranscriptView";
import { useLiveTranslator } from "./hooks/useLiveTranslator";
import type { KannadaScriptMode } from "./lib/transliterate";
import type { ActiveTab, FullscreenCardData } from "./types";

const THEME_KEY = "nudi_theme_v1";
const SCRIPT_KEY = "nudi_kannada_script_v1";

function getInitialScriptMode(): KannadaScriptMode {
  try {
    const saved = localStorage.getItem(SCRIPT_KEY);
    if (saved === "devanagari") {
      return "devanagari";
    }
  } catch {
    // Ignore storage errors
  }
  return "latin";
}

function getInitialTheme(): boolean {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "dark") return true;
    if (saved === "light") return false;
  } catch {
    // Ignore storage errors
  }
  return false;
}

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: "interpreter", label: "Interpreter" },
  { id: "transcript", label: "Transcript" },
  { id: "phrasebook", label: "Phrasebook" },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("interpreter");
  const [isDark, setIsDark] = useState<boolean>(getInitialTheme);
  const [kannadaScript, setKannadaScript] = useState<KannadaScriptMode>(
    getInitialScriptMode
  );
  const [cardData, setCardData] = useState<FullscreenCardData | null>(null);

  const translator = useLiveTranslator();
  const isLive = translator.status === "connected";
  const isConnecting = translator.status === "connecting";

  useEffect(() => {
    try {
      localStorage.setItem(SCRIPT_KEY, kannadaScript);
    } catch {
      // Ignore storage errors
    }
  }, [kannadaScript]);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  const handleHeaderAction = () => {
    if (isLive || isConnecting) {
      translator.stop();
    } else {
      setActiveTab("interpreter");
      void translator.start();
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F8] dark:bg-[#0D1116] text-[#11161C] dark:text-[#EEF1F4]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 h-14 sm:h-16 border-b border-[#E4E7EB] dark:border-[#242C36] bg-[#FFFFFF]/90 dark:bg-[#0D1116]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single wordmark text element */}
          <button
            type="button"
            onClick={() => setActiveTab("interpreter")}
            className="text-xl font-bold tracking-tight text-[#11161C] dark:text-[#EEF1F4] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Nudi
          </button>

          {/* Zone 2: Clean single-line navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? "text-[#11161C] dark:text-[#EEF1F4]"
                      : "text-[#6B7280] dark:text-[#8A94A0] hover:text-[#11161C] dark:hover:text-[#EEF1F4]"
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute left-0 right-0 -bottom-[1px] h-[2px] bg-[#0F6A63] dark:bg-[#49B8AE]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action button */}
          <button
            type="button"
            onClick={handleHeaderAction}
            className={`min-h-[40px] px-4 py-2 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isLive || isConnecting
                ? "bg-[#C93B2B] hover:bg-[#B03123] text-white"
                : "bg-[#11161C] dark:bg-[#EEF1F4] text-white dark:text-[#0D1116] hover:bg-[#232C36] dark:hover:bg-[#DCE2E8]"
            }`}
          >
            {isLive ? "Stop Listening" : isConnecting ? "Connecting..." : "Start Listening"}
          </button>
        </div>
      </header>

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-24 md:pb-8">
        <OfflineBanner />

        {activeTab === "interpreter" && (
          <InterpreterView
            sourceLang={translator.sourceLang}
            targetLang={translator.targetLang}
            voiceName={translator.voiceName}
            audioPlayback={translator.audioPlayback}
            kannadaScript={kannadaScript}
            status={translator.status}
            errorMessage={translator.errorMessage}
            sessionSeconds={translator.sessionSeconds}
            liveSourceText={translator.liveSourceText}
            interimSourceText={translator.interimSourceText}
            liveTargetText={translator.liveTargetText}
            showingPreviousTurn={translator.showingPreviousTurn}
            detectedInputLang={translator.detectedInputLang}
            micSilentWarning={translator.micSilentWarning}
            inputLevel={translator.inputLevel}
            outputLevel={translator.outputLevel}
            sessionTurns={translator.sessionTurns}
            isDark={isDark}
            onToggleTheme={() => setIsDark((prev) => !prev)}
            onSourceLangChange={translator.setSourceLang}
            onTargetLangChange={translator.setTargetLang}
            onSwapLanguages={translator.swapLanguages}
            onVoiceChange={translator.setVoiceName}
            onKannadaScriptChange={setKannadaScript}
            onToggleAudioPlayback={translator.toggleAudioPlayback}
            onStart={() => void translator.start()}
            onStop={translator.stop}
            onClearStage={translator.clearStage}
            onOpenCard={setCardData}
          />
        )}

        {activeTab === "transcript" && (
          <TranscriptView
            turns={translator.turns}
            kannadaScript={kannadaScript}
            onKannadaScriptChange={setKannadaScript}
            onDeleteTurn={translator.deleteTurn}
            onClearAll={translator.clearAllTurns}
            onOpenCard={setCardData}
            onGoToInterpreter={() => setActiveTab("interpreter")}
          />
        )}

        {activeTab === "phrasebook" && (
          <PhrasebookView
            kannadaScript={kannadaScript}
            onKannadaScriptChange={setKannadaScript}
            onOpenCard={setCardData}
          />
        )}
      </main>

      {/* Quiet Footer with PWA Install Action */}
      <footer className="hidden md:block border-t border-[#E4E7EB] dark:border-[#242C36] py-5">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <p className="text-xs text-[#6B7280] dark:text-[#8A94A0]">
            Nudi · Saved transcripts and Kannada phrasebook work offline once loaded
          </p>
          <PWAInstallButton />
        </div>
      </footer>

      {/* Mobile Install Action (inline above bottom tab bar when installable) */}
      <div className="md:hidden px-4 pb-20 flex justify-center empty:hidden">
        <PWAInstallButton />
      </div>

      {/* Compact Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 border-t border-[#E4E7EB] dark:border-[#242C36] bg-[#FFFFFF]/95 dark:bg-[#0D1116]/95 backdrop-blur-md grid grid-cols-3"
      >
        {(
          [
            { id: "interpreter", label: "Interpreter", Icon: Languages },
            { id: "transcript", label: "Transcript", Icon: History },
            { id: "phrasebook", label: "Phrasebook", Icon: BookOpen },
          ] as const
        ).map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                active
                  ? "text-[#0F6A63] dark:text-[#49B8AE]"
                  : "text-[#6B7280] dark:text-[#8A94A0]"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Fullscreen High-Contrast Caption Modal */}
      <CaptionModal data={cardData} onClose={() => setCardData(null)} />
    </div>
  );
}
