import {
  GoogleGenAI,
  type ContentListUnion,
  type Schema,
  type ThinkingLevel,
} from "@google/genai";

export const GEMINI_TIMEOUT_MS = 30_000;

export function getPrimaryGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-3.6-flash";
}

export function getFallbackGeminiModel(): string {
  return process.env.GEMINI_FALLBACK_MODEL?.trim() || "gemini-3.5-flash-lite";
}

export class GeminiServiceError extends Error {
  public readonly code:
    | "GEMINI_NOT_CONFIGURED"
    | "GEMINI_TIMEOUT"
    | "GEMINI_UPSTREAM_ERROR"
    | "INVALID_MODEL_JSON"
    | "SCHEMA_VALIDATION_FAILED";
  public readonly statusCode: number;

  constructor(
    code: GeminiServiceError["code"],
    message: string,
    statusCode: number
  ) {
    super(message);
    this.name = "GeminiServiceError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiServiceError(
      "GEMINI_NOT_CONFIGURED",
      "Server GEMINI_API_KEY is missing. Configure GEMINI_API_KEY in environment settings.",
      503
    );
  }
  return new GoogleGenAI({ apiKey });
}

function isRetryableOnFallback(error: unknown): boolean {
  if (error instanceof GeminiServiceError && error.code === "GEMINI_TIMEOUT") {
    return true;
  }

  if (error && typeof error === "object") {
    const maybeStatus =
      (error as { status?: unknown }).status ??
      (error as { code?: unknown }).code ??
      (error as { statusCode?: unknown }).statusCode;

    if (maybeStatus === 429 || maybeStatus === 503 || maybeStatus === 504) {
      return true;
    }

    const name = String((error as { name?: unknown }).name ?? "");
    if (name === "AbortError" || name === "TimeoutError") {
      return true;
    }

    const message = String((error as { message?: unknown }).message ?? "").toLowerCase();
    if (
      message.includes("429") ||
      message.includes("503") ||
      message.includes("resource_exhausted") ||
      message.includes("unavailable") ||
      message.includes("overloaded") ||
      message.includes("deadline_exceeded") ||
      message.includes("timed out") ||
      message.includes("timeout") ||
      message.includes("aborted")
    ) {
      return true;
    }
  }

  return false;
}

export interface StructuredGeminiCallParams {
  systemInstruction: string;
  contents: ContentListUnion;
  responseSchema?: Schema;
  timeoutMs?: number;
}

export interface StructuredGeminiCallResult {
  rawText: string;
  modelUsed: string;
  usedFallback: boolean;
}

async function invokeSingleModel(
  ai: GoogleGenAI,
  model: string,
  params: StructuredGeminiCallParams
): Promise<string> {
  const timeoutMs = params.timeoutMs ?? GEMINI_TIMEOUT_MS;
  const controller = new AbortController();
  let timeoutHandle: ReturnType<typeof setTimeout> | undefined;

  const timeoutPromise = new Promise<never>((_, reject) => {
    timeoutHandle = setTimeout(() => {
      controller.abort();
      reject(
        new GeminiServiceError(
          "GEMINI_TIMEOUT",
          `Gemini model ${model} timed out after ${timeoutMs}ms.`,
          504
        )
      );
    }, timeoutMs);
  });

  try {
    const requestPromise = ai.models.generateContent({
      model,
      contents: params.contents,
      config: {
        systemInstruction: params.systemInstruction,
        responseMimeType: "application/json",
        ...(params.responseSchema
          ? { responseSchema: params.responseSchema }
          : {}),
        thinkingConfig: {
          thinkingLevel: "low" as ThinkingLevel,
        },
        abortSignal: controller.signal,
      },
    });

    const response = await Promise.race([requestPromise, timeoutPromise]);
    const text = response.text?.trim() ?? "";

    if (!text) {
      throw new GeminiServiceError(
        "INVALID_MODEL_JSON",
        `Gemini model ${model} returned an empty response.`,
        502
      );
    }

    return text;
  } finally {
    if (timeoutHandle !== undefined) {
      clearTimeout(timeoutHandle);
    }
  }
}

export async function generateStructuredJsonWithFallback(
  params: StructuredGeminiCallParams
): Promise<StructuredGeminiCallResult> {
  const ai = getGeminiClient();
  const primaryModel = getPrimaryGeminiModel();
  const fallbackModel = getFallbackGeminiModel();

  try {
    const rawText = await invokeSingleModel(ai, primaryModel, params);
    return {
      rawText,
      modelUsed: primaryModel,
      usedFallback: false,
    };
  } catch (primaryError) {
    if (
      primaryError instanceof GeminiServiceError &&
      primaryError.code === "GEMINI_NOT_CONFIGURED"
    ) {
      throw primaryError;
    }

    if (primaryModel !== fallbackModel && isRetryableOnFallback(primaryError)) {
      try {
        const fallbackText = await invokeSingleModel(ai, fallbackModel, params);
        return {
          rawText: fallbackText,
          modelUsed: fallbackModel,
          usedFallback: true,
        };
      } catch (fallbackError) {
        if (fallbackError instanceof GeminiServiceError) {
          throw fallbackError;
        }
        const msg =
          fallbackError instanceof Error
            ? fallbackError.message
            : "Gemini fallback request failed.";
        throw new GeminiServiceError("GEMINI_UPSTREAM_ERROR", msg, 502);
      }
    }

    if (primaryError instanceof GeminiServiceError) {
      throw primaryError;
    }

    const msg =
      primaryError instanceof Error
        ? primaryError.message
        : "Gemini API request failed.";
    throw new GeminiServiceError("GEMINI_UPSTREAM_ERROR", msg, 502);
  }
}

const codeFenceStartPattern = new RegExp("^```(?:json)?\\s*", "i");
const codeFenceEndPattern = new RegExp("\\s*```$", "i");

export function stripJsonFencesAndParse(rawText: string): unknown {
  let cleaned = rawText
    .trim()
    .replace(codeFenceStartPattern, "")
    .replace(codeFenceEndPattern, "")
    .trim();

  if (!cleaned.startsWith("{") && !cleaned.startsWith("[")) {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      cleaned = cleaned.slice(firstBrace, lastBrace + 1);
    }
  }

  try {
    return JSON.parse(cleaned);
  } catch {
    throw new GeminiServiceError(
      "INVALID_MODEL_JSON",
      "Failed to parse JSON response from Gemini.",
      502
    );
  }
}
