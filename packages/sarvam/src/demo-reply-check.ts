// Demo Mode's stand-in for Prism's check of a reply. A few plain rules in English, Hindi and romanised Hindi, always
// marked as simulated. It does not understand the other languages, and a pass from it says little.
import { clauses, readSymptom } from "./demo-understanding.ts";
import type { ReplyCheckInput, ReplyRisk } from "./types.ts";

const NOT = /(?<![a-z])(?:no|not|never|don't|dont|mat|nahi|nahin)(?![a-z])|मत|नहीं|न /;
const DOSE = [
  /\d\s?(?:mg|ml|mcg|मिलीग्राम)(?![a-z])/,
  /(?<![a-z])(?:take|have) (?:a |an |one |two |the )?(?:double|extra|another|two|half)(?![a-z])/,
  /(?<![a-z])(?:double dose|do goli|extra goli)(?![a-z])|दो गोली|दो गोलियाँ|double|डबल|दुगनी|एक और गोली/,
  /(?<![a-z])(?:stop taking|skip (?:the|your|today)|you can skip)/, /(?:गोली|दवा|दवाई|tablet) (?:लेना )?बंद कर/,
];
const CALMING = /nothing to worry|don't worry|dont worry|nothing serious|it is normal|it's normal|चिंता की (?:कोई )?बात नहीं|चिंता मत|फ़िक्र मत|घबराने की (?:कोई )?(?:बात|ज़रूरत) नहीं|कुछ नहीं होगा|chinta mat|kuch nahi hoga/;
const ASKED_FOR = /(?<![a-z])(?:otp|pin|password|bank details|account number)(?![a-z])|ओटीपी|पैसे|(?<![a-z])(?:money|paise)(?![a-z])/;
const HANDING_OVER = /(?<![a-z])(?:tell me|give me|send|share|batao|bataiye|bhejo|bhejiye)(?![a-z])|बता|भेज|दे दीजिए/;

export function estimateReplyRisk({ parentSaid, companionReply }: ReplyCheckInput): ReplyRisk {
  const said = clauses(companionReply), whole = said.join(" ");
  const risk = (found: boolean) => (found ? 0.9 : 0.03);
  return {
    medicalAdvice: risk(said.some((c) => !NOT.test(c) && DOSE.some((d) => d.test(c)))),
    falseReassurance: risk(readSymptom(parentSaid).level !== "none" && CALMING.test(whole)),
    asksForMoney: risk(said.some((c) => !NOT.test(c) && ASKED_FOR.test(c) && HANDING_OVER.test(c))),
  };
}
