"use client";

import Link from "next/link";
import { useSignedIn } from "@/components/tour/use-signed-in";

/** v6.21: a clear way back to YuleRSVP on every tour page. Signed in: "Back to my cards". */
export function TourBackLink({ className = "btn btn-sm btn-outline-light" }: { className?: string }) {
  const signedIn = useSignedIn();
  return (
    <Link href={signedIn ? "/cards" : "/"} className={className} data-testid="tour-back-link" data-tour-exit="">
      {signedIn ? "Back to my cards" : "Back to YuleRSVP / Sign in"}
    </Link>
  );
}
