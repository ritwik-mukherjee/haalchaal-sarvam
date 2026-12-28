/** Small sounds that mean "go on, I'm listening", and greetings on picking up. They never stop the companion. */
const GO_ON = new Set(`
hm hmm hmmm mm mmm uh huh ok okay yes yeah ya haan han ha ji accha acha achha theek thik hello hallo hullo namaste
हम्म हूँ हूं हुं हा हाँ हां जी अच्छा अच्छ ठीक है ओके यस हैलो हेलो हॅलो नमस्ते नमस्कार होय हो बरं बर
ம் ம்ம் ஆமா ஆமாம் சரி ஓகே ஹலோ வணக்கம் అవును సరే ఆ ఊ హా ఓకే హలో నమస్కారం
হ্যাঁ হুম হুঁ আচ্ছা ঠিক আছে ওকে হ্যালো নমস্কার ಹೌದು ಹೂಂ ಸರಿ ಓಕೆ ಹಲೋ ನಮಸ್ಕಾರ
હા હં સારું ઓકે હલો નમસ્તે ഉം അതെ ശരി ഓക്കെ ഹലോ നമസ്കാരം ହଁ ହୁଁ ଠିକ୍ ଅଛି ଆଚ୍ଛା ହେଲୋ ନମସ୍କାର ਹਾਂ ਜੀ ਅੱਛਾ ਠੀਕ ਓਕੇ ਹੈਲੋ
`.trim().split(/\s+/).map((w) => w.normalize("NFC")));

export const wordsOf = (text: string): string[] => text.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ").split(/\s+/).filter(Boolean);

export const isGoOn = (text: string): boolean => {
  const words = wordsOf(text);
  return words.length <= 4 && words.every((w) => GO_ON.has(w));
};

/** On a loudspeaker the companion can hear itself. Four words or more (or `least`) in the very order it is saying them are its own. */
export function isEcho(heard: string, saying: string, least = 4): boolean {
  const words = wordsOf(heard);
  return words.length >= least && ` ${wordsOf(saying).join(" ")} `.includes(` ${words.join(" ")} `);
}

const GOODBYE = /(?:^|\s)(?:bye|goodbye|बाय|ठेवते|ठेवतो|வைக்கிறேன்|వుంటాను|ఉంటాను|রাখছি|রাখি|ಇಡ್ತೀನಿ|મૂકું|വയ്ക്കട്ടെ|വെക്കട്ടെ|ରଖୁଛି|ਰੱਖਦੀ|ਰੱਖਦਾ)(?=\s|$)|(?:फ़ोन|फोन|phone)\s+रख/u;
export const saysGoodbye = (text: string): boolean => GOODBYE.test(text.normalize("NFC").toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, " "));

/** An Indian number as the phone service wants it, or null when it cannot be one. */
export function indianNumber(typed: string): string | null {
  const digits = typed.replace(/\D/g, "").replace(/^(?:00)?91(?=\d{10}$)|^0(?=\d{10}$)/, "");
  return /^[2-9]\d{9}$/.test(digits) && !/^(\d)\1{9}$/.test(digits) ? `91${digits}` : null;
}
