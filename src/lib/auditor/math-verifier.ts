import {
  DuplicateLineItemMatch,
  ExtractedDocument,
  LineItemMathError,
  MathVerificationResult,
  MathVerificationResultSchema,
} from "@/lib/schemas";

export const ROUNDING_TOLERANCE_PAISE = 100;

const nonAlphaNumericPattern = new RegExp("[^a-z0-9\\s]", "g");
const whitespaceCollapsePattern = new RegExp("\\s+", "g");

export function normalizeDescriptionForComparison(raw: string): string {
  return raw
    .toLowerCase()
    .replace(nonAlphaNumericPattern, " ")
    .replace(whitespaceCollapsePattern, " ")
    .trim();
}

export function paiseToRupeesExact(paise: number): number {
  return Math.round(paise) / 100;
}

export function formatRupeesFromPaise(paise: number): string {
  const sign = paise < 0 ? "-" : "";
  const absPaise = Math.abs(Math.trunc(paise));
  const wholeRupees = Math.floor(absPaise / 100);
  const remainderPaise = absPaise % 100;
  const formattedWhole = wholeRupees.toLocaleString("en-IN");
  if (remainderPaise === 0) {
    return `${sign}Rs. ${formattedWhole}`;
  }
  return `${sign}Rs. ${formattedWhole}.${String(remainderPaise).padStart(2, "0")}`;
}

export function verifyDocumentMath(
  doc: Pick<
    ExtractedDocument,
    | "lineItems"
    | "printedSubtotalPaise"
    | "printedTaxPaise"
    | "printedDiscountPaise"
    | "printedGrandTotalPaise"
  >
): MathVerificationResult {
  const hasLineItems = doc.lineItems.length > 0;
  const hasPrintedTotals =
    doc.printedGrandTotalPaise !== null || doc.printedSubtotalPaise !== null;

  if (!hasLineItems && !hasPrintedTotals) {
    return MathVerificationResultSchema.parse({
      status: "not_applicable",
      calculatedSubtotalPaise: null,
      printedSubtotalPaise: null,
      printedTaxPaise: doc.printedTaxPaise,
      printedDiscountPaise: doc.printedDiscountPaise,
      expectedGrandTotalPaise: null,
      printedGrandTotalPaise: null,
      discrepancyPaise: 0,
      discrepancyRupees: 0,
      withinRoundingTolerance: true,
      lineItemErrors: [],
      duplicateItems: [],
    });
  }

  const lineItemErrors: LineItemMathError[] = [];
  let calculatedSubtotalPaise = 0;

  const duplicateBuckets = new Map<
    string,
    {
      normalizedDescription: string;
      amountPaise: number;
      items: typeof doc.lineItems;
    }
  >();

  for (const item of doc.lineItems) {
    const itemPrintedPaise = Math.trunc(item.printedAmountPaise);
    calculatedSubtotalPaise += itemPrintedPaise;

    if (item.unitRatePaise !== null) {
      const unitPaise = Math.trunc(item.unitRatePaise);
      const quantityMilli = Math.round(item.quantity * 1000);
      const expectedLineTotalPaise = Math.round(
        (quantityMilli * unitPaise) / 1000
      );
      const deltaPaise = itemPrintedPaise - expectedLineTotalPaise;

      if (Math.abs(deltaPaise) > ROUNDING_TOLERANCE_PAISE) {
        lineItemErrors.push({
          lineId: item.lineId,
          rowNumber: item.rowNumber,
          description: item.rawDescription,
          quantity: item.quantity,
          unitRatePaise: unitPaise,
          expectedLineTotalPaise,
          printedLineTotalPaise: itemPrintedPaise,
          deltaPaise,
          sourceAnchor: item.sourceAnchor,
          verbatimQuote: item.verbatimQuote,
        });
      }
    }

    const normalizedDesc = normalizeDescriptionForComparison(
      item.rawDescription
    );
    if (normalizedDesc.length > 0 && itemPrintedPaise > 0) {
      const bucketKey = `${normalizedDesc}::${itemPrintedPaise}`;
      const existing = duplicateBuckets.get(bucketKey);
      if (existing) {
        existing.items.push(item);
      } else {
        duplicateBuckets.set(bucketKey, {
          normalizedDescription: normalizedDesc,
          amountPaise: itemPrintedPaise,
          items: [item],
        });
      }
    }
  }

  const duplicateItems: DuplicateLineItemMatch[] = [];
  for (const bucket of duplicateBuckets.values()) {
    if (bucket.items.length >= 2) {
      duplicateItems.push({
        normalizedDescription: bucket.normalizedDescription,
        amountPaise: bucket.amountPaise,
        amountRupees: paiseToRupeesExact(bucket.amountPaise),
        lineIds: bucket.items.map((entry) => entry.lineId),
        rowNumbers: bucket.items.map((entry) => entry.rowNumber),
        sourceAnchors: bucket.items.map((entry) => entry.sourceAnchor),
        verbatimQuote: bucket.items[0].verbatimQuote,
      });
    }
  }

  const taxPaise = Math.trunc(doc.printedTaxPaise ?? 0);
  const discountPaise = Math.trunc(doc.printedDiscountPaise ?? 0);
  const baseSubtotalPaise = hasLineItems
    ? calculatedSubtotalPaise
    : Math.trunc(doc.printedSubtotalPaise ?? 0);

  const expectedGrandTotalPaise = Math.max(
    0,
    baseSubtotalPaise + taxPaise - discountPaise
  );

  let discrepancyPaise = 0;
  if (doc.printedGrandTotalPaise !== null) {
    discrepancyPaise =
      Math.trunc(doc.printedGrandTotalPaise) - expectedGrandTotalPaise;
  } else if (doc.printedSubtotalPaise !== null && hasLineItems) {
    discrepancyPaise =
      Math.trunc(doc.printedSubtotalPaise) - calculatedSubtotalPaise;
  }

  const withinRoundingTolerance =
    Math.abs(discrepancyPaise) <= ROUNDING_TOLERANCE_PAISE;

  const hasAnyDiscrepancy =
    !withinRoundingTolerance ||
    lineItemErrors.length > 0 ||
    duplicateItems.length > 0;

  return MathVerificationResultSchema.parse({
    status: hasAnyDiscrepancy ? "discrepancy" : "verified",
    calculatedSubtotalPaise: hasLineItems ? calculatedSubtotalPaise : null,
    printedSubtotalPaise: doc.printedSubtotalPaise,
    printedTaxPaise: doc.printedTaxPaise,
    printedDiscountPaise: doc.printedDiscountPaise,
    expectedGrandTotalPaise,
    printedGrandTotalPaise: doc.printedGrandTotalPaise,
    discrepancyPaise,
    discrepancyRupees: paiseToRupeesExact(discrepancyPaise),
    withinRoundingTolerance,
    lineItemErrors,
    duplicateItems,
  });
}
