export type ConnectionStatus = "idle" | "connecting" | "connected" | "error";

export type ActiveTab = "interpreter" | "transcript" | "phrasebook";

export interface TranscriptTurn {
  id: string;
  timestamp: number;
  sourceLang: string;
  targetLang: string;
  sourceText: string;
  targetText: string;
}

export interface FullscreenCardData {
  primaryText: string;
  secondaryText?: string;
  transliteration?: string;
  primaryLangCode: string;
  secondaryLangCode?: string;
  label: string;
}
