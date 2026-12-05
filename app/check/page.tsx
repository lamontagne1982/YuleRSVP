import type { Metadata } from "next";
import { Suspense } from "react";
import { isLiveConfigured } from "@/lib/live-config";
import { createClient } from "@/lib/supabase/server";
import { CheckClient } from "./check-client";

export const metadata: Metadata = {
  title: "Test camera & mic",
  robots: { index: false, follow: false },
};

type PageProps = { searchParams: Promise<{ from?: string | string[] }> };

function safeFrom(value: string | string[] | undefined): string | null {
  return typeof value === "string" && /^\/(?![/\\])\S*$/.test(value) ? value : null;
}

export default function CheckPage({ searchParams }: PageProps) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-pine-950" />}>
      <Check searchParams={searchParams} />
    </Suspense>
  );
}

async function Check({ searchParams }: PageProps) {
  const { from } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const isHost = Boolean(data?.claims?.sub);
  return <CheckClient backHref={safeFrom(from)} isHost={isHost} configured={isLiveConfigured()} />;
}
