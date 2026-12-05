import { NextRequest, NextResponse } from "next/server";
import { generateFormalLetterPdf } from "@/lib/pdf/generate-letter";
import { LetterPdfRequestSchema } from "@/lib/schemas";
import {
  apiRateLimiter,
  extractClientIp,
} from "@/lib/security/file-validator";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const clientIp = extractClientIp(request.headers);
  const rateDecision = apiRateLimiter.check(`pdf:${clientIp}`);

  if (!rateDecision.allowed) {
    return NextResponse.json(
      {
        error: "RATE_LIMITED",
        message: "Too many PDF export requests. Please retry shortly.",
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

  const parsed = LetterPdfRequestSchema.safeParse(bodyJson);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "VALIDATION_ERROR",
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  try {
    const pdfBytes = await generateFormalLetterPdf(parsed.data);
    const safeRef = (parsed.data.referenceNumber || "document")
      .toLowerCase()
      .replace(new RegExp("[^a-z0-9\\-]+", "g"), "-")
      .slice(0, 36);

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="nagriklens-formal-letter-${safeRef}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      {
        error: "PDF_GENERATION_FAILED",
        message: "Failed to render formal letter PDF.",
      },
      { status: 500 }
    );
  }
}
