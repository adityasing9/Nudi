import { WifiOff } from "lucide-react";
import { useOnlineStatus } from "../hooks/useOnlineStatus";

export function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="mb-5 flex items-start gap-2.5 px-4 py-3 rounded-xl bg-[#FEF3C7] dark:bg-[#2E2412] border border-[#FCD34D] dark:border-[#6B5119] text-sm text-[#92400E] dark:text-[#FCD34D]"
    >
      <WifiOff className="w-4 h-4 mt-0.5 shrink-0" />
      <span>
        You are offline. Saved transcripts, the Kannada phrasebook, fullscreen cards,
        and Roman/Devanagari script switching still work. Live speech translation requires
        an internet connection.
      </span>
    </div>
  );
}
