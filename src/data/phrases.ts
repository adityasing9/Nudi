export type PhraseCategory =
  | "Greetings"
  | "Transit & Auto"
  | "Dining"
  | "Shopping"
  | "Help";

export interface TravelPhrase {
  id: string;
  category: PhraseCategory;
  english: string;
  kannada: string;
  transliteration: string;
}

export const PHRASE_CATEGORIES: ("All" | PhraseCategory)[] = [
  "All",
  "Greetings",
  "Transit & Auto",
  "Dining",
  "Shopping",
  "Help",
];

export const KANNADA_TRAVEL_PHRASES: TravelPhrase[] = [
  {
    id: "g1",
    category: "Greetings",
    english: "Hello / Greetings",
    kannada: "ನಮಸ್ಕಾರ",
    transliteration: "Namaskāra",
  },
  {
    id: "g2",
    category: "Greetings",
    english: "Thank you very much",
    kannada: "ತುಂಬಾ ಧನ್ಯವಾದಗಳು",
    transliteration: "Tumbā dhanyavādagaḷu",
  },
  {
    id: "g3",
    category: "Greetings",
    english: "How are you?",
    kannada: "ಹೇಗಿದ್ದೀರಾ?",
    transliteration: "Hēgiddīrā?",
  },
  {
    id: "g4",
    category: "Greetings",
    english: "I am still learning Kannada. Please speak slowly.",
    kannada: "ನಾನು ಕನ್ನಡ ಕಲಿಯುತ್ತಿದ್ದೇನೆ. ದಯವಿಟ್ಟು ನಿಧಾನವಾಗಿ ಹೇಳಿ.",
    transliteration: "Nānu Kannaḍa kaliyuttiddēne. Dayaviṭṭu nidhānavāgi hēḷi.",
  },
  {
    id: "g5",
    category: "Greetings",
    english: "Do you speak English?",
    kannada: "ನಿಮಗೆ ಇಂಗ್ಲಿಷ್ ಬರುತ್ತಾ?",
    transliteration: "Nimage Ingliṣ baruttā?",
  },
  {
    id: "t1",
    category: "Transit & Auto",
    english: "Please go by the meter.",
    kannada: "ದಯವಿಟ್ಟು ಮೀಟರ್ ಹಾಕಿ.",
    transliteration: "Dayaviṭṭu mīṭar hāki.",
  },
  {
    id: "t2",
    category: "Transit & Auto",
    english: "Please stop right here.",
    kannada: "ದಯವಿಟ್ಟು ಇಲ್ಲೇ ನಿಲ್ಲಿಸಿ.",
    transliteration: "Dayaviṭṭu illē nillisi.",
  },
  {
    id: "t3",
    category: "Transit & Auto",
    english: "How long will it take to reach there?",
    kannada: "ಅಲ್ಲಿಗೆ ತಲುಪಲು ಎಷ್ಟು ಸಮಯ ಬೇಕು?",
    transliteration: "Allige talupalu eṣṭu samaya bēku?",
  },
  {
    id: "t4",
    category: "Transit & Auto",
    english: "Turn left here, then go straight.",
    kannada: "ಇಲ್ಲಿ ಎಡಕ್ಕೆ ತಿರುಗಿ, ಆಮೇಲೆ ನೇರವಾಗಿ ಹೋಗಿ.",
    transliteration: "Illi eḍakke tirugi, āmēle nēravāgi hōgi.",
  },
  {
    id: "t5",
    category: "Transit & Auto",
    english: "Where is the nearest metro station?",
    kannada: "ಹತ್ತಿರದ ಮೆಟ್ರೋ ನಿಲ್ದಾಣ ಎಲ್ಲಿದೆ?",
    transliteration: "Hattirada meṭrō nildāṇa ellide?",
  },
  {
    id: "d1",
    category: "Dining",
    english: "Please make it less spicy.",
    kannada: "ದಯವಿಟ್ಟು ಖಾರ ಕಡಿಮೆ ಮಾಡಿ.",
    transliteration: "Dayaviṭṭu khāra kaḍime māḍi.",
  },
  {
    id: "d2",
    category: "Dining",
    english: "One cup of filter coffee, please.",
    kannada: "ಒಂದು ಫಿಲ್ಟರ್ ಕಾಫಿ ಕೊಡಿ.",
    transliteration: "Ondu philṭar kāphi koḍi.",
  },
  {
    id: "d3",
    category: "Dining",
    english: "Is this vegetarian?",
    kannada: "ಇದು ಶಾಖಾಹಾರಿಯೇ?",
    transliteration: "Idu śākhāhāriyē?",
  },
  {
    id: "d4",
    category: "Dining",
    english: "Could we have the bill, please?",
    kannada: "ದಯವಿಟ್ಟು ಬಿಲ್ ಕೊಡಿ.",
    transliteration: "Dayaviṭṭu bil koḍi.",
  },
  {
    id: "s1",
    category: "Shopping",
    english: "How much does this cost?",
    kannada: "ಇದರ ಬೆಲೆ ಎಷ್ಟು?",
    transliteration: "Idara bele eṣṭu?",
  },
  {
    id: "s2",
    category: "Shopping",
    english: "Can you reduce the price a little?",
    kannada: "ಬೆಲೆ ಸ್ವಲ್ಪ ಕಡಿಮೆ ಮಾಡ್ತೀರಾ?",
    transliteration: "Bele svalpa kaḍime māḍtīrā?",
  },
  {
    id: "s3",
    category: "Shopping",
    english: "Do you accept UPI or card?",
    kannada: "ಯುಪಿಐ ಅಥವಾ ಕಾರ್ಡ್ ತಗೊಳ್ತೀರಾ?",
    transliteration: "UPI athavā kārḍ tagoḷtīrā?",
  },
  {
    id: "h1",
    category: "Help",
    english: "Excuse me, could you help me?",
    kannada: "ಕ್ಷಮಿಸಿ, ಸ್ವಲ್ಪ ಸಹಾಯ ಮಾಡ್ತೀರಾ?",
    transliteration: "Kṣamisi, svalpa sahāya māḍtīrā?",
  },
  {
    id: "h2",
    category: "Help",
    english: "Where is the nearest pharmacy or hospital?",
    kannada: "ಹತ್ತಿರದ ಮೆಡಿಕಲ್ ಶಾಪ್ ಅಥವಾ ಆಸ್ಪತ್ರೆ ಎಲ್ಲಿದೆ?",
    transliteration: "Hattirada meḍikal śāp athavā āspatre ellide?",
  },
  {
    id: "h3",
    category: "Help",
    english: "Where is the restroom?",
    kannada: "ಶೌಚಾಲಯ ಎಲ್ಲಿದೆ?",
    transliteration: "Śaucālaya ellide?",
  },
];
