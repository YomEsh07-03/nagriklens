import { PDFDocument, PDFFont, PDFPage, rgb, StandardFonts } from "pdf-lib";
import { formatRupeesFromPaise } from "@/lib/auditor/math-verifier";
import { LetterPdfRequest, LetterPdfRequestSchema } from "@/lib/schemas";

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;
const MARGIN_X = 50;
const TOP_Y = A4_HEIGHT - 52;
const BOTTOM_RESERVE_Y = 76;
const CONTENT_WIDTH = A4_WIDTH - MARGIN_X * 2;

const rupeeSymbolPattern = new RegExp("\\u20B9", "g");
const emDashPattern = new RegExp("[\\u2014\\u2013]", "g");
const smartDoubleQuotePattern = new RegExp("[\\u201C\\u201D]", "g");
const smartSingleQuotePattern = new RegExp("[\\u2018\\u2019]", "g");
const arrowPattern = new RegExp("\\u2192", "g");
const bulletPattern = new RegExp("\\u2022", "g");
const nonPrintableAsciiPattern = new RegExp("[^\\x20-\\x7E\\n]", "g");

export function toPdfSafeAscii(input: string): string {
  return input
    .replace(rupeeSymbolPattern, "Rs. ")
    .replace(emDashPattern, " - ")
    .replace(smartDoubleQuotePattern, '"')
    .replace(smartSingleQuotePattern, "'")
    .replace(arrowPattern, "->")
    .replace(bulletPattern, "*")
    .replace(nonPrintableAsciiPattern, "");
}

export function wrapTextToLines(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const safeText = toPdfSafeAscii(text);
  const paragraphs = safeText.split("\n");
  const lines: string[] = [];

  for (const rawParagraph of paragraphs) {
    const trimmed = rawParagraph.trim();
    if (!trimmed) {
      lines.push("");
      continue;
    }

    const words = trimmed.split(new RegExp("\\s+"));
    let currentLine = "";

    for (const word of words) {
      const candidate = currentLine ? `${currentLine} ${word}` : word;
      const width = font.widthOfTextAtSize(candidate, fontSize);
      if (width <= maxWidth) {
        currentLine = candidate;
      } else {
        if (currentLine) {
          lines.push(currentLine);
        }
        currentLine = word;
      }
    }

    if (currentLine) {
      lines.push(currentLine);
    }
  }

  return lines;
}

function drawFooter(
  page: PDFPage,
  pageNumber: number,
  totalPages: number,
  regularFont: PDFFont,
  boldFont: PDFFont
): void {
  page.drawLine({
    start: { x: MARGIN_X, y: 54 },
    end: { x: A4_WIDTH - MARGIN_X, y: 54 },
    thickness: 0.75,
    color: rgb(0.8, 0.84, 0.88),
  });

  page.drawText(
    "NON-LEGAL-ADVICE NOTICE: Prepared via NagrikLens Civic Auditor for citizen administrative",
    {
      x: MARGIN_X,
      y: 41,
      size: 7.8,
      font: boldFont,
      color: rgb(0.28, 0.33, 0.41),
    }
  );
  page.drawText(
    "representation and mathematical verification only. Not formal legal counsel or statutory adjudication.",
    {
      x: MARGIN_X,
      y: 30,
      size: 7.8,
      font: regularFont,
      color: rgb(0.39, 0.45, 0.55),
    }
  );

  const pageLabel = `Page ${pageNumber} of ${totalPages}`;
  const labelWidth = regularFont.widthOfTextAtSize(pageLabel, 8);
  page.drawText(pageLabel, {
    x: A4_WIDTH - MARGIN_X - labelWidth,
    y: 30,
    size: 8,
    font: regularFont,
    color: rgb(0.39, 0.45, 0.55),
  });
}

