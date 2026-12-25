import type { LanguageId } from "./languages.ts";

/** Common forms of address in each script, so Bulbul pronounces them natively. */
export const ADDRESS: Record<string, Partial<Record<LanguageId, string>>> = {
  // First match wins when a line is turned back into English, so the words families really use come first.
  aai: { marathi: "आई", hinglish: "आई", hindi: "आई" },
  baba: { marathi: "बाबा", hinglish: "बाबा", hindi: "बाबा", bengali: "বাবা" },
  ba: { gujarati: "બા", hinglish: "बा", hindi: "बा" },
  mummy: { gujarati: "મમ્મી", marathi: "मम्मी", hinglish: "मम्मी", hindi: "मम्मी", punjabi: "ਮੰਮੀ" },
  bapuji: { gujarati: "બાપુજી", hinglish: "बापूजी", hindi: "बापूजी" },
  amma: { hinglish: "अम्मा", hindi: "अम्मा", marathi: "अम्मा", tamil: "அம்மா", telugu: "అమ్మా", bengali: "আম্মা", kannada: "ಅಮ್ಮ", gujarati: "અમ્મા", malayalam: "അമ്മേ", odia: "ଅମ୍ମା", punjabi: "ਅੰਮਾ" },
  appa: { hinglish: "अप्पा", hindi: "अप्पा", marathi: "अप्पा", tamil: "அப்பா", telugu: "అప్పా", bengali: "আপ্পা", kannada: "ಅಪ್ಪ", gujarati: "અપ્પા", malayalam: "അപ്പാ", odia: "ଅପ୍ପା", punjabi: "ਅੱਪਾ" },
  maa: { hinglish: "माँ", hindi: "माँ", marathi: "आई", tamil: "அம்மா", telugu: "అమ్మా", bengali: "মা", kannada: "ಅಮ್ಮ", gujarati: "મા", malayalam: "അമ്മേ", odia: "ମା", punjabi: "ਮਾਂ" },
  papa: { hinglish: "पापा", hindi: "पापा", marathi: "बाबा", tamil: "அப்பா", telugu: "నాన్నా", bengali: "বাবা", kannada: "ಅಪ್ಪ", gujarati: "પપ્પા", malayalam: "അച്ഛാ", odia: "ବାପା", punjabi: "ਪਾਪਾ" },
  // These stay last, so "അച്ഛാ" and "माँ" still turn back into Papa and Maa.
  ma: { hinglish: "माँ", hindi: "माँ", bengali: "মা" },
  mumma: { hinglish: "मम्मा", hindi: "मम्मा" },
  mataji: { hinglish: "माताजी", hindi: "माताजी" },
  daddy: { hinglish: "डैडी", hindi: "डैडी" },
  papaji: { hinglish: "पापाजी", hindi: "पापाजी" },
  pitaji: { hinglish: "पिताजी", hindi: "पिताजी" },
  babuji: { hinglish: "बाबूजी", hindi: "बाबूजी" },
  dadi: { hinglish: "दादी", hindi: "दादी" },
  dada: { hinglish: "दादा", hindi: "दादा" },
  nani: { hinglish: "नानी", hindi: "नानी" },
  nana: { hinglish: "नाना", hindi: "नाना" },
  ammi: { hinglish: "अम्मी", hindi: "अम्मी" },
  abbu: { hinglish: "अब्बू", hindi: "अब्बू" },
  thatha: { tamil: "தாத்தா" },
  paati: { tamil: "பாட்டி" },
  patti: { tamil: "பாட்டி" },
  nanna: { telugu: "నాన్నా" },
  achan: { malayalam: "അച്ഛാ" },
  acha: { malayalam: "അച്ഛാ" },
  ammachi: { malayalam: "അമ്മച്ചീ" },
  appachan: { malayalam: "അപ്പച്ചാ" },
  umma: { malayalam: "ഉമ്മാ" },
  uppa: { malayalam: "ഉപ്പാ" },
  vappa: { malayalam: "വാപ്പാ" },
  ammumma: { malayalam: "അമ്മൂമ്മേ" },
  appuppan: { malayalam: "അപ്പൂപ്പാ" },
};
/** "Amma" in the script of the call, so it is spoken natively. Other names are returned as given. */
export const nativeAddress = (address: string, language: LanguageId) => ADDRESS[address.trim().toLowerCase()]?.[language] ?? address;
