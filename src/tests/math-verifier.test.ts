import { describe, expect, it } from "vitest";
import { verifyDocumentMath } from "@/lib/auditor/math-verifier";
import type { ExtractedLineItem } from "@/lib/schemas";

function makeItem(
  overrides: Partial<ExtractedLineItem> & { rowNumber: number }
): ExtractedLineItem {
  const { rowNumber: row, ...rest } = overrides;
  return {
    lineId: `LINE-0${row}`,
    rowNumber: row,
    rawDescription: `Service Item ${row}`,
    normalizedKey: `service item ${row}`,
    billingCode: `CODE-${row}`,
    serviceDateISO: "2026-12-04",
    quantity: 1,
    unitRatePaise: 100_000,
    printedAmountPaise: 100_000,
    sourceAnchor: `Page 1, Row ${row}`,
    verbatimQuote: `Row ${row} quote`,
    ...rest,
  };
}

describe("math-verifier integer-paise deterministic suite", () => {
  it("verifies a clean matching bill including Rs. 1.00 rounding tolerance", () => {
    const result = verifyDocumentMath({
      lineItems: [
        makeItem({
          rowNumber: 1,
          quantity: 2,
          unitRatePaise: 250_000,
          printedAmountPaise: 500_000,
        }),
        makeItem({
          rowNumber: 2,
          quantity: 1,
          unitRatePaise: 320_000,
          printedAmountPaise: 320_000,
        }),
      ],
      printedSubtotalPaise: 820_000,
      printedTaxPaise: 41_000,
      printedDiscountPaise: 10_000,
      printedGrandTotalPaise: 851_050,
    });

    expect(result.status).toBe("verified");
    expect(result.calculatedSubtotalPaise).toBe(820_000);
    expect(result.expectedGrandTotalPaise).toBe(851_000);
    expect(result.discrepancyPaise).toBe(50);
    expect(result.withinRoundingTolerance).toBe(true);
    expect(result.lineItemErrors).toHaveLength(0);
    expect(result.duplicateItems).toHaveLength(0);
  });

  it("catches the exact +Rs. 4,500 grand total overcharge", () => {
    const result = verifyDocumentMath({
      lineItems: [
        makeItem({
          rowNumber: 1,
          quantity: 1,
          unitRatePaise: 4_820_000,
          printedAmountPaise: 4_820_000,
        }),
      ],
      printedSubtotalPaise: 4_820_000,
      printedTaxPaise: 0,
      printedDiscountPaise: 0,
      printedGrandTotalPaise: 5_270_000,
    });

    expect(result.status).toBe("discrepancy");
    expect(result.calculatedSubtotalPaise).toBe(4_820_000);
    expect(result.discrepancyPaise).toBe(450_000);
    expect(result.discrepancyRupees).toBe(4500);
    expect(result.withinRoundingTolerance).toBe(false);
  });

  it("flags qty * unitPrice !== lineTotal mismatches", () => {
    const result = verifyDocumentMath({
      lineItems: [
        makeItem({
          rowNumber: 1,
          rawDescription: "ICU Bed Day Charge",
          quantity: 3,
          unitRatePaise: 400_000,
          printedAmountPaise: 1_500_000,
        }),
      ],
      printedSubtotalPaise: 1_500_000,
      printedTaxPaise: 0,
      printedDiscountPaise: 0,
      printedGrandTotalPaise: 1_500_000,
    });

    expect(result.status).toBe("discrepancy");
    expect(result.lineItemErrors).toHaveLength(1);
    expect(result.lineItemErrors[0]?.expectedLineTotalPaise).toBe(1_200_000);
    expect(result.lineItemErrors[0]?.printedLineTotalPaise).toBe(1_500_000);
    expect(result.lineItemErrors[0]?.deltaPaise).toBe(300_000);
  });

  it("detects duplicate consumable charges with normalized descriptions and identical amounts", () => {
    const result = verifyDocumentMath({
      lineItems: [
        makeItem({
          rowNumber: 1,
          rawDescription: "Surgical Gloves & PPE Consumables Pack",
          unitRatePaise: 240_000,
          printedAmountPaise: 240_000,
        }),
        makeItem({
          rowNumber: 2,
          rawDescription: "surgical gloves & ppe consumables pack!",
          unitRatePaise: 240_000,
          printedAmountPaise: 240_000,
        }),
      ],
      printedSubtotalPaise: 480_000,
      printedTaxPaise: 0,
      printedDiscountPaise: 0,
      printedGrandTotalPaise: 480_000,
    });

    expect(result.status).toBe("discrepancy");
    expect(result.duplicateItems).toHaveLength(1);
    expect(result.duplicateItems[0]?.amountPaise).toBe(240_000);
    expect(result.duplicateItems[0]?.amountRupees).toBe(2400);
    expect(result.duplicateItems[0]?.rowNumbers).toEqual([1, 2]);
  });

  it("handles 19.99 * 3 in integer paise with zero IEEE-754 floating-point drift", () => {
    const result = verifyDocumentMath({
      lineItems: [
        makeItem({
          rowNumber: 1,
          rawDescription: "Sterile Syringe Unit (Rs. 19.99 x 3)",
          quantity: 3,
          unitRatePaise: 1_999,
          printedAmountPaise: 5_997,
        }),
      ],
      printedSubtotalPaise: 5_997,
      printedTaxPaise: 0,
      printedDiscountPaise: 0,
      printedGrandTotalPaise: 5_997,
    });

    expect(result.status).toBe("verified");
    expect(result.calculatedSubtotalPaise).toBe(5_997);
    expect(result.expectedGrandTotalPaise).toBe(5_997);
    expect(result.discrepancyPaise).toBe(0);
    expect(result.discrepancyRupees).toBe(0);
    expect(result.lineItemErrors).toHaveLength(0);
  });

  it("returns not_applicable when document has no line items and no totals", () => {
    const result = verifyDocumentMath({
      lineItems: [],
      printedSubtotalPaise: null,
      printedTaxPaise: null,
      printedDiscountPaise: null,
      printedGrandTotalPaise: null,
    });

    expect(result.status).toBe("not_applicable");
    expect(result.calculatedSubtotalPaise).toBeNull();
    expect(result.expectedGrandTotalPaise).toBeNull();
  });
});
