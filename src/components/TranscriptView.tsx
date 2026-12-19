import { useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  Maximize2,
  Search,
  Trash2,
} from "lucide-react";
import { getLanguage } from "../lib/languages";
import {
  formatKannadaText,
  hasKannadaChars,
  type KannadaScriptMode,
} from "../lib/transliterate";
import type { FullscreenCardData, TranscriptTurn } from "../types";
import { ScriptToggle } from "./ScriptToggle";

interface TranscriptViewProps {
  turns: TranscriptTurn[];
  kannadaScript: KannadaScriptMode;
  onKannadaScriptChange: (mode: KannadaScriptMode) => void;
  onDeleteTurn: (id: string) => void;
  onClearAll: () => void;
  onOpenCard: (data: FullscreenCardData) => void;
  onGoToInterpreter: () => void;
}

function getFontClass(isKannada: boolean, mode: KannadaScriptMode): string {
  if (!isKannada) return "";
  return mode === "devanagari" ? "font-[var(--font-devanagari)]" : "";
}

export function TranscriptView({
  turns,
  kannadaScript,
  onKannadaScriptChange,
  onDeleteTurn,
  onClearAll,
  onOpenCard,
  onGoToInterpreter,
}: TranscriptViewProps) {
  const [query, setQuery] = useState("");
  const [directionFilter, setDirectionFilter] = useState<"all" | "kn-en" | "en-kn">("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const hasAnyKannada = useMemo(
    () =>
      turns.some(
        (t) =>
          t.sourceLang === "kn" ||
          t.targetLang === "kn" ||
          hasKannadaChars(t.sourceText) ||
          hasKannadaChars(t.targetText)
      ),
    [turns]
  );

  const filteredTurns = useMemo(() => {
    const q = query.trim().toLowerCase();
    return turns.filter((turn) => {
      if (
        directionFilter === "kn-en" &&
        !(turn.sourceLang === "kn" && turn.targetLang === "en")
      ) {
        return false;
      }
      if (
        directionFilter === "en-kn" &&
        !(turn.sourceLang === "en" && turn.targetLang === "kn")
      ) {
        return false;
      }
      if (!q) return true;
      const dispSrc = formatKannadaText(turn.sourceText, kannadaScript).toLowerCase();
      const dispTgt = formatKannadaText(turn.targetText, kannadaScript).toLowerCase();
      return (
        dispSrc.includes(q) ||
        dispTgt.includes(q) ||
        turn.sourceText.toLowerCase().includes(q) ||
        turn.targetText.toLowerCase().includes(q)
      );
    });
  }, [turns, query, directionFilter, kannadaScript]);

  const handleCopy = async (turn: TranscriptTurn) => {
    const src = getLanguage(turn.sourceLang);
    const tgt = getLanguage(turn.targetLang);
    const dispSrc = formatKannadaText(turn.sourceText, kannadaScript);
    const dispTgt = formatKannadaText(turn.targetText, kannadaScript);
    const text = `${src.name}: ${dispSrc}\n${tgt.name}: ${dispTgt}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(turn.id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleExportTxt = () => {
    if (filteredTurns.length === 0) return;
    const lines = filteredTurns
      .slice()
      .reverse()
      .map((turn) => {
        const dt = new Date(turn.timestamp).toLocaleString();
        const src = getLanguage(turn.sourceLang).name;
        const tgt = getLanguage(turn.targetLang).name;
        const dispSrc = formatKannadaText(turn.sourceText, kannadaScript);
        const dispTgt = formatKannadaText(turn.targetText, kannadaScript);
        return `[${dt}] ${src} -> ${tgt}\n${src}: ${dispSrc}\n${tgt}: ${dispTgt}\n`;
      });
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `nudi-transcript-${new Date().toISOString().slice(0, 10)}.txt`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#E4E7EB] dark:border-[#242C36]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#11161C] dark:text-[#EEF1F4]">
            Saved transcript
          </h1>
          <p className="text-sm text-[#6B7280] dark:text-[#8A94A0] mt-1">
            Stored locally on this device ·{" "}
            <span className="font-mono tabular-nums">{turns.length}</span>{" "}
            {turns.length === 1 ? "turn" : "turns"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {hasAnyKannada && (
            <ScriptToggle
              value={kannadaScript}
              onChange={onKannadaScriptChange}
              compact
            />
          )}

          <button
            type="button"
            onClick={handleExportTxt}
            disabled={filteredTurns.length === 0}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-[#E4E7EB] dark:border-[#242C36] bg-[#FFFFFF] dark:bg-[#141A21] text-sm font-medium text-[#11161C] dark:text-[#EEF1F4] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2630] disabled:opacity-40 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Export</span>
          </button>

          {confirmClear ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                }}
                className="min-h-[44px] px-4 py-2 rounded-lg bg-[#C93B2B] text-white text-sm font-medium hover:bg-[#B03123] transition-colors whitespace-nowrap cursor-pointer"
              >
                Confirm clear
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[44px] px-3 py-2 rounded-lg border border-[#E4E7EB] dark:border-[#242C36] text-sm font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2630] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              disabled={turns.length === 0}
              className="min-h-[44px] px-4 py-2 rounded-lg border border-[#E4E7EB] dark:border-[#242C36] bg-[#FFFFFF] dark:bg-[#141A21] text-sm font-medium text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#C93B2B] dark:hover:text-[#F87171] disabled:opacity-40 transition-colors flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Clear all</span>
            </button>
          )}
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#6B7280] dark:text-[#8A94A0] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Search transcript"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search spoken or translated text"
            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-lg bg-[#FFFFFF] dark:bg-[#141A21] border border-[#E4E7EB] dark:border-[#242C36] text-sm text-[#11161C] dark:text-[#EEF1F4] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#0F6A63]/30 focus:border-[#0F6A63]"
          />
        </div>

        <div className="inline-flex items-center p-1 rounded-lg bg-[#EBEEF0] dark:bg-[#182028] self-start">
          {(
            [
              { id: "all", label: "All" },
              { id: "kn-en", label: "Kannada → English" },
              { id: "en-kn", label: "English → Kannada" },
            ] as const
          ).map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setDirectionFilter(option.id)}
              className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                directionFilter === option.id
                  ? "bg-[#FFFFFF] dark:bg-[#0D1116] text-[#11161C] dark:text-[#EEF1F4] shadow-sm"
                  : "text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#11161C] dark:hover:text-[#EEF1F4]"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State or Transcript Table */}
      {turns.length === 0 ? (
        <div className="rounded-2xl border border-[#E4E7EB] dark:border-[#242C36] bg-[#FFFFFF] dark:bg-[#141A21] px-6 py-16 text-center">
          <p className="text-lg font-semibold text-[#11161C] dark:text-[#EEF1F4]">
            No conversations saved yet
          </p>
          <p className="text-sm text-[#6B7280] dark:text-[#8A94A0] mt-2 max-w-md mx-auto">
            Spoken phrases and live translations automatically appear here after each turn completes.
          </p>
          <button
            type="button"
            onClick={onGoToInterpreter}
            className="mt-6 min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0F6A63] hover:bg-[#0B5650] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Open interpreter
          </button>
        </div>
      ) : filteredTurns.length === 0 ? (
        <div className="rounded-2xl border border-[#E4E7EB] dark:border-[#242C36] bg-[#FFFFFF] dark:bg-[#141A21] px-6 py-12 text-center">
          <p className="text-base font-medium text-[#11161C] dark:text-[#EEF1F4]">
            No matching turns found
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setDirectionFilter("all");
            }}
            className="mt-3 text-sm font-medium text-[#0F6A63] dark:text-[#65CFC5] hover:underline cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="rounded-2xl border border-[#E4E7EB] dark:border-[#242C36] bg-[#FFFFFF] dark:bg-[#141A21] divide-y divide-[#EEF0F2] dark:divide-[#1F2731]">
          {filteredTurns.map((turn) => {
            const src = getLanguage(turn.sourceLang);
            const tgt = getLanguage(turn.targetLang);
            const dispSrc = formatKannadaText(turn.sourceText, kannadaScript);
            const dispTgt = formatKannadaText(turn.targetText, kannadaScript);
            const formattedDate = new Date(turn.timestamp).toLocaleString([], {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            });
            return (
              <div key={turn.id} className="p-5 flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-[#6B7280] dark:text-[#8A94A0]">
                    <span className="font-mono tabular-nums">{formattedDate}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {src.name} → {tgt.name}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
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
                      aria-label="Show full-screen card"
                      className="min-h-[36px] min-w-[36px] rounded-md text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#11161C] dark:hover:text-[#EEF1F4] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2630] flex items-center justify-center cursor-pointer"
                    >
                      <Maximize2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(turn)}
                      aria-label="Copy turn"
                      className="min-h-[36px] min-w-[36px] rounded-md text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#11161C] dark:hover:text-[#EEF1F4] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2630] flex items-center justify-center cursor-pointer"
                    >
                      {copiedId === turn.id ? (
                        <Check className="w-4 h-4 text-[#0F6A63]" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteTurn(turn.id)}
                      aria-label="Delete turn"
                      className="min-h-[36px] min-w-[36px] rounded-md text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#C93B2B] dark:hover:text-[#F87171] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2630] flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <p
                    className={`text-base leading-relaxed text-[#374151] dark:text-[#CBD5E1] ${getFontClass(
                      Boolean(src.isKannada),
                      kannadaScript
                    )}`}
                  >
                    {dispSrc || "—"}
                  </p>
                  <p
                    className={`text-base leading-relaxed font-medium text-[#0B3D38] dark:text-[#D5F0EC] ${getFontClass(
                      Boolean(tgt.isKannada),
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
      )}
    </div>
  );
}
