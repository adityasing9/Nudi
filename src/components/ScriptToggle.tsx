import { KANNADA_SCRIPT_OPTIONS, type KannadaScriptMode } from "../lib/transliterate";

interface ScriptToggleProps {
  value: KannadaScriptMode;
  onChange: (mode: KannadaScriptMode) => void;
  compact?: boolean;
}

export function ScriptToggle({ value, onChange, compact = false }: ScriptToggleProps) {
  return (
    <div className="inline-flex items-center gap-2 shrink-0">
      <span className="text-xs text-[#6B7280] dark:text-[#8A94A0] whitespace-nowrap">
        Kannada script:
      </span>
      <div
        role="group"
        aria-label="Kannada script format"
        className="inline-flex items-center p-1 rounded-lg bg-[#EBEEF0] dark:bg-[#182028] shrink-0"
      >
        {KANNADA_SCRIPT_OPTIONS.map((opt) => {
          const active = value === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              aria-pressed={active}
              aria-label={opt.ariaLabel}
              title={`${opt.label} (${opt.sample})`}
              className={`${
                compact ? "min-h-[34px] px-2.5 py-1 text-xs" : "min-h-[36px] px-3 py-1.5 text-xs"
              } rounded-md font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? "bg-[#FFFFFF] dark:bg-[#0D1116] text-[#11161C] dark:text-[#EEF1F4] shadow-sm"
                  : "text-[#4B5563] dark:text-[#9CA3AF] hover:text-[#11161C] dark:hover:text-[#EEF1F4]"
              }`}
            >
              {opt.id === "latin" ? "Roman" : opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
