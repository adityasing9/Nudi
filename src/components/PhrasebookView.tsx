import { useMemo, useState } from "react";
import { ArrowLeftRight, Check, Copy, Maximize2, Search } from "lucide-react";
import {
  KANNADA_TRAVEL_PHRASES,
  PHRASE_CATEGORIES,
  type PhraseCategory,
} from "../data/phrases";
import { getLanguage } from "../lib/languages";
import {
  formatKannadaText,
  type KannadaScriptMode,
} from "../lib/transliterate";
import type { FullscreenCardData } from "../types";
import { ScriptToggle } from "./ScriptToggle";

interface PhrasebookViewProps {
  kannadaScript: KannadaScriptMode;
  onKannadaScriptChange: (mode: KannadaScriptMode) => void;
  onOpenCard: (data: FullscreenCardData) => void;
}

export function PhrasebookView({
  kannadaScript,
  onKannadaScriptChange,
  onOpenCard,
}: PhrasebookViewProps) {
  const [category, setCategory] = useState<"All" | PhraseCategory>("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Quick text translation state (server-side /api/translate via gemini-helium)
  const [quickDir, setQuickDir] = useState<"kn-en" | "en-kn">("kn-en");
  const [inputText, setInputText] = useState("");
  const [isTranslating, setIsTranslating] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickResult, setQuickResult] = useState<{
    source: string;
    translation: string;
    sourceCode: string;
    targetCode: string;
  } | null>(null);

  const filteredPhrases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return KANNADA_TRAVEL_PHRASES.filter((phrase) => {
      if (category !== "All" && phrase.category !== category) return false;
      if (!q) return true;
      const dev = formatKannadaText(phrase.kannada, "devanagari").toLowerCase();
      const lat = formatKannadaText(phrase.kannada, "latin").toLowerCase();
      return (
        phrase.english.toLowerCase().includes(q) ||
        phrase.transliteration.toLowerCase().includes(q) ||
        dev.includes(q) ||
        lat.includes(q)
      );
    });
  }, [category, searchQuery]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleQuickTranslate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed) return;

    const sourceCode = quickDir === "kn-en" ? "kn" : "en";
    const targetCode = quickDir === "kn-en" ? "en" : "kn";
    const sourceLang = getLanguage(sourceCode).name;
    const targetLang = getLanguage(targetCode).name;

    setIsTranslating(true);
    setQuickError(null);
    try {
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: trimmed,
          sourceLang,
          targetLang,
        }),
      });
      const data = (await response.json()) as {
        translation?: string;
        error?: string;
      };
      if (!response.ok || !data.translation) {
        setQuickError(data.error || "Could not translate this text. Please try again.");
        return;
      }
      setQuickResult({
        source: trimmed,
        translation: data.translation,
        sourceCode,
        targetCode,
      });
    } catch {
      setQuickError("Network error while translating. Please try again.");
    } finally {
      setIsTranslating(false);
    }
  };

  const quickFormattedTranslation = quickResult
    ? formatKannadaText(quickResult.translation, kannadaScript)
    : "";

  return (
    <div className="flex flex-col gap-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#E4E7EB] dark:border-[#242C36]">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#11161C] dark:text-[#EEF1F4]">
            Kannada phrasebook
          </h1>
          <p className="text-sm text-[#6B7280] dark:text-[#8A94A0] mt-1">
            Read Kannada phrases in English letters or Devanagari.
          </p>
        </div>

        <ScriptToggle
          value={kannadaScript}
          onChange={onKannadaScriptChange}
        />
      </div>

      {/* Quick Text Translate */}
      <section
        aria-label="Quick text translator"
        className="rounded-2xl border border-[#D4E3E1] dark:border-[#1E3635] bg-[#F0F6F5] dark:bg-[#102020] p-5 sm:p-6 flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-[#0B3D38] dark:text-[#D5F0EC]">
            Quick text translate
          </h2>
          <button
            type="button"
            onClick={() => {
              setQuickDir((prev) => (prev === "kn-en" ? "en-kn" : "kn-en"));
              setQuickError(null);
            }}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#FFFFFF] dark:bg-[#141A21] border border-[#D4E3E1] dark:border-[#243B3A] text-xs font-medium text-[#0B3D38] dark:text-[#D5F0EC] flex items-center gap-2 hover:border-[#0F6A63]/50 transition-colors cursor-pointer"
          >
            <span>{quickDir === "kn-en" ? "Kannada → English" : "English → Kannada"}</span>
            <ArrowLeftRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <form onSubmit={handleQuickTranslate} className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            aria-label="Text to translate"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            maxLength={600}
            placeholder={
              quickDir === "kn-en"
                ? "Type Kannada in English or Devanagari (e.g., namaskara, eshtu bele?)..."
                : "Type an English phrase (e.g., Please drop me near Indiranagar metro)..."
            }
            className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#FFFFFF] dark:bg-[#141A21] border border-[#D4E3E1] dark:border-[#243B3A] text-sm text-[#11161C] dark:text-[#EEF1F4] placeholder:text-[#6B7280] focus:outline-none focus:ring-2 focus:ring-[#0F6A63]/30 focus:border-[#0F6A63]"
          />
          <button
            type="submit"
            disabled={isTranslating || !inputText.trim()}
            className="min-h-[46px] px-6 py-2.5 rounded-xl bg-[#0F6A63] hover:bg-[#0B5650] text-white text-sm font-semibold disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isTranslating ? "Translating..." : "Translate"}
          </button>
        </form>

        {quickError && (
          <p role="alert" className="text-sm text-[#991B1B] dark:text-[#FCA5A5]">
            {quickError}
          </p>
        )}

        {quickResult && (
          <div className="pt-4 border-t border-[#D4E3E1] dark:border-[#1E3635] flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1">
              <p
                className={`text-xl sm:text-2xl font-semibold text-[#0B3D38] dark:text-[#E2F5F2] leading-snug ${
                  quickResult.targetCode === "kn" && kannadaScript === "devanagari"
                    ? "font-[var(--font-devanagari)]"
                    : ""
                }`}
              >
                {quickFormattedTranslation}
              </p>
              {quickResult.targetCode === "kn" && kannadaScript === "devanagari" && (
                <p className="text-sm font-medium text-[#2D5551] dark:text-[#8CC6BF]">
                  {formatKannadaText(quickResult.translation, "latin")}
                </p>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onOpenCard({
                    primaryText: quickFormattedTranslation,
                    secondaryText: quickResult.source,
                    primaryLangCode: quickResult.targetCode,
                    secondaryLangCode: quickResult.sourceCode,
                    label: "Quick translation",
                  })
                }
                aria-label="Show translation card"
                className="min-h-[40px] px-3 py-2 rounded-lg bg-[#FFFFFF] dark:bg-[#141A21] border border-[#D4E3E1] dark:border-[#243B3A] text-xs font-medium text-[#0B3D38] dark:text-[#D5F0EC] flex items-center gap-1.5 cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Show card</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopy("quick", quickFormattedTranslation)}
                aria-label="Copy translation"
                className="min-h-[40px] min-w-[40px] rounded-lg bg-[#FFFFFF] dark:bg-[#141A21] border border-[#D4E3E1] dark:border-[#243B3A] text-[#0B3D38] dark:text-[#D5F0EC] flex items-center justify-center cursor-pointer"
              >
                {copiedId === "quick" ? (
                  <Check className="w-4 h-4 text-[#0F6A63]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Curated Phrasebook List */}
      <section aria-label="Travel phrases" className="flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#EBEEF0] dark:bg-[#182028] self-start">
            {PHRASE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-[36px] px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  category === cat
                    ? "bg-[#FFFFFF] dark:bg-[#0D1116] text-[#11161C] dark:text-[#EEF1F4] shadow-sm"
                    : "text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#11161C] dark:hover:text-[#EEF1F4]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-4 h-4 text-[#6B7280] dark:text-[#8A94A0] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Filter phrases"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter phrases"
              className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-lg bg-[#FFFFFF] dark:bg-[#141A21] border border-[#E4E7EB] dark:border-[#242C36] text-sm text-[#11161C] dark:text-[#EEF1F4] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#0F6A63]/30 focus:border-[#0F6A63]"
            />
          </div>
        </div>

        <div className="rounded-2xl border border-[#E4E7EB] dark:border-[#242C36] bg-[#FFFFFF] dark:bg-[#141A21] divide-y divide-[#EEF0F2] dark:divide-[#1F2731]">
          {filteredPhrases.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-[#6B7280] dark:text-[#8A94A0]">
              No phrases match your search.
            </div>
          ) : (
            filteredPhrases.map((phrase) => {
              const primaryDisplay =
                kannadaScript === "devanagari"
                  ? formatKannadaText(phrase.kannada, "devanagari")
                  : phrase.transliteration;

              const secondaryDisplay =
                kannadaScript === "devanagari" ? phrase.transliteration : null;

              return (
                <div
                  key={phrase.id}
                  className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-[#FAFBFB] dark:hover:bg-[#182028] transition-colors"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 md:gap-6 flex-1 min-w-0">
                    <div>
                      <p className="text-base font-medium text-[#11161C] dark:text-[#EEF1F4]">
                        {phrase.english}
                      </p>
                      <p className="text-xs text-[#6B7280] dark:text-[#8A94A0] mt-0.5">
                        {phrase.category}
                      </p>
                    </div>
                    <div>
                      <p
                        className={`text-lg font-medium text-[#0B3D38] dark:text-[#D5F0EC] leading-snug ${
                          kannadaScript === "devanagari"
                            ? "font-[var(--font-devanagari)]"
                            : ""
                        }`}
                      >
                        {primaryDisplay}
                      </p>
                      {secondaryDisplay && (
                        <p className="text-xs text-[#4A7570] dark:text-[#7FAEA8] mt-0.5">
                          {secondaryDisplay}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenCard({
                          primaryText: primaryDisplay,
                          secondaryText: phrase.english,
                          transliteration: secondaryDisplay || undefined,
                          primaryLangCode: "kn",
                          secondaryLangCode: "en",
                          label: phrase.category,
                        })
                      }
                      aria-label={`Show "${phrase.english}" card`}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#E4E7EB] dark:border-[#2A333E] text-xs font-medium text-[#374151] dark:text-[#CBD5E1] hover:border-[#0F6A63]/50 hover:text-[#0F6A63] dark:hover:text-[#65CFC5] transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>Show</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(phrase.id, primaryDisplay)}
                      aria-label={`Copy phrase for "${phrase.english}"`}
                      className="min-h-[40px] min-w-[40px] rounded-lg border border-[#E4E7EB] dark:border-[#2A333E] text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#11161C] dark:hover:text-[#EEF1F4] transition-colors flex items-center justify-center cursor-pointer"
                    >
                      {copiedId === phrase.id ? (
                        <Check className="w-4 h-4 text-[#0F6A63]" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
