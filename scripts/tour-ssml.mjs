/**
 * v6.19: the SSML for one spoken line (Azure AI Speech, en-US-Ava:DragonHDLatestNeural), kept apart from the
 * generator so it can be tested without calling Azure.
 *
 * - The brand is spoken as "Yule" (IPA juːl) and the letters "RSVP". In the text it is written "Yule R.S.V.P.";
 *   the periods inside the letters are dropped, and the final period stays only when it ends a sentence
 *   (end of the line, or followed by a capital letter or digit). Before a comma, a question mark or a lowercase word
 *   it is dropped, so a period is never lost at the end of a sentence and a double period is never made.
 * - The whole line is wrapped in a gentle, unhurried pace: <prosody rate="-6%">.
 */
export const DEFAULT_VOICE = "en-US-Ava:DragonHDLatestNeural";
export const SPEECH_RATE = "-6%";
/** Part of the name of every recording. Change it and every line is made again (and the old files are pruned). */
export const AUDIO_TAG = "ava-hd-1:";

export const BRAND_SSML =
  '<phoneme alphabet="ipa" ph="juːl">Yule</phoneme> <say-as interpret-as="characters">RSVP</say-as>';

/** Escape text for an XML element. (Quotes and apostrophes need no escaping there.) */
export const escapeText = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export const escapeAttr = (s) => escapeText(s).replace(/"/g, "&quot;").replace(/'/g, "&apos;");

/** After "Yule R.S.V.P." does a new sentence start (or does the line end)? Closing quotes and brackets are skipped. */
const endsSentence = (rest) => /^["'”’)\]]*(?:$|\s+["“‘(]*[A-Z0-9])/.test(rest);

/** Replace every "Yule R.S.V.P." in already-escaped text. */
export function brandToSsml(escaped) {
  return escaped.replace(/Yule R\.S\.V\.P\./g, (match, offset, whole) => {
    const rest = whole.slice(offset + match.length);
    return BRAND_SSML + (endsSentence(rest) ? "." : "");
  });
}

export function buildSsml(text, voice = DEFAULT_VOICE) {
  const body = brandToSsml(escapeText(text.trim()));
  return (
    '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US">' +
    '<voice name="' + escapeAttr(voice) + '">' +
    '<prosody rate="' + SPEECH_RATE + '">' + body + "</prosody>" +
    "</voice></speak>"
  );
}
