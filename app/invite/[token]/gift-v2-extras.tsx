"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import type { GiftQuestion } from "@/lib/types";
import { answerGiftQuestion, askGiftQuestion, markGift } from "./actions";

/** "I've got my gift" (giver) and "It arrived. Thank you!" (receiver). Spec 6.6 step 5. */
export function GiftMarks({
  token,
  mailing,
  iHaveGift,
  hasSanta,
  arrived,
  giftWord,
  hideSent = false,
}: {
  /** v6.11: the shopping view has its own "I bought the gift". */
  hideSent?: boolean;
  token: string;
  mailing: boolean;
  iHaveGift: boolean;
  hasSanta: boolean;
  arrived: boolean;
  giftWord: string;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (what: "sent" | "received", on: boolean, done: string) =>
    start(async () => {
      const r = await markGift(token, what, on);
      if (r.error) toast(r.error, "error");
      else {
        toast(done);
        router.refresh();
      }
    });
  return (
    <div className="mt-5 grid gap-3" data-testid="gift-marks">
      {!hideSent && (
      <button
        type="button"
        disabled={pending}
        aria-pressed={iHaveGift}
        onClick={() => run("sent", !iHaveGift, iHaveGift ? "Marked as not ready" : "Nice! We'll stop reminding you.")}
        className={`btn btn-lg w-full ${iHaveGift ? "btn-outline" : "btn-pine"}`}
      >
        <Icon name={iHaveGift ? "check" : "gift"} className="h-5 w-5" />
        {iHaveGift ? (mailing ? "You've mailed your gift" : "You've got your gift") : mailing ? "I've mailed my gift" : "I've got my gift"}
      </button>
      )}
      {hasSanta && (
        <div className="rounded-2xl bg-white/70 px-4 py-3 text-sm ring-1 ring-line/60">
          {arrived ? (
            <p className="flex items-center gap-2 text-pine">
              <Icon name="heart" className="h-4 w-4 text-berry" /> You said your gift arrived. Thank you!
            </p>
          ) : (
            <>
              <p className="text-muted">Got a gift from your {giftWord}?</p>
              <button type="button" disabled={pending} onClick={() => run("received", true, "Thank you! Your giver will be glad.")} className="btn btn-sm btn-outline mt-2">
                It arrived. Thank you!
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Thread({
  token,
  title,
  hint,
  items,
  to,
  answerFrom,
  placeholder,
}: {
  token: string;
  title: string;
  hint: string;
  items: GiftQuestion[];
  to: "giftee" | "santa";
  answerFrom: string;
  placeholder: string;
}) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  return (
    <div className="rounded-2xl bg-white/70 p-4 ring-1 ring-line/60">
      <p className="font-semibold text-pine">{title}</p>
      <p className="text-xs text-muted">{hint}</p>
      {items.length > 0 && (
        <ul className="mt-3 space-y-2">
          {items.map((q) => (
            <li key={q.id} className="rounded-xl bg-cream-50 px-3 py-2 text-sm ring-1 ring-line/50">
              <p className="text-pine">
                <span className="text-xs font-semibold text-muted">{q.mine ? "You asked: " : `${answerFrom} asked: `}</span>
                {q.body}
              </p>
              {q.answer ? (
                <p className="mt-1 text-pine">
                  <span className="text-xs font-semibold text-muted">{q.mine ? "Answer: " : "You said: "}</span>
                  {q.answer}
                </p>
              ) : q.mine ? (
                <p className="mt-1 text-xs text-muted">Waiting for an answer. We&apos;ll email you.</p>
              ) : (
                <form
                  className="mt-2 flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const a = (answers[q.id] ?? "").trim();
                    if (!a) return;
                    start(async () => {
                      const r = await answerGiftQuestion(token, q.id, a);
                      if (r.error) toast(r.error, "error");
                      else {
                        toast("Answer sent");
                        router.refresh();
                      }
                    });
                  }}
                >
                  <input
                    value={answers[q.id] ?? ""}
                    onChange={(e) => setAnswers((m) => ({ ...m, [q.id]: e.target.value }))}
                    maxLength={300}
                    aria-label="Your answer"
                    placeholder="Your answer"
                    className="input min-w-0 flex-1"
                  />
                  <button type="submit" className="btn btn-sm btn-pine" disabled={pending}>
                    Answer
                  </button>
                </form>
              )}
            </li>
          ))}
        </ul>
      )}
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          start(async () => {
            const r = await askGiftQuestion(token, to, text);
            if (r.error) toast(r.error, "error");
            else {
              setText("");
              toast("Question sent. They'll get an email.");
              router.refresh();
            }
          });
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={300} aria-label={title} placeholder={placeholder} className="input min-w-0 flex-1" />
        <button type="submit" className="btn btn-sm btn-outline" disabled={pending || !text.trim()}>
          Ask
        </button>
      </form>
    </div>
  );
}

/** Anonymous questions (page and email only, never a text). The giftee never learns who their Santa is. */
export function GiftQuestions({
  token,
  askGiftee,
  withGiftee,
  withSanta,
  hasSanta,
  giftWord,
}: {
  token: string;
  askGiftee: boolean;
  withGiftee: GiftQuestion[];
  withSanta: GiftQuestion[];
  hasSanta: boolean;
  giftWord: string;
}) {
  return (
    <div className="mt-5 grid gap-3" data-testid="gift-questions">
      {askGiftee && (
        <Thread
          token={token}
          title="Ask the person you're shopping for"
          hint="They won't know it's you. They get an email and answer on their page."
          items={withGiftee}
          to="giftee"
          answerFrom="They"
          placeholder="What size are you?"
        />
      )}
      {hasSanta && (
        <Thread
          token={token}
          title={`Questions for your ${giftWord}`}
          hint={`Your ${giftWord} stays a secret. They get an email and answer here.`}
          items={withSanta}
          to="santa"
          answerFrom={`Your ${giftWord}`}
          placeholder="Anything but socks, please!"
        />
      )}
    </div>
  );
}
