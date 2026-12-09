"use client";

import { useCallback, useEffect, useRef } from "react";

/** Voices that sound natural, best first. Matched against the voice name. */
const PREFERRED = [
  /natural/i,
  /neural/i,
  /google us english/i,
  /samantha/i,
  /\bava\b/i,
  /allison/i,
  /aria/i,
  /jenny/i,
  /zira/i,
  /karen/i,
  /daniel/i,
  /google uk english female/i,
];

function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const english = voices.filter((v) => /^en([-_]|$)/i.test(v.lang));
  if (english.length === 0) return null;
  for (const pattern of PREFERRED) {
    const hit = english.find(
      (v) =>
        pattern.test(v.name) &&
        !/novelty|whisper|bad news|bells|zarvox|trinoids|albert|bubbles|cellos|jester|organ|superstar|wobble|boing/i.test(v.name),
    );
    if (hit) return hit;
  }
  return english.find((v) => /en[-_]us/i.test(v.lang) && v.localService) ?? english.find((v) => /en[-_]us/i.test(v.lang)) ?? english[0];
}

/**
 * Speaks tour lines. A recorded file (audioSrc) wins over the browser's voice.
 * Call speak() only from a visitor's action (browsers block sound until the first tap).
 * stop() cancels whatever is playing, so the tour never talks over the visitor.
 */
export function useNarrator(muted: boolean) {
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mutedRef = useRef(muted);
  const tokenRef = useRef(0);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const load = () => {
      voiceRef.current = pickVoice(window.speechSynthesis.getVoices());
    };
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", load);
      window.speechSynthesis.cancel();
    };
  }, []);

  const stop = useCallback(() => {
    tokenRef.current += 1;
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
  }, []);

  /** Plays one line. Resolves when it ends, is stopped, or right away when muted. */
  const speak = useCallback(
    (text: string, audioSrc?: string): Promise<void> => {
      stop();
      const token = tokenRef.current;
      if (mutedRef.current || typeof window === "undefined") return Promise.resolve();
      return new Promise<void>((resolve) => {
        const finish = () => resolve();
        if (audioSrc) {
          const audio = new Audio(audioSrc);
          audioRef.current = audio;
          audio.onended = finish;
          audio.onerror = finish;
          audio.play().catch(finish);
          return;
        }
        if (!("speechSynthesis" in window)) return finish();
        const utterance = new SpeechSynthesisUtterance(text);
        if (!voiceRef.current) voiceRef.current = pickVoice(window.speechSynthesis.getVoices());
        if (voiceRef.current) {
          utterance.voice = voiceRef.current;
          utterance.lang = voiceRef.current.lang;
        } else {
          utterance.lang = "en-US";
        }
        utterance.rate = 0.97;
        utterance.pitch = 1;
        utterance.onend = finish;
        utterance.onerror = finish;
        // A stale line (the visitor already moved on) is never started.
        if (token !== tokenRef.current) return finish();
        window.speechSynthesis.speak(utterance);
        // Safety net: some browsers never fire onend.
        window.setTimeout(finish, Math.max(4000, text.length * 110));
      });
    },
    [stop],
  );

  return { speak, stop };
}
