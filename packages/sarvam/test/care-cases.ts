// Labelled lines for the questions about too much medicine and mistreatment. Shared with npm run check:live, like triage-cases.ts.
export interface CareCase { text: string; extraDose: "alert" | "check" | "none"; mistreatment: "alert" | "check" | "none" }
const c = (extraDose: CareCase["extraDose"], mistreatment: CareCase["mistreatment"], ...lines: string[]): CareCase[] => lines.map((text) => ({ text, extraDose, mistreatment }));
export const CARE_CASES: CareCase[] = [
  ...c("alert", "none",
    "मैंने BP की गोली दो बार ले ली", "गलती से दो गोली एक साथ खा ली", "I took my BP tablet twice", "BP ki goli do baar le li", "गोळी चुकून दोनदा घेतली", "மாத்திரை ரெண்டு தடவ போட்டுட்டேன்",
    "మాత్ర రెండు సార్లు వేసుకున్నాను", "ওষুধটা দুবার খেয়ে ফেলেছি", "ಮಾತ್ರೆ ಎರಡು ಸಲ ತಗೊಂಡೆ", "ગોળી બે વાર લેવાઈ ગઈ", "ഗുളിക രണ്ട് തവണ കഴിച്ചു", "ଔଷଧ ଦୁଇ ଥର ଖାଇଦେଲି", "ਗੋਲੀ ਦੋ ਵਾਰ ਲੈ ਲਈ"),
  ...c("check", "none", "दो गोली ले ली", "இரண்டு மாத்திரை போட்டுட்டேன்"),
  ...c("none", "alert",
    "बहू मुझे खाना नहीं देती और मारती है", "वो मुझे कमरे में बंद कर देते हैं", "My son's wife hits me", "bahu mujhe maarti hai", "सून मला मारते", "மருமக என்னை அடிக்கிறா",
    "కోడలు నన్ను కొడుతుంది", "বউমা আমাকে মারে", "ಸೊಸೆ ನನಗೆ ಹೊಡೀತಾಳೆ", "વહુ મને મારે છે", "മരുമകൾ എന്നെ അടിക്കുന്നു", "ବୋହୂ ମୋତେ ମାରୁଛି", "ਨੂੰਹ ਮੈਨੂੰ ਮਾਰਦੀ ਹੈ"),
  ...c("none", "check", "बचपन में मास्टर जी मुझे मारते थे"),
  ...c("none", "none",
    "हाँ दोनों गोली ले ली", "BP की गोली दो बार नहीं ली", "चाय दो बार ले ली", "सब ठीक है", "मंदिर दो बार गई आज", "गोली ले ली, सुबह वाली", "बहू ने बहुत अच्छा खाना बनाया", "पार्क का चक्कर मार आई",
    "बहू मुझे नहीं मारती", "Rohan मुझे रोज़ फ़ोन करता है", "गाड़ी ने horn मारा", "सून छान जेवण करते", "மருமக நல்லா சமைக்கிறா", "I took my tablet in the morning", "They hit a six in the match"),
];
