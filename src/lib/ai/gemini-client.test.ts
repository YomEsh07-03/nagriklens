import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { POST as analyzePost } from "@/app/api/analyze/route";
import {
  GeminiServiceError,
  getGeminiClient,
  stripJsonFencesAndParse,
} from "@/lib/ai/gemini-client";

describe("NagrikLens Gemini integration & API boundary guards", () => {
  it("strips markdown JSON fences cleanly and throws 503 when GEMINI_API_KEY is missing", async () => {
    const parsed = stripJsonFencesAndParse('```json\n{"ok":true}\n```') as {
      ok: boolean;
    };
    expect(parsed.ok).toBe(true);

    const previousKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    try {
      expect(() => getGeminiClient()).toThrowError(GeminiServiceError);

      const form = new FormData();
      form.set("sampleId", "pune-hospital-bill");
      form.set("targetLanguage", "mr");

      const req = new NextRequest("http://localhost:3000/api/analyze", {
        method: "POST",
        body: form,
      });

      const res = await analyzePost(req);
      expect(res.status).toBe(503);
      const body = (await res.json()) as { error: string };
      expect(body.error).toBe("GEMINI_NOT_CONFIGURED");
    } finally {
      if (previousKey !== undefined) {
        process.env.GEMINI_API_KEY = previousKey;
      }
    }
  });
});
