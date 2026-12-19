interface AudioMeterProps {
  level: number;
  active: boolean;
  tone?: "neutral" | "accent" | "crimson";
}

const BAR_WEIGHTS = [0.45, 0.78, 1.0, 0.85, 0.55];

export function AudioMeter({
  level,
  active,
  tone = "neutral",
}: AudioMeterProps) {
  const colorClass =
    tone === "accent"
      ? "bg-[#0F6A63] dark:bg-[#49B8AE]"
      : tone === "crimson"
      ? "bg-[#C93B2B] dark:bg-[#E86658]"
      : "bg-[#6B7280] dark:bg-[#9CA3AF]";

  return (
    <div
      className="flex items-center gap-[3px] h-4"
      aria-hidden="true"
    >
      {BAR_WEIGHTS.map((weight, idx) => {
        const scaled = active ? Math.max(0.18, Math.min(1, level * weight * 1.15)) : 0.18;
        return (
          <span
            key={idx}
            className={`w-[2.5px] h-full rounded-full origin-center transition-transform duration-100 ${
              active && level > 0.04 ? colorClass : "bg-[#D1D5DB] dark:bg-[#323B47]"
            }`}
            style={{ transform: `scaleY(${scaled})` }}
          />
        );
      })}
    </div>
  );
}
