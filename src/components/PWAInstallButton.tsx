import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (!showIOSGuide) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowIOSGuide(false);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [showIOSGuide]);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="min-h-[40px] px-4 py-2 rounded-lg bg-[#0F6A63] hover:bg-[#0B5650] text-white text-sm font-medium transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Download className="w-4 h-4" />
        <span>Install app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[40px] px-4 py-2 rounded-lg border border-[#E4E7EB] dark:border-[#242C36] bg-[#FFFFFF] dark:bg-[#141A21] text-sm font-medium text-[#11161C] dark:text-[#EEF1F4] hover:border-[#0F6A63]/50 transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Share className="w-4 h-4 text-[#0F6A63] dark:text-[#65CFC5]" />
          <span>Install on iOS</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Install Nudi on iPhone or iPad"
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowIOSGuide(false);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          >
            <div className="w-full max-w-sm rounded-2xl bg-[#FFFFFF] dark:bg-[#141A21] border border-[#E4E7EB] dark:border-[#242C36] p-6 shadow-xl">
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-lg font-semibold text-[#11161C] dark:text-[#EEF1F4]">
                  Install Nudi on iPhone / iPad
                </h2>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close instructions"
                  className="p-1 rounded-md text-[#6B7280] hover:text-[#11161C] dark:hover:text-[#EEF1F4] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <ol className="mt-4 space-y-2.5 text-sm text-[#4B5563] dark:text-[#9CA3AF] list-decimal list-inside leading-relaxed">
                <li>
                  Tap the <strong className="text-[#11161C] dark:text-[#EEF1F4]">Share</strong>{" "}
                  button in Safari.
                </li>
                <li>
                  Scroll down and tap{" "}
                  <strong className="text-[#11161C] dark:text-[#EEF1F4]">
                    Add to Home Screen
                  </strong>
                  .
                </li>
                <li>
                  Tap <strong className="text-[#11161C] dark:text-[#EEF1F4]">Add</strong> to
                  launch Nudi offline anytime.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl bg-[#0F6A63] hover:bg-[#0B5650] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
