import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { getSampleDocumentById } from "@/data/sample-documents";
import { extractDocumentWithGemini } from "@/lib/ai/extract-document";
import { GeminiServiceError } from "@/lib/ai/gemini-client";
import { localizeAuditReportWithGemini } from "@/lib/ai/localize-report";
import { runDeterministicAudit } from "@/lib/auditor";
import { auditStore } from "@/lib/db/store";
import {
  AnalyzeResponse,
  AnalyzeResponseSchema,
  SupportedLocale,
  SupportedLocaleSchema,
} from "@/lib/schemas";
import {
  apiRateLimiter,
  extractClientIp,
  validateUploadedBytes,
} from "@/lib/security/file-validator";

export const dynamic = "force-dynamic";

const MAX_CACHE_ENTRIES = 60;

const globalAnalyzeCacheRef = globalThis as unknown as {
  __nagriklensAnalyzeHashCache?: Map<string, AnalyzeResponse>;
};

const analyzeHashCache: Map<string, AnalyzeResponse> =
  globalAnalyzeCacheRef.__nagriklensAnalyzeHashCache ??
  (globalAnalyzeCacheRef.__nagriklensAnalyzeHashCache = new Map<
    string,
    AnalyzeResponse
  >());

function setBoundedCache(key: string, value: AnalyzeResponse): void {
  if (analyzeHashCache.has(key)) {
    analyzeHashCache.delete(key);
  } else if (analyzeHashCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = analyzeHashCache.keys().next().value;
    if (oldestKey !== undefined) {
      analyzeHashCache.delete(oldestKey);
    }
  }
  analyzeHashCache.set(key, value);
}

