import Link from "next/link";
import { Logo } from "@/components/logo";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-cream px-4 text-center">
      <Link href="/" aria-label="YuleRSVP home">
        <Logo size="lg" />
      </Link>
      <h1 className="mt-10 font-display text-4xl font-semibold text-pine">
        This page wandered off
      </h1>
      <p className="mt-3 max-w-md text-muted">
        We couldn&apos;t find what you were looking for. It may have been
        removed, or the link might be mistyped.
      </p>
      <div className="mt-8 flex gap-3">
        <Link href="/dashboard" className="btn btn-pine">
          Go to dashboard
        </Link>
        <Link href="/" className="btn btn-outline">
          Home
        </Link>
      </div>
    </main>
  );
}
