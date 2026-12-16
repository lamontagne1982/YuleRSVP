"use client";

import { useCallback, useEffect, useRef } from "react";
import { audioSafetyMs, recordedAudioFor, speechIsStandIn } from "@/lib/tour/audio";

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
 * Speaks tour lines. A recorded file wins over the browser's voice: the one passed as audioSrc, or
 * else the one the audio manifest has for this exact line (Azure "Ava Dragon HD"). If the
 * recording can't load or play, the browser's voice says the line instead.
 * Call speak() only from a visitor's action (browsers block sound until the first tap).
 * stop() cancels whatever is playing, so the tour never talks over the visitor.
 */
export function useNarrator(muted: boolean) {
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const mutedRef = useRef(muted);
  const tokenRef = useRef(0);
  const timerRef = useRef<number | null>(null);
  /** v6.24: the safety timer's job and due time, so a pause can stop it and a resume re-arm it. */
  const timerJob = useRef<{ fn: () => void; due: number; left?: number } | null>(null);
  const pausedRef = useRef(false);
  /** Ends the line that is playing now (used when the visitor moves on or mutes). */
  const settleRef = useRef<(() => void) | null>(null);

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
    pausedRef.current = false;
    timerJob.current = null;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const settle = settleRef.current;
    settleRef.current = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    settle?.();
  }, []);

  /** Plays one line. Resolves when it ends, is stopped, or right away when muted. */
  const speak = useCallback(
    (text: string, audioSrc?: string): Promise<void> => {
      stop();
      const token = tokenRef.current;
      if (mutedRef.current || typeof window === "undefined") return Promise.resolve();
      return new Promise<void>((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          if (settleRef.current === finish) settleRef.current = null;
          resolve();
        };
        settleRef.current = finish;
        const clearTimer = () => {
          if (timerRef.current !== null) {
            window.clearTimeout(timerRef.current);
            timerRef.current = null;
          }
        };
        const armTimer = (ms: number, then: () => void = finish) => {
          clearTimer();
          timerJob.current = { fn: then, due: Date.now() + ms };
          if (pausedRef.current) {
            timerJob.current.left = ms;
            return;
          }
          timerRef.current = window.setTimeout(then, ms);
        };

        /** The browser's voice (also the stand-in the automated walks install). */
        const speakWithBrowser = () => {
          if (token !== tokenRef.current || mutedRef.current) return finish();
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
          armTimer(Math.max(4000, text.length * 110));
        };

        const src = audioSrc ?? (speechIsStandIn() ? null : recordedAudioFor(text));
        if (src && typeof Audio !== "undefined") {
          const audio = new Audio(src);
          audio.preload = "auto";
          audioRef.current = audio;
          let started = false;
          let fellBack = false;
          const fallback = () => {
            if (fellBack || done) return;
            fellBack = true;
            clearTimer();
            if (audioRef.current === audio) audioRef.current = null;
            audio.onended = null;
            audio.onerror = null;
            try {
              audio.pause();
            } catch {
              /* already gone */
            }
            // Stopped or muted meanwhile: say nothing.
            if (token !== tokenRef.current || mutedRef.current) return finish();
            speakWithBrowser();
          };
          audio.onended = () => {
            clearTimer();
            finish();
          };
          audio.onerror = fallback;
          audio.onloadedmetadata = () => {
            if (started && !done) armTimer(audioSafetyMs(text, audio.duration));
          };
          // If playback hasn't begun shortly (a missing file, a stalled load), use the browser voice.
          armTimer(6000, () => {
            if (!started) fallback();
          });
          audio
            .play()
            .then(() => {
              started = true;
              if (done || fellBack) return;
              // Completion is driven by onended; this only rescues a line whose end never arrives.
              armTimer(audioSafetyMs(text, audio.duration));
            })
            .catch(fallback);
          return;
        }
        speakWithBrowser();
      });
    },
    [stop],
  );

  /** v6.24: Pause the tour: the line stops where it is and carries on from there on resume. */
  const pause = useCallback(() => {
    if (pausedRef.current) return;
    pausedRef.current = true;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
      if (timerJob.current) timerJob.current.left = Math.max(0, timerJob.current.due - Date.now());
    }
    try {
      audioRef.current?.pause();
    } catch {
      /* nothing playing */
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window && typeof window.speechSynthesis.pause === "function") window.speechSynthesis.pause();
  }, []);
  const resume = useCallback(() => {
    if (!pausedRef.current) return;
    pausedRef.current = false;
    const job = timerJob.current;
    if (job && job.left !== undefined) {
      const ms = job.left;
      delete job.left;
      job.due = Date.now() + ms;
      timerRef.current = window.setTimeout(job.fn, ms);
    }
    if (audioRef.current) void audioRef.current.play().catch(() => undefined);
    if (typeof window !== "undefined" && "speechSynthesis" in window && typeof window.speechSynthesis.resume === "function") window.speechSynthesis.resume();
  }, []);

  return { speak, stop, pause, resume };
}
