/** Operator details shown on the legal pages. LEGAL REVIEW: confirm before launch. */
export const LEGAL = {
  operator: "Daniel Lamontagne, doing business as YuleRSVP",
  brand: "YuleRSVP",
  site: "https://www.yulersvp.com",
  /** Placeholder contact: set SUPPORT_EMAIL in Vercel to change the address shown. */
  contact: () => process.env.SUPPORT_EMAIL?.trim() || "support@yulersvp.com",
  updated: "December 5, 2026",
  minAge: 13,
};
