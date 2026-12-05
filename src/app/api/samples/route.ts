import { NextRequest, NextResponse } from "next/server";
import {
  getSampleDocumentById,
  SAMPLE_DOCUMENTS,
} from "@/data/sample-documents";

export async function GET(request: NextRequest) {
  const sampleId = request.nextUrl.searchParams.get("id");

  if (sampleId) {
    const found = getSampleDocumentById(sampleId);
    if (!found) {
      return NextResponse.json(
        {
          error: "SAMPLE_NOT_FOUND",
          message: `Unknown sample id "${sampleId}".`,
        },
        { status: 404 }
      );
    }
    return NextResponse.json({ sample: found });
  }

  const publicSamples = SAMPLE_DOCUMENTS.map(
    ({ fallbackExtractedDocument: _fallback, ...summary }) => summary
  );

  return NextResponse.json({ samples: publicSamples });
}
