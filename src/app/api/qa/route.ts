import { NextRequest, NextResponse } from "next/server";
import { GeminiServiceError } from "@/lib/ai/gemini-client";
import { answerGroundedQuestionWithGemini } from "@/lib/ai/grounded-qa";
import { auditStore } from "@/lib/db/store";
import { QARequestSchema } from "@/lib/schemas";
import {
  apiRateLimiter,
  extractClientIp,
} from "@/lib/security/file-validator";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const clientIp = extractClientIp(request.headers);
  const rateDecision = apiRateLimiter.check(`qa:${clientIp}`);

  if (!rateDecision.allowed) {
    return NextResponse.json(
      {
        error: "RATE_LIMITED",
        message: "Too many Q&A requests. Please retry in a moment.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateDecision.retryAfterSeconds),
        },
      }
    );
  }

  let bodyJson: unknown;
  try {
    bodyJson = await request.json();
  } catch {
    return NextResponse.json(
      {
        error: "INVALID_JSON",
        message: "Request body must be valid JSON.",
      },
      { status: 400 }
    );
  }

  const parsed = QARequestSchema.safeParse(bodyJson);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "VALIDATION_ERROR",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const targetLanguage =
    parsed.data.targetLanguage ?? parsed.data.locale ?? "en";

  let extractedDocument = parsed.data.extractedDocument;
  let auditResult = parsed.data.auditResult;

  if ((!extractedDocument || !auditResult) && parsed.data.auditId) {
    const stored = auditStore.getById(parsed.data.auditId);
    if (stored) {
      extractedDocument = extractedDocument ?? stored.extractedDocument;
      auditResult = auditResult ?? stored.auditResult;
    }
  }

  if (!extractedDocument || !auditResult) {
    return NextResponse.json(
      {
        error: "MISSING_AUDIT_CONTEXT",
        message:
          "Provide a valid auditId saved in session or include extractedDocument and auditResult in request body.",
      },
      { status: 404 }
    );
  }

  try {
    const qaResponse = await answerGroundedQuestionWithGemini({
      question: parsed.data.question,
      targetLanguage,
      extractedDocument,
      auditResult,
      history: parsed.data.history,
    });

    return NextResponse.json(qaResponse);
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
        error: "QA_PIPELINE_ERROR",
        message:
          error instanceof Error
            ? error.message
            : "Unexpected error during grounded Q&A.",
      },
      { status: 500 }
    );
  }
}
