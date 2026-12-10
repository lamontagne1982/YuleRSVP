/**
 * v6.11 a subtle "Show me how" link to a one-minute tour refresher (/tour/send-an-invitation?part=…).
 * Opens in a new tab so nothing on the page is lost.
 */
export type TourPartId =
  | "create-card"
  | "invite"
  | "gift-exchange"
  | "shop"
  | "check-in"
  | "video-party"
  | "cook-together"
  | "online-cooking-party";

export function ShowMeHow({ part, tone = "light", className = "" }: { part: TourPartId; tone?: "light" | "dark"; className?: string }) {
  return (
    <a
      href={"/tour/send-an-invitation?part=" + part}
      target="_blank"
      rel="noopener"
      className={
        "inline-flex items-center gap-1 text-xs font-medium underline-offset-2 hover:underline " +
        (tone === "dark" ? "text-cream/55 hover:text-cream " : "text-muted hover:text-pine ") +
        className
      }
      data-testid={"show-me-how-" + part}
    >
      <span aria-hidden="true">▸</span> Show me how
    </a>
  );
}
