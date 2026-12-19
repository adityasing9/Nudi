export type KannadaScriptMode = "latin" | "devanagari";

export const KANNADA_SCRIPT_OPTIONS: {
  id: KannadaScriptMode;
  label: string;
  sample: string;
  ariaLabel: string;
}[] = [
  { id: "latin", label: "English", sample: "Roman", ariaLabel: "Show Kannada in English letters" },
  { id: "devanagari", label: "Devanagari", sample: "देवनागरी", ariaLabel: "Show Kannada in Devanagari script" },
];

const KANNADA_CHAR_REGEX = /[\u0C80-\u0CFF]/;

const KANNADA_CONSONANTS_LATIN: Record<string, string> = {
  "\u0C95": "k",   // ಕ
  "\u0C96": "kh",  // ಖ
  "\u0C97": "g",   // ಗ
  "\u0C98": "gh",  // ಘ
  "\u0C99": "ng",  // ಙ
  "\u0C9A": "ch",  // ಚ
  "\u0C9B": "chh", // ಛ
  "\u0C9C": "j",   // ಜ
  "\u0C9D": "jh",  // ಝ
  "\u0C9E": "ny",  // ಞ
  "\u0C9F": "t",   // ಟ
  "\u0CA0": "th",  // ಠ
  "\u0CA1": "d",   // ಡ
  "\u0CA2": "dh",  // ಢ
  "\u0CA3": "n",   // ಣ
  "\u0CA4": "t",   // ತ
  "\u0CA5": "th",  // ಥ
  "\u0CA6": "d",   // ದ
  "\u0CA7": "dh",  // ಧ
  "\u0CA8": "n",   // ನ
  "\u0CAA": "p",   // ಪ
  "\u0CAB": "ph",  // ಫ
  "\u0CAC": "b",   // ಬ
  "\u0CAD": "bh",  // ಭ
  "\u0CAE": "m",   // ಮ
  "\u0CAF": "y",   // ಯ
  "\u0CB0": "r",   // ರ
  "\u0CB1": "r",   // ಱ
  "\u0CB2": "l",   // ಲ
  "\u0CB3": "l",   // ಳ
  "\u0CB5": "v",   // ವ
  "\u0CB6": "sh",  // ಶ
  "\u0CB7": "sh",  // ಷ
  "\u0CB8": "s",   // ಸ
  "\u0CB9": "h",   // ಹ
  "\u0CDE": "zh",  // ೞ
};

const KANNADA_VOWELS_LATIN: Record<string, string> = {
  "\u0C85": "a",   // ಅ
  "\u0C86": "aa",  // ಆ
  "\u0C87": "i",   // ಇ
  "\u0C88": "ee",  // ಈ
  "\u0C89": "u",   // ಉ
  "\u0C8A": "oo",  // ಊ
  "\u0C8B": "ru",  // ಋ
  "\u0C8C": "l",   // ಌ
  "\u0C8E": "e",   // ಎ
  "\u0C8F": "e",   // ಏ
  "\u0C90": "ai",  // ಐ
  "\u0C92": "o",   // ಒ
  "\u0C93": "o",   // ಓ
  "\u0C94": "au",  // ಔ
  "\u0CE0": "ru",  // ೠ
  "\u0CE1": "l",   // ೡ
};

const KANNADA_MATRAS_LATIN: Record<string, string> = {
  "\u0CBE": "aa",  // ಾ
  "\u0CBF": "i",   // ಿ
  "\u0CC0": "ee",  // ೀ
  "\u0CC1": "u",   // ು
  "\u0CC2": "oo",  // ೂ
  "\u0CC3": "ru",  // ೃ
  "\u0CC4": "roo", // ೄ
  "\u0CC6": "e",   // ೆ
  "\u0CC7": "e",   // ೇ
  "\u0CC8": "ai",  // ೈ
  "\u0CCA": "o",   // ೊ
  "\u0CCB": "o",   // ೋ
  "\u0CCC": "au",  // ೌ
  "\u0CE2": "l",   // ೢ
  "\u0CE3": "l",   // ೣ
};

