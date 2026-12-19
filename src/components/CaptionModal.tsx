import { useEffect, useState } from "react";
import { Check, Copy, X } from "lucide-react";
import { getLanguage } from "../lib/languages";
import type { FullscreenCardData } from "../types";

interface CaptionModalProps {
  data: FullscreenCardData | null;
  onClose: () => void;
}

export function CaptionModal({ data, onClose }: CaptionModalProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
    if (!data) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [data, onClose]);

  if (!data) return null;

  const primaryLang = getLanguage(data.primaryLangCode);
  const secondaryLang = data.secondaryLangCode
    ? getLanguage(data.secondaryLangCode)
    : null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(data.primaryText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#FFFFFF] dark:bg-[#0D1116] p-6 sm:p-10"
      role="dialog"
      aria-modal="true"
      aria-label="Full-screen caption card"
    >
      <div className="flex items-center justify-between gap-4 border-b border-[#E4E7EB] dark:border-[#242C36] pb-4">
        <div className="flex items-center gap-2 text-sm text-[#4B5563] dark:text-[#9CA3AF]">
          <span>{data.label}</span>
          <span aria-hidden="true">·</span>
          <span>{primaryLang.name}</span>
          {primaryLang.nativeName !== primaryLang.name && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-[var(--font-kannada)]">{primaryLang.nativeName}</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-[#E4E7EB] dark:border-[#2A333E] text-sm font-medium text-[#11161C] dark:text-[#EEF1F4] hover:bg-[#F6F7F8] dark:hover:bg-[#192028] transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-[#0F6A63]" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? "Copied" : "Copy"}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close full-screen caption"
            className="min-h-[44px] min-w-[44px] rounded-lg border border-[#E4E7EB] dark:border-[#2A333E] text-[#11161C] dark:text-[#EEF1F4] hover:bg-[#F6F7F8] dark:hover:bg-[#192028] transition-colors flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="flex-1 flex flex-col justify-center max-w-5xl mx-auto w-full py-10 gap-6">
        <p
          className={`text-3xl sm:text-5xl lg:text-6xl font-semibold leading-[1.35] tracking-tight text-[#11161C] dark:text-[#EEF1F4] ${
            /[\u0900-\u097F]/.test(data.primaryText)
              ? "font-[var(--font-devanagari)]"
              : ""
          }`}
          style={{ textWrap: "balance" }}
        >
          {data.primaryText}
        </p>

        {data.transliteration && (
          <p className="text-xl sm:text-2xl text-[#0F6A63] dark:text-[#49B8AE] font-medium">
            {data.transliteration}
          </p>
        )}

        {data.secondaryText && (
          <div className="pt-6 border-t border-[#E4E7EB] dark:border-[#242C36]">
            {secondaryLang && (
              <p className="text-xs text-[#6B7280] dark:text-[#8A94A0] mb-2">
                {secondaryLang.name}
              </p>
            )}
            <p
              className={`text-xl sm:text-2xl text-[#4B5563] dark:text-[#A3ACB8] leading-relaxed ${
                /[\u0C80-\u0CFF]/.test(data.secondaryText)
                  ? "font-[var(--font-kannada)]"
                  : /[\u0900-\u097F]/.test(data.secondaryText)
                  ? "font-[var(--font-devanagari)]"
                  : ""
              }`}
            >
              {data.secondaryText}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
