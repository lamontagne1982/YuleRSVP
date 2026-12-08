"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { detectContact, SHARE_CODE_RE, VIA_COOKIE } from "@/lib/share-link";
import { firstName } from "@/lib/share";
import { visitorHash } from "@/lib/share-link-server";
import { createJobClient } from "@/lib/supabase/job";

export type ConfirmResult =
  | { status: "invalid" | "no_match" | "limited" | "off" | "error" }
  | { status: "choose"; choices: { name: string; token: string }[] };

export type RequestResult = { status: "sent" | "invalid" | "invalid_name" | "limited" | "off" | "error" };

async function markVia(token: string) {
  (await cookies()).set(VIA_COOKIE, token, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 14 });
}

/** First name + last initial only, for "Which one are you?" when a phone is shared ("Aunt Mabel H.", "Sam W."). */
function shortName(name: string): string {
  const first = firstName(name);
  const w = name.trim().split(/\s+/);
  const restCount = w.length - first.split(" ").length;
  return restCount > 0 ? `${first} ${w[w.length - 1][0].toUpperCase()}.` : first;
}

export async function confirmSharedLink(code: string, value: string): Promise<ConfirmResult> {
  if (!SHARE_CODE_RE.test(code ?? "")) return { status: "off" };
  if (typeof value !== "string" || detectContact(value).kind === "invalid") return { status: "invalid" };
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 24) return { status: "error" };

  const { data, error } = await createJobClient().rpc("share_confirm", {
    p_secret: secret,
    p_code: code,
    p_ip_hash: await visitorHash(),
    p_value: value.trim().slice(0, 320),
  });
  if (error) {
    console.error("share_confirm", error);
    return { status: "error" };
  }
  const r = data as { status: string; tokens?: { token: string; name: string }[] };
  if (r.status === "match" && r.tokens?.length) {
    if (r.tokens.length === 1) {
      await markVia(r.tokens[0].token);
      redirect(`/invite/${encodeURIComponent(r.tokens[0].token)}`);
    }
    return { status: "choose", choices: r.tokens.map((t) => ({ name: shortName(t.name), token: t.token })) };
  }
  if (r.status === "no_match" || r.status === "limited" || r.status === "off" || r.status === "invalid") return { status: r.status };
  return { status: "error" };
}

/** After "Which one are you?": remember the link visit and open that invitation. */
export async function openChosen(token: string): Promise<void> {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{16,200}$/.test(token)) return;
  await markVia(token);
  redirect(`/invite/${encodeURIComponent(token)}`);
}

export async function askToBeAdded(code: string, name: string, value: string): Promise<RequestResult> {
  if (!SHARE_CODE_RE.test(code ?? "")) return { status: "off" };
  const clean = typeof name === "string" ? name.replace(/\s+/g, " ").trim() : "";
  if (!clean || clean.length > 80 || clean.includes("@")) return { status: "invalid_name" };
  if (typeof value !== "string" || detectContact(value).kind === "invalid") return { status: "invalid" };
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 24) return { status: "error" };
  const { data, error } = await createJobClient().rpc("share_request_add", {
    p_secret: secret,
    p_code: code,
    p_ip_hash: await visitorHash(),
    p_name: clean,
    p_value: value.trim().slice(0, 320),
  });
  if (error) {
    console.error("share_request_add", error);
    return { status: "error" };
  }
  const s = (data as { status: string }).status;
  return { status: (["sent", "invalid", "invalid_name", "limited", "off"].includes(s) ? s : "error") as RequestResult["status"] };
}
