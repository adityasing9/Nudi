export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
  isKannada?: boolean;
  regionHint?: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: "kn", name: "Kannada", nativeName: "Kannada", isKannada: true, regionHint: "Karnataka" },
  { code: "en", name: "English", nativeName: "English", regionHint: "Global" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी", regionHint: "India" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்", regionHint: "Tamil Nadu" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు", regionHint: "Andhra · Telangana" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം", regionHint: "Kerala" },
  { code: "mr", name: "Marathi", nativeName: "मराठी", regionHint: "Maharashtra" },
  { code: "bn", name: "Bengali", nativeName: "বাংলা", regionHint: "Bengal" },
  { code: "gu", name: "Gujarati", nativeName: "ગુજરાતી", regionHint: "Gujarat" },
  { code: "ne", name: "Nepali", nativeName: "नेपाली", regionHint: "Nepal · India" },
  { code: "mai", name: "Maithili", nativeName: "मैथिली", regionHint: "Bihar · Nepal" },
  { code: "es", name: "Spanish", nativeName: "Español", regionHint: "Spain · LatAm" },
  { code: "fr", name: "French", nativeName: "Français", regionHint: "France" },
  { code: "de", name: "German", nativeName: "Deutsch", regionHint: "Germany" },
  { code: "it", name: "Italian", nativeName: "Italiano", regionHint: "Italy" },
  { code: "pt", name: "Portuguese", nativeName: "Português", regionHint: "Portugal · Brazil" },
  { code: "ja", name: "Japanese", nativeName: "日本語", regionHint: "Japan" },
  { code: "ko", name: "Korean", nativeName: "한국어", regionHint: "Korea" },
  { code: "zh", name: "Mandarin", nativeName: "中文", regionHint: "China" },
  { code: "ar", name: "Arabic", nativeName: "العربية", regionHint: "Middle East" },
  { code: "th", name: "Thai", nativeName: "ไทย", regionHint: "Thailand" },
  { code: "vi", name: "Vietnamese", nativeName: "Tiếng Việt", regionHint: "Vietnam" },
];

export interface VoiceOption {
  id: string;
  label: string;
  note: string;
}

export const VOICE_OPTIONS: VoiceOption[] = [
  { id: "mirror", label: "Mirror speaker", note: "Matches original speaker tone" },
  { id: "Kore", label: "Kore", note: "Clear, neutral" },
  { id: "Zephyr", label: "Zephyr", note: "Warm, conversational" },
  { id: "Puck", label: "Puck", note: "Light, upbeat" },
  { id: "Charon", label: "Charon", note: "Calm, low" },
  { id: "Fenrir", label: "Fenrir", note: "Steady, resonant" },
  { id: "Aoede", label: "Aoede", note: "Soft, expressive" },
];

export function getLanguage(code: string): LanguageOption {
  return (
    SUPPORTED_LANGUAGES.find((lang) => lang.code === code) ?? SUPPORTED_LANGUAGES[0]
  );
}
