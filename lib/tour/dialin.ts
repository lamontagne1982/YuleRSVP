/**
 * v6.13 the tour's phone dial-in, matching the real one (lib/dialin.ts and /api/twilio/voice):
 * one number for the site, a 7-digit code per party, then pound. 555-0100..0199 numbers are
 * reserved for fiction, so this can never ring anyone.
 */
export const TOUR_DIALIN = { display: "(800) 555-0199", digits: "8005550199", code: "4821937" } as const;

/** The voice prompts, word for word from app/api/twilio/voice/route.ts. */
export const IVR = {
  welcome: "Welcome to Yule R S V P. Please enter the seven digit party code from your invitation, then press pound.",
  connect: (title: string) => "Connecting you to " + title + ". Everyone will hear you, so say hello!",
} as const;

/** The same sentence the invitation and the party-morning email use (lib/dialin.ts dialinSentence). */
export const DIALIN_SENTENCE = "Prefer the phone? Call " + TOUR_DIALIN.display + " and enter " + TOUR_DIALIN.code + ". Audio only, no app or internet needed.";
