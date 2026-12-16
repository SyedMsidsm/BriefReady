// A rough check, tuned to avoid turning English away: it only says "no" for mostly
// non-Latin text, or when common words of other European languages outnumber English ones.
const ENGLISH = /(?<!\p{L})(?:the|and|we|i|is|to|for|of|with|need|want|our|my|you|it|be|have|can|this|that|should)(?!\p{L})/giu;
const OTHER = /(?<!\p{L})(?:el|los|las|que|para|con|una|por|est|les|des|une|avec|pour|nous|der|und|ist|für|mit|ein|eine|ich|não|uma|com|het|een|voor|che|della|sono)(?!\p{L})/giu;

export function isLikelyEnglish(request: string) {
  // Web and email addresses aren't words: "com" is Portuguese, and clients paste many links.
  const text = request.replace(/\S+[.@]\S+/g, " ");
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  const latin = text.match(/\p{Script=Latin}/gu)?.length ?? 0;
  if (latin < letters / 2) return false;
  const other = text.match(OTHER)?.length ?? 0;
  return other < 3 || other <= (text.match(ENGLISH)?.length ?? 0);
}

/** Symbols and numbers alone are not a request: at least three words. */
export const isRequest = (text: string) => (text.match(/\p{L}{2,}/gu)?.length ?? 0) >= 3;