const VIRAMA = "\u0CCD"; // ್
const ANUSVARA = "\u0C82"; // ಂ
const VISARGA = "\u0C83"; // ಃ
const NUKTA = "\u0CBC"; // ಼

const LABIAL_CONSONANTS = new Set(["\u0CAA", "\u0CAB", "\u0CAC", "\u0CAD", "\u0CAE"]);

const KANNADA_TO_DEVANAGARI_MAP: Record<string, string> = {
  // Independent vowels
  "\u0C85": "\u0905", // ಅ -> अ
  "\u0C86": "\u0906", // ಆ -> आ
  "\u0C87": "\u0907", // ಇ -> इ
  "\u0C88": "\u0908", // ಈ -> ई
  "\u0C89": "\u0909", // ಉ -> उ
  "\u0C8A": "\u090A", // ಊ -> ऊ
  "\u0C8B": "\u090B", // ಋ -> ऋ
  "\u0C8C": "\u090C", // ಌ -> ऌ
  "\u0C8E": "\u090F", // ಎ -> ए (universally supported Devanagari glyph)
  "\u0C8F": "\u090F", // ಏ -> ए
  "\u0C90": "\u0910", // ಐ -> ऐ
  "\u0C92": "\u0913", // ಒ -> ओ
  "\u0C93": "\u0913", // ಓ -> ओ
  "\u0C94": "\u0914", // ಔ -> औ
  "\u0CE0": "\u0960", // ೠ -> ॠ
  "\u0CE1": "\u0961", // ೡ -> ॡ

  // Consonants
  "\u0C95": "\u0915", // ಕ -> क
  "\u0C96": "\u0916", // ಖ -> ख
  "\u0C97": "\u0917", // ಗ -> ग
  "\u0C98": "\u0918", // ಘ -> घ
  "\u0C99": "\u0919", // ಙ -> ङ
  "\u0C9A": "\u091A", // ಚ -> च
  "\u0C9B": "\u091B", // ಛ -> छ
  "\u0C9C": "\u091C", // ಜ -> ज
  "\u0C9D": "\u091D", // ಝ -> झ
  "\u0C9E": "\u091E", // ಞ -> ञ
  "\u0C9F": "\u091F", // ಟ -> ट
  "\u0CA0": "\u0920", // ಠ -> ठ
  "\u0CA1": "\u0921", // ಡ -> ड
  "\u0CA2": "\u0922", // ಢ -> ढ
  "\u0CA3": "\u0923", // ಣ -> ण
  "\u0CA4": "\u0924", // ತ -> त
  "\u0CA5": "\u0925", // ಥ -> थ
  "\u0CA6": "\u0926", // ದ -> द
  "\u0CA7": "\u0927", // ಧ -> ध
  "\u0CA8": "\u0928", // ನ -> न
  "\u0CAA": "\u092A", // ಪ -> प
  "\u0CAB": "\u092B", // ಫ -> फ
  "\u0CAC": "\u092C", // ಬ -> ब
  "\u0CAD": "\u092D", // ಭ -> भ
  "\u0CAE": "\u092E", // ಮ -> म
  "\u0CAF": "\u092F", // ಯ -> य
  "\u0CB0": "\u0930", // ರ -> र
  "\u0CB1": "\u0930", // ಱ -> र
  "\u0CB2": "\u0932", // ಲ -> ल
  "\u0CB3": "\u0933", // ಳ -> ळ
  "\u0CB5": "\u0935", // ವ -> व
  "\u0CB6": "\u0936", // ಶ -> श
  "\u0CB7": "\u0937", // ಷ -> ष
  "\u0CB8": "\u0938", // ಸ -> स
  "\u0CB9": "\u0939", // ಹ -> ह
  "\u0CDE": "\u0933", // ೞ -> ळ

  // Dependent vowel signs (matras)
  "\u0CBE": "\u093E", // ಾ -> ा
  "\u0CBF": "\u093F", // ಿ -> ि
  "\u0CC0": "\u0940", // ೀ -> ी
  "\u0CC1": "\u0941", // ು -> ु
  "\u0CC2": "\u0942", // ೂ -> ू
  "\u0CC3": "\u0943", // ೃ -> ृ
  "\u0CC4": "\u0944", // ೄ -> ॄ
  "\u0CC6": "\u0947", // ೆ -> े
  "\u0CC7": "\u0947", // ೇ -> े
  "\u0CC8": "\u0948", // ೈ -> ै
  "\u0CCA": "\u094B", // ೊ -> ो
  "\u0CCB": "\u094B", // ೋ -> ो
  "\u0CCC": "\u094C", // ೌ -> ौ

  // Signs
  "\u0C82": "\u0902", // ಂ -> ं
  "\u0C83": "\u0903", // ಃ -> ः
  "\u0C81": "\u0901", // ಁ -> ँ
  "\u0CBC": "\u093C", // ಼ -> ़
  "\u0CBD": "\u093D", // ಽ -> ऽ
  "\u0CCD": "\u094D", // ್ -> ्

  // Digits (keep Arabic numerals 0-9 for travel clarity)
  "\u0CE6": "0",
  "\u0CE7": "1",
  "\u0CE8": "2",
  "\u0CE9": "3",
  "\u0CEA": "4",
  "\u0CEB": "5",
  "\u0CEC": "6",
  "\u0CED": "7",
  "\u0CEE": "8",
  "\u0CEF": "9",
};