export async function POST(request: NextRequest) {
  const startedAt = Date.now();
  const clientIp = extractClientIp(request.headers);
  const rateDecision = apiRateLimiter.check(`analyze:${clientIp}`);

  if (!rateDecision.allowed) {
    return NextResponse.json(
      {
        error: "RATE_LIMITED",
        message: "Too many document analysis requests. Please wait briefly.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateDecision.retryAfterSeconds),
        },
      }
    );
  }

  let fileBytes: Uint8Array | null = null;
  let sourceMode: "UPLOAD" | "SAMPLE" = "UPLOAD";
  let resolvedSampleId: string | null = null;
  let rawLanguageInput: unknown = "en";

  const contentType = request.headers.get("content-type") ?? "";

  try {
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      rawLanguageInput =
        formData.get("targetLanguage") ?? formData.get("locale") ?? "en";

      const sampleField = formData.get("sampleId");
      const fileField = formData.get("file");

      if (typeof sampleField === "string" && sampleField.trim().length > 0) {
        resolvedSampleId = sampleField.trim();
        sourceMode = "SAMPLE";
      } else if (fileField instanceof File) {
        fileBytes = new Uint8Array(await fileField.arrayBuffer());
        sourceMode = "UPLOAD";
      } else {
        return NextResponse.json(
          {
            error: "MISSING_DOCUMENT",
            message: "Provide either a 'file' upload or a valid 'sampleId'.",
          },
          { status: 400 }
        );
      }
    } else if (contentType.includes("application/json")) {
      const body = (await request.json()) as Record<string, unknown>;
      rawLanguageInput = body.targetLanguage ?? body.locale ?? "en";
      if (typeof body.sampleId === "string" && body.sampleId.trim().length > 0) {
        resolvedSampleId = body.sampleId.trim();
        sourceMode = "SAMPLE";
      } else {
        return NextResponse.json(
          {
            error: "MISSING_DOCUMENT",
            message:
              "Use multipart/form-data for file uploads or provide a valid sampleId.",
          },
          { status: 400 }
        );
      }
    } else {
      return NextResponse.json(
        {
          error: "UNSUPPORTED_CONTENT_TYPE",
          message: "Expected multipart/form-data (file or sampleId).",
        },
        { status: 415 }
      );
    }
  } catch {
    return NextResponse.json(
      {
        error: "MALFORMED_REQUEST",
        message: "Could not read multipart form data or JSON payload.",
      },
      { status: 400 }
    );
  }

  const parsedLocale = SupportedLocaleSchema.safeParse(
    typeof rawLanguageInput === "string" ? rawLanguageInput.trim() : "en"
  );
  if (!parsedLocale.success) {
    return NextResponse.json(
      {
        error: "INVALID_LANGUAGE",
        message: "targetLanguage must be one of: en, mr, hi, ta.",
      },
      { status: 400 }
    );
  }
  const targetLanguage: SupportedLocale = parsedLocale.data;

  if (sourceMode === "SAMPLE" && resolvedSampleId) {
    const sampleMeta = getSampleDocumentById(resolvedSampleId);
    if (!sampleMeta) {
      return NextResponse.json(
        {
          error: "SAMPLE_NOT_FOUND",
          message: `Unknown sampleId '${resolvedSampleId}'.`,
        },
        { status: 404 }
      );
    }

    const sampleDiskPath = path.join(
      process.cwd(),
      "public",
      "samples",
      sampleMeta.pdfFileName
    );
    try {
      const sampleBuffer = await fs.readFile(sampleDiskPath);
      fileBytes = new Uint8Array(sampleBuffer);
    } catch {
      return NextResponse.json(
        {
          error: "SAMPLE_FILE_MISSING",
          message: `Sample PDF '${sampleMeta.pdfFileName}' not found on server.`,
        },
        { status: 500 }
      );
    }
  }

  if (!fileBytes) {
    return NextResponse.json(
      {
        error: "MISSING_DOCUMENT",
        message: "No document bytes received.",
      },
      { status: 400 }
    );
  }

  const validation = validateUploadedBytes(fileBytes);
  if (!validation.valid || !validation.detectedMimeType) {
    const statusMap = {
      EMPTY_FILE: 400,
      FILE_TOO_LARGE: 413,
      INVALID_MAGIC_BYTES: 415,
    } as const;
    const statusCode = validation.errorCode
      ? statusMap[validation.errorCode]
      : 400;
    return NextResponse.json(
      {
        error: validation.errorCode ?? "INVALID_FILE",
        message: validation.errorMessage ?? "File validation failed.",
      },
      { status: statusCode }
    );
  }

  const fileSha256 = createHash("sha256").update(fileBytes).digest("hex");
  const cacheKey = `${fileSha256}:${targetLanguage}`;
  const cachedHit = analyzeHashCache.get(cacheKey);

  if (cachedHit) {
    const cachedResponse = AnalyzeResponseSchema.parse({
      ...cachedHit,
      sourceMode,
      sampleId: resolvedSampleId,
      cached: true,
      processingTimeMs: Math.max(0, Date.now() - startedAt),
    });
    auditStore.save(cachedResponse);
    return NextResponse.json(cachedResponse);
  }

  try {
    const extractionOut = await extractDocumentWithGemini(
      fileBytes,
      validation.detectedMimeType
    );

    const auditResult = runDeterministicAudit(extractionOut.extractedDocument);

    const localizationOut = await localizeAuditReportWithGemini({
      extractedDocument: extractionOut.extractedDocument,
      auditResult,
      targetLanguage,
    });

    const modelSummary =
      extractionOut.modelUsed === localizationOut.modelUsed
        ? extractionOut.modelUsed
        : `${extractionOut.modelUsed}+${localizationOut.modelUsed}`;

    const freshResponse = AnalyzeResponseSchema.parse({
      auditId: `aud_${randomUUID().replace(new RegExp("-", "g"), "").slice(0, 20)}`,
      sourceMode,
      sampleId: resolvedSampleId,
      targetLanguage,
      cached: false,
      fileSha256,
      modelUsed: modelSummary,
      extractedDocument: extractionOut.extractedDocument,
      auditResult,
      guidance: localizationOut.guidance,
      createdAtISO: new Date().toISOString(),
      processingTimeMs: Math.max(0, Date.now() - startedAt),
    });

    setBoundedCache(cacheKey, freshResponse);
    auditStore.save(freshResponse);

    return NextResponse.json(freshResponse);
  } catch (error) {
    if (error instanceof GeminiServiceError) {
      return NextResponse.json(
        {
          error: error.code,
          message: error.message,
        },
        { status: error.statusCode }
      );
    }

    return NextResponse.json(
      {
        error: "ANALYZE_PIPELINE_ERROR",
        message:
          error instanceof Error
            ? error.message
            : "Unexpected error during document analysis.",
      },
      { status: 500 }
    );
  }
}
