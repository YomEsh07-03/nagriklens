"use client";

import { useEffect, useState } from "react";
import { Pause, Play, Square, Volume2 } from "lucide-react";
import type { SupportedLocale } from "@/lib/schemas";

const VOICE_BCP47_MAP: Record<SupportedLocale, string> = {
  en: "en-IN",
  mr: "mr-IN",
  hi: "hi-IN",
  ta: "ta-IN",
};

const LANGUAGE_TITLE_MAP: Record<SupportedLocale, string> = {
  en: "English Briefing",
  mr: "मराठी ऑडिओ सारांश",
  hi: "हिन्दी ऑडियो सारांश",
  ta: "தமிழ் ஒலி சுருக்கம்",
};

interface SpeechBriefingCardProps {
  targetLanguage: SupportedLocale;
  audioScript: string;
  hasActiveAudit: boolean;
}

export function SpeechBriefingCard({
  targetLanguage,
  audioScript,
  hasActiveAudit,
}: SpeechBriefingCardProps) {
  const [speechState, setSpeechState] = useState<"idle" | "playing" | "paused">(
    "idle"
  );
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [supported, setSupported] = useState(true);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setSupported(false);
      return;
    }

    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
    };

    loadVoices();
    window.speechSynthesis.addEventListener("voiceschanged", loadVoices);

    return () => {
      window.speechSynthesis.cancel();
      window.speechSynthesis.removeEventListener("voiceschanged", loadVoices);
    };
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeechState("idle");
    setVoiceNotice(null);
  }, [audioScript, targetLanguage]);

  const handlePlayOrResume = () => {
    if (!supported || typeof window === "undefined") return;
    const synth = window.speechSynthesis;

    if (speechState === "paused") {
      synth.resume();
      setSpeechState("playing");
      return;
    }

    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(audioScript);
    const desiredLang = VOICE_BCP47_MAP[targetLanguage];
    const prefix = targetLanguage;

    const exactMatch = voices.find((v) =>
      v.lang.toLowerCase().startsWith(prefix)
    );
    const indiaFallback = voices.find(
      (v) =>
        v.lang.toLowerCase().startsWith("hi") ||
        v.lang.toLowerCase().includes("in")
    );

    if (exactMatch) {
      utterance.voice = exactMatch;
      utterance.lang = exactMatch.lang;
      setVoiceNotice(null);
    } else if (indiaFallback) {
      utterance.voice = indiaFallback;
      utterance.lang = desiredLang;
      if (targetLanguage !== "en") {
        setVoiceNotice(
          `Device lacks a dedicated ${desiredLang} voice pack; reading with ${indiaFallback.name}.`
        );
      }
    } else {
      utterance.lang = desiredLang;
      if (voices.length > 0 && targetLanguage !== "en") {
        setVoiceNotice(
          `No local ${desiredLang} voice pack installed on this browser; system default voice used.`
        );
      }
    }

    utterance.rate = 0.96;
    utterance.onend = () => setSpeechState("idle");
    utterance.onerror = () => setSpeechState("idle");

    synth.speak(utterance);
    setSpeechState("playing");
  };

  const handlePause = () => {
    if (!supported || typeof window === "undefined") return;
    window.speechSynthesis.pause();
    setSpeechState("paused");
  };

  const handleStop = () => {
    if (!supported || typeof window === "undefined") return;
    window.speechSynthesis.cancel();
    setSpeechState("idle");
  };

  return (
    <div
      data-cursor-card="true"
      className="bento-card-lift pattern-pink-dots flex flex-col justify-between rounded-[28px] bg-white p-6"
    >
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-ledger inline-flex items-center gap-1.5 rounded-full border-2 border-[#09090B] bg-[#FCE7F3] px-3 py-1 text-[11px] font-bold uppercase text-[#09090B]">
            <Volume2 className="h-3.5 w-3.5 text-[#EC4899]" aria-hidden="true" />
            WEB SPEECH BRIEFING
          </span>
          <span
            lang={targetLanguage}
            className="font-mono-ledger rounded-full border-2 border-[#09090B] bg-[#09090B] px-2.5 py-0.5 text-[11px] font-bold text-[#FDF7FA]"
          >
            {VOICE_BCP47_MAP[targetLanguage]}
          </span>
        </div>

        <h3
          lang={targetLanguage}
          className="mt-4 text-xl font-bold text-[#09090B]"
        >
          {LANGUAGE_TITLE_MAP[targetLanguage]}
        </h3>

        <div
          lang={targetLanguage}
          className="mt-3 max-h-40 overflow-y-auto rounded-[16px] border-2 border-[#09090B] bg-[#FDF7FA] p-3.5 text-sm leading-relaxed text-[#09090B]"
        >
          {audioScript}
        </div>

        {!supported && (
          <p className="mt-2 rounded-[10px] border-2 border-[#09090B] bg-[#FCE7F3] px-3 py-1.5 text-xs font-semibold text-[#09090B]">
            Web Speech synthesis is unavailable in this browser. Read the
            complete localized transcript above.
          </p>
        )}

        {voiceNotice && (
          <p className="mt-2 rounded-[10px] border-2 border-[#09090B] bg-[#FCE7F3] px-3 py-1.5 text-xs font-medium text-[#09090B]">
            {voiceNotice}
          </p>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={!supported || !hasActiveAudit}
          onClick={handlePlayOrResume}
          className="btn-tactile-pink inline-flex flex-1 items-center justify-center gap-1.5 rounded-[12px] px-4 py-2.5 text-xs font-bold uppercase tracking-wide disabled:opacity-50"
        >
          <Play className="h-4 w-4" aria-hidden="true" />
          {speechState === "paused"
            ? "Resume"
            : speechState === "playing"
              ? "Replay"
              : "Play Audio"}
        </button>

        <button
          type="button"
          disabled={!supported || speechState !== "playing"}
          onClick={handlePause}
          aria-label="Pause speech briefing"
          className="btn-tactile-blush inline-flex items-center justify-center gap-1 rounded-[12px] px-3.5 py-2.5 text-xs font-bold uppercase disabled:opacity-40"
        >
          <Pause className="h-4 w-4" aria-hidden="true" />
          Pause
        </button>

        <button
          type="button"
          disabled={!supported || speechState === "idle"}
          onClick={handleStop}
          aria-label="Stop speech briefing"
          className="btn-tactile-blush inline-flex items-center justify-center gap-1 rounded-[12px] px-3.5 py-2.5 text-xs font-bold uppercase disabled:opacity-40"
        >
          <Square className="h-4 w-4" aria-hidden="true" />
          Stop
        </button>
      </div>
    </div>
  );
}