export function hasKannadaChars(text: string): boolean {
  return KANNADA_CHAR_REGEX.test(text);
}

export function kannadaToDevanagari(text: string): string {
  if (!hasKannadaChars(text)) return text;
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    out += KANNADA_TO_DEVANAGARI_MAP[ch] ?? ch;
  }
  return out;
}

export function kannadaToLatin(text: string): string {
  if (!hasKannadaChars(text)) return text;
  let out = "";
  const len = text.length;

  for (let i = 0; i < len; i++) {
    const ch = text[i];

    // Consonants (check following sign: matra, virama, or inherent 'a')
    if (ch in KANNADA_CONSONANTS_LATIN) {
      out += KANNADA_CONSONANTS_LATIN[ch];
      const next = text[i + 1];
      if (next === NUKTA) {
        i += 1;
        const afterNukta = text[i + 1];
        if (afterNukta === VIRAMA) {
          i += 1;
        } else if (afterNukta && afterNukta in KANNADA_MATRAS_LATIN) {
          out += KANNADA_MATRAS_LATIN[afterNukta];
          i += 1;
        } else {
          out += "a";
        }
      } else if (next === VIRAMA) {
        i += 1; // Suppress inherent vowel
      } else if (next && next in KANNADA_MATRAS_LATIN) {
        out += KANNADA_MATRAS_LATIN[next];
        i += 1;
      } else {
        out += "a";
      }
      continue;
    }

    // Independent vowels
    if (ch in KANNADA_VOWELS_LATIN) {
      out += KANNADA_VOWELS_LATIN[ch];
      continue;
    }

    // Anusvara (smart nasal: 'm' before labials or at end of word, 'n' otherwise)
    if (ch === ANUSVARA) {
      const next = text[i + 1];
      if (!next || /[\s.,!?;:)\]]/.test(next) || LABIAL_CONSONANTS.has(next)) {
        out += "m";
      } else {
        out += "n";
      }
      continue;
    }

    // Visarga
    if (ch === VISARGA) {
      out += "h";
      continue;
    }

    // Digits
    const code = ch.charCodeAt(0);
    if (code >= 0x0ce6 && code <= 0x0cef) {
      out += String(code - 0x0ce6);
      continue;
    }

    // Zero-width joiners/non-joiners or standalone virama
    if (ch === VIRAMA || ch === "\u200C" || ch === "\u200D" || ch === NUKTA) {
      continue;
    }

    // Standalone matra (rare edge case)
    if (ch in KANNADA_MATRAS_LATIN) {
      out += KANNADA_MATRAS_LATIN[ch];
      continue;
    }

    out += ch;
  }

  return out;
}

export function formatKannadaText(text: string, mode: KannadaScriptMode): string {
  if (!text || !hasKannadaChars(text)) return text;
  if (mode === "devanagari") return kannadaToDevanagari(text);
  return kannadaToLatin(text);
}