export async function generateFormalLetterPdf(
  rawInput: LetterPdfRequest
): Promise<Uint8Array> {
  const input = LetterPdfRequestSchema.parse(rawInput);
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(toPdfSafeAscii(input.subject));
  pdfDoc.setCreator("NagrikLens Civic Auditor");

  const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  let currentPage = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
  let cursorY = TOP_Y;

  const ensureVerticalSpace = (neededHeight: number) => {
    if (cursorY - neededHeight < BOTTOM_RESERVE_Y) {
      currentPage = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
      cursorY = TOP_Y;
    }
  };

  const drawWrappedBlock = (
    text: string,
    font: PDFFont,
    fontSize: number,
    lineHeight: number,
    color = rgb(0.06, 0.09, 0.16),
    indentX = 0
  ) => {
    const wrapped = wrapTextToLines(
      text,
      font,
      fontSize,
      CONTENT_WIDTH - indentX
    );
    for (const line of wrapped) {
      if (line === "") {
        cursorY -= lineHeight * 0.6;
        continue;
      }
      ensureVerticalSpace(lineHeight);
      currentPage.drawText(line, {
        x: MARGIN_X + indentX,
        y: cursorY,
        size: fontSize,
        font,
        color,
      });
      cursorY -= lineHeight;
    }
  };

  const templateBannerMap: Record<LetterPdfRequest["letterTemplate"], string> = {
    BILLING_DISPUTE: "FORMAL ITEMIZED BILLING DISPUTE & RECONCILIATION REQUEST",
    UTILITY_STAY_CLARIFICATION:
      "URGENT UTILITY ARREARS CLARIFICATION & DISCONNECTION STAY REQUEST",
    RENTAL_CLAUSE_AMENDMENT:
      "PRE-EXECUTION LEAVE & LICENSE CLAUSE AMENDMENT REQUEST",
    WELFARE_RECONSIDERATION:
      "CITIZEN WELFARE APPLICATION CLARIFICATION & RECONSIDERATION APPEAL",
  };

  currentPage.drawRectangle({
    x: MARGIN_X,
    y: cursorY - 22,
    width: CONTENT_WIDTH,
    height: 28,
    color: rgb(0.06, 0.09, 0.16),
  });
  currentPage.drawText(templateBannerMap[input.letterTemplate], {
    x: MARGIN_X + 12,
    y: cursorY - 12,
    size: 9.5,
    font: boldFont,
    color: rgb(1, 1, 1),
  });
  cursorY -= 44;

  const letterDate = input.documentDateISO || new Date().toISOString().slice(0, 10);
  drawWrappedBlock(`Date: ${letterDate}`, boldFont, 10, 14);
  if (input.referenceNumber) {
    drawWrappedBlock(
      `Document / Account Reference: ${input.referenceNumber}`,
      boldFont,
      10,
      14
    );
  }
  cursorY -= 8;

  drawWrappedBlock("To,", boldFont, 10.5, 14);
  drawWrappedBlock(input.recipientOrganization, boldFont, 10.5, 15);
  cursorY -= 8;

  drawWrappedBlock("From,", boldFont, 10, 14);
  drawWrappedBlock(input.senderName, regularFont, 10, 14);
  if (input.senderContactLine) {
    drawWrappedBlock(input.senderContactLine, regularFont, 9.5, 13, rgb(0.28, 0.33, 0.41));
  }
  cursorY -= 10;

  ensureVerticalSpace(32);
  currentPage.drawLine({
    start: { x: MARGIN_X, y: cursorY + 4 },
    end: { x: A4_WIDTH - MARGIN_X, y: cursorY + 4 },
    thickness: 0.75,
    color: rgb(0.8, 0.84, 0.88),
  });
  cursorY -= 12;

  drawWrappedBlock(`Subject: ${input.subject}`, boldFont, 11, 16, rgb(0.02, 0.37, 0.27));
  if (input.totalDisputedPaise !== null && input.totalDisputedPaise > 0) {
    drawWrappedBlock(
      `Total Disputed / Flagged Amount: ${formatRupeesFromPaise(input.totalDisputedPaise)}`,
      boldFont,
      10,
      15,
      rgb(0.73, 0.11, 0.11)
    );
  }
  cursorY -= 8;

  drawWrappedBlock("Respected Authority,", boldFont, 10.5, 16);
  cursorY -= 2;
  drawWrappedBlock(input.body, regularFont, 10.2, 15);
  cursorY -= 10;

  if (input.selectedFindings.length > 0) {
    ensureVerticalSpace(36);
    drawWrappedBlock(
      "Deterministic Audit & Verbatim Document Findings:",
      boldFont,
      10.5,
      16,
      rgb(0.06, 0.09, 0.16)
    );
    cursorY -= 2;

    input.selectedFindings.forEach((finding, idx) => {
      ensureVerticalSpace(48);
      drawWrappedBlock(
        `${idx + 1}. [${finding.ruleId} | ${finding.severity}] ${finding.title}`,
        boldFont,
        9.8,
        14,
        rgb(0.06, 0.09, 0.16),
        6
      );
      drawWrappedBlock(
        finding.explanation,
        regularFont,
        9.4,
        13.5,
        rgb(0.2, 0.25, 0.33),
        14
      );
      drawWrappedBlock(
        `Source (${finding.sourceAnchors.join(", ")}): "${finding.verbatimEvidence}"`,
        regularFont,
        8.8,
        13,
        rgb(0.35, 0.4, 0.48),
        14
      );
      cursorY -= 4;
    });
  }

  if (input.requestedActionSummary.trim().length > 0) {
    cursorY -= 4;
    ensureVerticalSpace(36);
    drawWrappedBlock("Requested Administrative Action / Relief:", boldFont, 10.2, 15);
    drawWrappedBlock(input.requestedActionSummary, regularFont, 10, 14.5);
  }

  cursorY -= 16;
  ensureVerticalSpace(64);
  drawWrappedBlock("Yours faithfully,", regularFont, 10.2, 16);
  cursorY -= 18;
  drawWrappedBlock("_______________________________", regularFont, 10, 14);
  drawWrappedBlock(
    `${input.senderName} (Signature & Date)`,
    boldFont,
    10,
    14
  );

  const pages = pdfDoc.getPages();
  pages.forEach((pg, index) => {
    drawFooter(pg, index + 1, pages.length, regularFont, boldFont);
  });

  return pdfDoc.save();
}
