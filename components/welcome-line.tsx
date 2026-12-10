import { Icon } from "@/components/icons";

/** v6.16: a warm line near the top of the invitation. Quiet, no box of its own. */
export function WelcomeLine({ text }: { text: string }) {
  return (
    <p
      className="mx-auto mb-4 flex max-w-md items-start justify-center gap-2 text-center font-display text-lg leading-snug text-pine/90 italic"
      data-testid="welcome-line"
    >
      <Icon name="heart" className="mt-1 h-4 w-4 shrink-0 text-berry" />
      <span>{text}</span>
    </p>
  );
}
