"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "@/components/toaster";
import type { SharedItem } from "@/lib/shared-items";
import { SharedItemCard } from "./shared-item-card";

/** A short-lived link to a shared PDF (the database checks the invitation or host first). */
export async function pdfUrl(id: string, token?: string): Promise<string> {
  const res = await fetch(`/api/shared/${id}/file${token ? `?t=${encodeURIComponent(token)}` : ""}`, { cache: "no-store" });
  const body = (await res.json().catch(() => ({}))) as { url?: string };
  if (!res.ok || !body.url) throw new Error("not found");
  return body.url;
}

/** "Shared during the party" on the invitation (guest) and the card page (host, can remove any). */
export function SharedList({ items, token, isHost = false }: { items: SharedItem[]; token?: string; isHost?: boolean }) {
  const router = useRouter();
  const [removing, setRemoving] = useState<string | null>(null);
  const [gone, setGone] = useState<string[]>([]);
  const shown = items.filter((i) => !gone.includes(i.id));

  async function remove(id: string) {
    setRemoving(id);
    try {
      const res = await fetch(`/api/shared/${id}${token ? `?token=${encodeURIComponent(token)}` : ""}`, { method: "DELETE" });
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(body.error ?? "Couldn't remove that. Please try again.");
      setGone((g) => [...g, id]);
      toast("Removed");
      router.refresh();
    } catch (err) {
      toast(err instanceof Error ? err.message : "Couldn't remove that.", "error");
    } finally {
      setRemoving(null);
    }
  }

  if (shown.length === 0) return null;
  return (
    <div className="grid gap-3">
      {shown.map((item) => (
        <SharedItemCard
          key={item.id}
          item={item}
          photoSrc={item.has_photo ? `/api/shared/${item.id}/photo${token ? `?t=${encodeURIComponent(token)}` : ""}` : null}
          canRemove={isHost || item.mine}
          removing={removing === item.id}
          onRemove={() => void remove(item.id)}
          pdf={item.kind === "pdf" ? { src: () => pdfUrl(item.id, token) } : undefined}
        />
      ))}
    </div>
  );
}
