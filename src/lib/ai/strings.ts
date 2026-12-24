import type { AiLanguage, ReviewTopic } from "./features";

/** Screen text of the guest's review helper, per language (guide page 11: "Keep all screen text in translation files"). */
export const REVIEW_HELPER_TEXT: Record<
  AiLanguage,
  {
    title: string;
    intro: string;
    good: string;
    better: string;
    words: string;
    wordsHint: string;
    language: string;
    create: string;
    creating: string;
    again: string;
    draft: string;
    draftHint: string;
    copyOpen: string;
    copied: string;
    myself: string;
    rules: string;
    noAi: string;
    open: string;
    topics: Record<ReviewTopic, string>;
  }
> = {
  en: {
    title: "Help me write",
    intro: "Tap what stood out. We'll write a short draft that you can change.",
    good: "What was good?",
    better: "What could be better?",
    words: "Anything else? (optional)",
    wordsHint: "A few words in your own style",
    language: "Language",
    create: "Create draft",
    creating: "Writing…",
    again: "Write another draft",
    draft: "Your review",
    draftHint: "Edit it in your own words.",
    copyOpen: "Copy and open Google",
    copied: "Copied. Paste it on Google, pick your stars and post it.",
    myself: "Write it myself",
    rules: "Reviews must reflect your real visit. You choose the stars on Google, and nothing is posted for you.",
    noAi: "Share your experience on Google. It takes a minute and helps a lot.",
    open: "Open Google reviews",
    topics: { Service: "Service", Quality: "Quality", Price: "Price", Staff: "Staff", Cleanliness: "Cleanliness", "Waiting time": "Waiting time" },
  },
  hi: {
    title: "रिव्यू लिखने में मदद",
    intro: "जो बात ख़ास लगी उस पर टैप करें। हम एक छोटा ड्राफ़्ट लिखेंगे, जिसे आप बदल सकते हैं।",
    good: "क्या अच्छा लगा?",
    better: "क्या बेहतर हो सकता है?",
    words: "कुछ और? (ज़रूरी नहीं)",
    wordsHint: "अपने शब्दों में थोड़ा सा",
    language: "भाषा",
    create: "ड्राफ़्ट बनाएँ",
    creating: "लिखा जा रहा है…",
    again: "दूसरा ड्राफ़्ट बनाएँ",
    draft: "आपका रिव्यू",
    draftHint: "इसे अपने शब्दों में बदलें।",
    copyOpen: "कॉपी करें और Google खोलें",
    copied: "कॉपी हो गया। Google पर पेस्ट करें, स्टार चुनें और पोस्ट करें।",
    myself: "मैं ख़ुद लिखूँगा",
    rules: "रिव्यू आपके असली अनुभव पर होना चाहिए। स्टार आप Google पर ख़ुद चुनते हैं, आपकी ओर से कुछ भी पोस्ट नहीं होता।",
    noAi: "Google पर अपना अनुभव बताएँ। इसमें एक मिनट लगता है और बहुत मदद मिलती है।",
    open: "Google रिव्यू खोलें",
    topics: { Service: "सेवा", Quality: "क्वालिटी", Price: "कीमत", Staff: "स्टाफ़", Cleanliness: "सफ़ाई", "Waiting time": "इंतज़ार का समय" },
  },
};
