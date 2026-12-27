const LABEL = /^\s*(?:haalchaal|companion|assistant|ai|हालचाल|meena|mohan|मीना|मोहन)\s*[:：-]\s*/i;

/**
 * Turns a model reply into something that can be read aloud.
 * Zero-width joiners are kept on purpose: Marathi, Malayalam, Bengali and Kannada spellings need them.
 */
export function speakable(raw: string, maxSentences = 4): string {
  const text = raw
    .replace(/<think>[\s\S]*?<\/think>/g, " ")
    .replace(/\*\*([^*]+)\*\*/g, "$1") // bold keeps its words
    .replace(/\*[^*\n]{1,60}\*/g, " ") // *smiles* is a stage direction, not speech
    .replace(/[([][^)\]\n]{0,160}[)\]]/g, " ") // bracketed asides and English glosses
    .replace(/^\s*(?:[-•–]|\d+[.)])\s+/gm, "") // list markers
    .replace(LABEL, "")
    .replace(/[*_#`~|>]+/g, " ")
    .replace(/[\p{Extended_Pictographic}\u{FE0F}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  // Whole sentences only, so a reply cut off by max_tokens never ends mid-word.
  const sentences = text.match(/[^।॥.!?]+(?:[।॥!?]+|\.(?!\d))+["”']?|[^।॥.!?]+$/g) ?? [text];
  const complete = sentences.length > 1 && !/[।॥.!?]["”']?\s*$/.test(text) ? sentences.slice(0, -1) : sentences;
  return complete.slice(0, maxSentences).join("").replace(/\s+/g, " ").trim();
}
