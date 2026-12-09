/**
 * v6.8: plain-language reasons for a text that didn't go through. Twilio's own
 * message is kept in the database (sms_sends.error); hosts see these instead.
 * Browser-safe (used by the Texts panel and the server).
 */
export function friendlyTextError(raw: string | null | undefined): string {
  const text = (raw ?? "").toLowerCase();
  const code = /\[(\d{5})\]/.exec(raw ?? "")?.[1] ?? /\b(2\d{4}|3\d{4})\b/.exec(raw ?? "")?.[1] ?? "";
  if (code === "21610" || text.includes("unsubscribed recipient")) {
    return "This number replied STOP to YuleRSVP texts, so it can't be texted. Email them instead.";
  }
  if (["21211", "21614", "21217", "21401", "21407"].includes(code) || text.includes("not a valid phone") || text.includes("not a mobile")) {
    return "That number can't get texts. It may be a landline or mistyped. Email them instead.";
  }
  if (["21408", "21612", "30032"].includes(code)) return "Texts can't be sent to that number's carrier or country.";
  if (code === "30034" || text.includes("unregistered")) {
    return "Carriers blocked the text because the site's texting registration isn't approved yet. Try again once Twilio shows it as approved, or email them.";
  }
  if (["20003", "20404", "21606", "21659", "21701", "21703", "21704", "21705", "21712"].includes(code) || text.startsWith("401") || text.includes("authenticate")) {
    return "Texting isn't set up correctly on this site (the Twilio account or sender). The site owner needs to check the Twilio settings in Vercel.";
  }
  if (["30003", "30005", "30006", "30007", "30008"].includes(code)) {
    return "The phone carrier didn't deliver the text. Try again later, or email them.";
  }
  if (code === "20429" || text.startsWith("429") || text.includes("too many")) return "Too many texts at once. Wait a minute and try again.";
  if (text.includes("network") || text.includes("timeout") || text.includes("aborted") || text.includes("fetch failed")) {
    return "Couldn't reach the texting service. Try again in a minute.";
  }
  return "The text didn't go through. Try again later, or email them instead.";
}
