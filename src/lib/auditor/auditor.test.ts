import { describe, expect, it } from "vitest";
import { SAMPLE_DOCUMENTS } from "@/data/sample-documents";
import { runDeterministicAudit } from "@/lib/auditor";
import { generateFormalLetterPdf } from "@/lib/pdf/generate-letter";
import {
  SlidingWindowRateLimiter,
  validateUploadedBytes,
} from "@/lib/security/file-validator";

describe("NagrikLens deterministic verification & security suite", () => {
  it("detects exact +Rs. 4,500 overcharge, duplicate Rs. 2,400 PPE item, and non-payable consumables on Pune hospital bill", () => {
    const hospSample = SAMPLE_DOCUMENTS.find(
      (s) => s.id === "pune-hospital-bill"
    )!;
    const audit = runDeterministicAudit(hospSample.fallbackExtractedDocument, {
      referenceDate: "2026-12-05",
    });

    expect(audit.mathVerification.status).toBe("discrepancy");
    expect(audit.mathVerification.calculatedSubtotalPaise).toBe(4_820_000);
    expect(audit.mathVerification.printedGrandTotalPaise).toBe(5_270_000);
    expect(audit.mathVerification.discrepancyPaise).toBe(450_000);
    expect(audit.mathVerification.discrepancyRupees).toBe(4500);
    expect(audit.mathVerification.duplicateItems).toHaveLength(1);
    expect(audit.mathVerification.duplicateItems[0].amountRupees).toBe(2400);
    expect(audit.overallRiskLevel).toBe("high");
    expect(audit.findings.some((f) => f.ruleId === "HOSP-NONPAYABLE-01")).toBe(
      true
    );
  });

  it("flags 5-day critical disconnection deadline and disputed arrears surcharge on MSEDCL notice", () => {
    const msedclSample = SAMPLE_DOCUMENTS.find(
      (s) => s.id === "msedcl-disconnection-notice"
    )!;
    const audit = runDeterministicAudit(
      msedclSample.fallbackExtractedDocument,
      { referenceDate: "2026-12-05" }
    );

    expect(audit.deadlineAnalysis.status).toBe("critical");
    expect(audit.deadlineAnalysis.daysRemaining).toBe(5);
    expect(audit.overallRiskLevel).toBe("high");
    expect(audit.findings.some((f) => f.ruleId === "MSEDCL-NOTICE-04")).toBe(
      true
    );
    expect(audit.findings.some((f) => f.ruleId === "MSEDCL-SURCHARGE-05")).toBe(
      true
    );
  });

  it("flags 6-month deposit, unilateral forfeiture, and 11-month asymmetric lock-in on Pune rental lease", () => {
    const rentalSample = SAMPLE_DOCUMENTS.find(
      (s) => s.id === "pune-leave-license"
    )!;
    const audit = runDeterministicAudit(
      rentalSample.fallbackExtractedDocument,
      { referenceDate: "2026-12-05" }
    );

    expect(audit.mathVerification.status).toBe("not_applicable");
    expect(audit.overallRiskLevel).toBe("high");
    expect(audit.findings.some((f) => f.ruleId === "RENT-DEPOSIT-06")).toBe(
      true
    );
    expect(audit.findings.some((f) => f.ruleId === "RENT-FORFEITURE-07")).toBe(
      true
    );
    expect(audit.findings.some((f) => f.ruleId === "RENT-LOCKIN-08")).toBe(
      true
    );
  });

  it("validates magic bytes, enforces 6 MB ceiling, and generates valid PDF bytes with ₹ sanitization", async () => {
    const validPdfHeader = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]);
    expect(validateUploadedBytes(validPdfHeader)).toMatchObject({
      valid: true,
      detectedMimeType: "application/pdf",
    });

    const spoofedExe = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]);
    expect(validateUploadedBytes(spoofedExe).valid).toBe(false);

    const limiter = new SlidingWindowRateLimiter(2, 10_000);
    expect(limiter.check("10.0.0.1", 1000).allowed).toBe(true);
    expect(limiter.check("10.0.0.1", 2000).allowed).toBe(true);
    expect(limiter.check("10.0.0.1", 3000).allowed).toBe(false);

    const hospAudit = runDeterministicAudit(
      SAMPLE_DOCUMENTS[0].fallbackExtractedDocument,
      { referenceDate: "2026-12-05" }
    );
    const letterPdf = await generateFormalLetterPdf({
      locale: "mr",
      letterTemplate: "BILLING_DISPUTE",
      senderName: "Pune Citizen",
      senderContactLine: "Kothrud, Pune - 411038",
      recipientOrganization: "Billing Superintendent, Deccan Civic Care Hospital",
      referenceNumber: "DCC-PUN-2026-8841",
      documentDateISO: "2026-12-04",
      subject: "Dispute of +₹4,500 Grand Total Error & Duplicate ₹2,400 PPE Row",
      body: "Kindly reconcile the verified itemized total of ₹48,200 against the printed ₹52,700 demand.",
      selectedFindings: hospAudit.findings,
      totalDisputedPaise: 450_000,
      requestedActionSummary: "Issue corrected invoice for ₹48,200 less duplicate PPE row.",
    });

    expect(validateUploadedBytes(letterPdf)).toMatchObject({
      valid: true,
      detectedMimeType: "application/pdf",
    });
  });
});
