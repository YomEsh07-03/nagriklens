import { describe, expect, it } from "vitest";
import { generateFormalLetterPdf } from "@/lib/pdf/generate-letter";

describe("pdf-generator formal A4 dispute letter suite", () => {
  it("generates non-empty PDF binary starting with %PDF- magic header", async () => {
    const pdfBytes = await generateFormalLetterPdf({
      locale: "en",
      letterTemplate: "BILLING_DISPUTE",
      senderName: "Yomesh Citizen",
      senderContactLine: "Kothrud, Pune - 411038",
      recipientOrganization:
        "Billing Superintendent, Deccan Civic Care Hospital, Pune",
      referenceNumber: "DCC-PUN-2026-8841",
      documentDateISO: "2026-12-04",
      subject:
        "Formal Dispute of +₹4,500 Grand Total Error and Duplicate ₹2,400 PPE Consumable",
      body: "Please verify that itemized rows sum to ₹48,200 (Tax ₹0) whereas the printed Grand Total demands ₹52,700.",
      selectedFindings: [
        {
          findingId: "FIND-TOTAL-MATH-01",
          ruleId: "BILL-MATH-03",
          findingType: "TOTAL_MISMATCH",
          severity: "CRITICAL",
          title: "Grand Total Overcharge: +Rs. 4,500",
          explanation:
            "Itemized sum Rs. 48,200 vs printed Grand Total Rs. 52,700.",
          expectedPaise: 4_820_000,
          printedPaise: 5_270_000,
          deltaPaise: 450_000,
          daysRemaining: null,
          urgencyBand: "NONE",
          relatedIds: ["LINE-01"],
          sourceAnchors: ["Page 1, Summary"],
          verbatimEvidence: "NET PAYABLE GRAND TOTAL: Rs. 52,700.00",
        },
      ],
      totalDisputedPaise: 450_000,
      requestedActionSummary:
        "Issue a rectified final discharge invoice prior to settlement.",
    });

    expect(pdfBytes.byteLength).toBeGreaterThan(500);
    const headerAscii = Buffer.from(pdfBytes.subarray(0, 5)).toString("ascii");
    expect(headerAscii).toBe("%PDF-");
  });
});
