import fs from "node:fs/promises";
import path from "node:path";
import { PDFDocument, PDFFont, PDFPage, rgb, StandardFonts } from "pdf-lib";

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 44;
const CONTENT_W = PAGE_W - MARGIN * 2;

function drawDemoStamp(
  page: PDFPage,
  boldFont: PDFFont,
  regularFont: PDFFont
): void {
  page.drawRectangle({
    x: MARGIN,
    y: PAGE_H - 54,
    width: CONTENT_W,
    height: 26,
    color: rgb(0.99, 0.95, 0.78),
    borderColor: rgb(0.85, 0.47, 0.02),
    borderWidth: 1.2,
  });
  page.drawText(
    "CURATED DEMO SAMPLE DOCUMENT  |  SYNTHETIC CIVIC AUDIT FIXTURE (NOT A REAL RECORD)",
    {
      x: MARGIN + 14,
      y: PAGE_H - 44,
      size: 8.8,
      font: boldFont,
      color: rgb(0.57, 0.25, 0.05),
    }
  );

  page.drawLine({
    start: { x: MARGIN, y: 46 },
    end: { x: PAGE_W - MARGIN, y: 46 },
    thickness: 0.75,
    color: rgb(0.78, 0.82, 0.87),
  });
  page.drawText(
    "CURATED DEMO SAMPLE DOCUMENT — Generated for NagrikLens Pune Metro Hackathon Stage-2 Demo",
    {
      x: MARGIN,
      y: 32,
      size: 8,
      font: regularFont,
      color: rgb(0.39, 0.45, 0.55),
    }
  );
}

function wrapLines(
  text: string,
  font: PDFFont,
  size: number,
  maxW: number
): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxW) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

async function buildHospitalBillPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const reg = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const page = doc.addPage([PAGE_W, PAGE_H]);

  drawDemoStamp(page, bold, reg);

  let y = PAGE_H - 86;
  page.drawText("DECCAN CIVIC CARE MULTI-SPECIALTY HOSPITAL", {
    x: MARGIN,
    y,
    size: 15,
    font: bold,
    color: rgb(0.06, 0.09, 0.16),
  });
  y -= 16;
  page.drawText(
    "Karve Road, Kothrud, Pune - 411038, Maharashtra  |  Billing Desk Tel: (020) 2540-0000",
    {
      x: MARGIN,
      y,
      size: 9.2,
      font: reg,
      color: rgb(0.28, 0.33, 0.41),
    }
  );
  y -= 24;

  page.drawRectangle({
    x: MARGIN,
    y: y - 46,
    width: CONTENT_W,
    height: 54,
    color: rgb(0.96, 0.97, 0.99),
    borderColor: rgb(0.79, 0.83, 0.88),
    borderWidth: 1,
  });
  page.drawText("INPATIENT FINAL DISCHARGE BILL CUM INVOICE", {
    x: MARGIN + 12,
    y: y - 10,
    size: 11,
    font: bold,
    color: rgb(0.06, 0.09, 0.16),
  });
  page.drawText(
    "Invoice Ref: DCC-PUN-2026-8841    |    Bill Date: 2026-12-04    |    Payment Due Date: 2026-12-12",
    {
      x: MARGIN + 12,
      y: y - 26,
      size: 9.2,
      font: reg,
      color: rgb(0.18, 0.23, 0.31),
    }
  );
  page.drawText(
    "Patient Name: Demo Citizen (Age 54)    |    Admission: 2026-12-01 to 2026-12-04    |    Currency: INR",
    {
      x: MARGIN + 12,
      y: y - 40,
      size: 9.2,
      font: reg,
      color: rgb(0.18, 0.23, 0.31),
    }
  );

  y -= 72;

  page.drawRectangle({
    x: MARGIN,
    y: y - 18,
    width: CONTENT_W,
    height: 24,
    color: rgb(0.06, 0.09, 0.16),
  });
  page.drawText("#", { x: MARGIN + 8, y: y - 10, size: 9, font: bold, color: rgb(1, 1, 1) });
  page.drawText("Code", { x: MARGIN + 28, y: y - 10, size: 9, font: bold, color: rgb(1, 1, 1) });
  page.drawText("Itemized Service / Consumable Description", {
    x: MARGIN + 92,
    y: y - 10,
    size: 9,
    font: bold,
    color: rgb(1, 1, 1),
  });
  page.drawText("Qty", { x: MARGIN + 336, y: y - 10, size: 9, font: bold, color: rgb(1, 1, 1) });
  page.drawText("Unit Rate", { x: MARGIN + 372, y: y - 10, size: 9, font: bold, color: rgb(1, 1, 1) });
  page.drawText("Line Total", { x: MARGIN + 442, y: y - 10, size: 9, font: bold, color: rgb(1, 1, 1) });

  y -= 40;

  const rows: Array<[string, string, string, string, string, string]> = [
    ["1", "WARD-101", "General Ward Bed & Nursing Care Charges", "3", "Rs. 4,500.00", "Rs. 13,500.00"],
    ["2", "OT-304", "Laparoscopic Procedure & OT Theatre Package", "1", "Rs. 18,500.00", "Rs. 18,500.00"],
    ["3", "CONS-210", "Surgeon & Anaesthetist Specialist Consultation Fee", "1", "Rs. 7,600.00", "Rs. 7,600.00"],
    ["4", "PPE-404", "Surgical Gloves & PPE Consumables Pack", "1", "Rs. 2,400.00", "Rs. 2,400.00"],
    ["5", "PHRM-512", "IV Fluids, Post-Op Antibiotics & Pharmacy Schedule", "1", "Rs. 3,800.00", "Rs. 3,800.00"],
    ["6", "PPE-404", "Surgical Gloves & PPE Consumables Pack", "1", "Rs. 2,400.00", "Rs. 2,400.00"],
  ];

  rows.forEach((row, idx) => {
    if (idx % 2 === 1) {
      page.drawRectangle({
        x: MARGIN,
        y: y - 8,
        width: CONTENT_W,
        height: 24,
        color: rgb(0.97, 0.98, 0.99),
      });
    }
    page.drawText(row[0], { x: MARGIN + 8, y, size: 9.2, font: reg, color: rgb(0.1, 0.14, 0.2) });
    page.drawText(row[1], { x: MARGIN + 28, y, size: 8.8, font: bold, color: rgb(0.2, 0.25, 0.33) });
    page.drawText(row[2], { x: MARGIN + 92, y, size: 9.2, font: reg, color: rgb(0.06, 0.09, 0.16) });
    page.drawText(row[3], { x: MARGIN + 340, y, size: 9.2, font: reg, color: rgb(0.1, 0.14, 0.2) });
    page.drawText(row[4], { x: MARGIN + 370, y, size: 9.2, font: reg, color: rgb(0.1, 0.14, 0.2) });
    page.drawText(row[5], { x: MARGIN + 438, y, size: 9.2, font: bold, color: rgb(0.06, 0.09, 0.16) });
    y -= 26;
  });

  y -= 10;
  page.drawLine({
    start: { x: MARGIN, y: y + 14 },
    end: { x: PAGE_W - MARGIN, y: y + 14 },
    thickness: 1,
    color: rgb(0.75, 0.8, 0.86),
  });

  page.drawRectangle({
    x: MARGIN + 250,
    y: y - 84,
    width: CONTENT_W - 250,
    height: 90,
    color: rgb(0.99, 0.96, 0.96),
    borderColor: rgb(0.86, 0.15, 0.15),
    borderWidth: 1.2,
  });

  page.drawText("Itemized Charges Subtotal:", {
    x: MARGIN + 262,
    y: y - 12,
    size: 9.5,
    font: reg,
    color: rgb(0.2, 0.25, 0.33),
  });
  page.drawText("Rs. 48,200.00", {
    x: MARGIN + 426,
    y: y - 12,
    size: 9.5,
    font: bold,
    color: rgb(0.2, 0.25, 0.33),
  });

  page.drawText("Applicable Tax (GST on Healthcare):", {
    x: MARGIN + 262,
    y: y - 30,
    size: 9.5,
    font: reg,
    color: rgb(0.2, 0.25, 0.33),
  });
  page.drawText("Rs. 0.00", {
    x: MARGIN + 426,
    y: y - 30,
    size: 9.5,
    font: bold,
    color: rgb(0.2, 0.25, 0.33),
  });

  page.drawText("Discount / Concession:", {
    x: MARGIN + 262,
    y: y - 48,
    size: 9.5,
    font: reg,
    color: rgb(0.2, 0.25, 0.33),
  });
  page.drawText("Rs. 0.00", {
    x: MARGIN + 426,
    y: y - 48,
    size: 9.5,
    font: bold,
    color: rgb(0.2, 0.25, 0.33),
  });

  page.drawText("NET PAYABLE GRAND TOTAL:", {
    x: MARGIN + 262,
    y: y - 70,
    size: 10.5,
    font: bold,
    color: rgb(0.75, 0.1, 0.1),
  });
  page.drawText("Rs. 52,700.00", {
    x: MARGIN + 422,
    y: y - 70,
    size: 11,
    font: bold,
    color: rgb(0.75, 0.1, 0.1),
  });

  y -= 116;
  const noteLines = wrapLines(
    "Billing Note: Full payment of Net Payable Grand Total Rs. 52,700.00 is mandatory at Counter 2 prior to issuance of final inpatient discharge gate pass. All ward consumables are non-refundable once billed.",
    reg,
    9.5,
    CONTENT_W
  );
  for (const ln of noteLines) {
    page.drawText(ln, { x: MARGIN, y, size: 9.5, font: reg, color: rgb(0.2, 0.25, 0.33) });
    y -= 14;
  }

  return doc.save();
}

async function buildMsedclNoticePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const reg = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const page = doc.addPage([PAGE_W, PAGE_H]);

  drawDemoStamp(page, bold, reg);

  let y = PAGE_H - 86;
  page.drawText(
    "MAHARASHTRA STATE ELECTRICITY DISTRIBUTION CO. LTD. (MSEDCL)",
    {
      x: MARGIN,
      y,
      size: 13.5,
      font: bold,
      color: rgb(0.06, 0.09, 0.16),
    }
  );
  y -= 16;
  page.drawText(
    "Kothrud Subdivision Office, Pune Urban Circle, Maharashtra - 411038",
    {
      x: MARGIN,
      y,
      size: 9.5,
      font: reg,
      color: rgb(0.28, 0.33, 0.41),
    }
  );
  y -= 26;

  page.drawRectangle({
    x: MARGIN,
    y: y - 44,
    width: CONTENT_W,
    height: 52,
    color: rgb(0.99, 0.94, 0.94),
    borderColor: rgb(0.86, 0.15, 0.15),
    borderWidth: 1.4,
  });
  page.drawText(
    "URGENT ARREARS DEMAND & SUPPLY DISCONNECTION NOTICE (5-DAY CUTOFF)",
    {
      x: MARGIN + 12,
      y: y - 10,
      size: 10.8,
      font: bold,
      color: rgb(0.72, 0.1, 0.1),
    }
  );
  page.drawText(
    "Notice Ref: MSEDCL-PUN-2026-449102   |   Issue Date: 2026-12-05   |   Cutoff Deadline: 2026-12-10",
    {
      x: MARGIN + 12,
      y: y - 26,
      size: 9.2,
      font: bold,
      color: rgb(0.15, 0.18, 0.24),
    }
  );
  page.drawText(
    "Consumer No: 170014892301 (Tariff LT-I Domestic)   |   Premises: Flat 302, Paud Road, Kothrud, Pune",
    {
      x: MARGIN + 12,
      y: y - 39,
      size: 9,
      font: reg,
      color: rgb(0.25, 0.3, 0.38),
    }
  );

  y -= 72;

  const p1 = wrapLines(
    "OPERATIVE NOTICE PARAGRAPH 1 (5-DAY DISCONNECTION DEADLINE): Take notice under Section 56 of the Electricity Act, 2003 that unless total demanded arrears of Rs. 10,350.00 are paid in full within FIVE (5) CALENDAR DAYS on or before 2026-12-10 (10 December 2026), your domestic electricity supply shall be disconnected without further intimation.",
    bold,
    9.8,
    CONTENT_W
  );
  for (const ln of p1) {
    page.drawText(ln, { x: MARGIN, y, size: 9.8, font: bold, color: rgb(0.08, 0.11, 0.18) });
    y -= 14.5;
  }

  y -= 12;
  page.drawRectangle({
    x: MARGIN,
    y: y - 18,
    width: CONTENT_W,
    height: 22,
    color: rgb(0.06, 0.09, 0.16),
  });
  page.drawText("#", { x: MARGIN + 8, y: y - 11, size: 9, font: bold, color: rgb(1, 1, 1) });
  page.drawText("Code", { x: MARGIN + 30, y: y - 11, size: 9, font: bold, color: rgb(1, 1, 1) });
  page.drawText("Demand Component Description", { x: MARGIN + 104, y: y - 11, size: 9, font: bold, color: rgb(1, 1, 1) });
  page.drawText("Amount (INR)", { x: MARGIN + 424, y: y - 11, size: 9, font: bold, color: rgb(1, 1, 1) });

  y -= 36;
  const items: Array<[string, string, string, string]> = [
    ["1", "LT-I-DOM", "Current Cycle Domestic Energy Charges (210 kWh)", "Rs. 1,980.00"],
    ["2", "WHL-02", "Fixed Demand & Wheeling Charges", "Rs. 420.00"],
    ["3", "ARR-LUMP", "Unitemized Past Arrears Lump-Sum Adjustment (FY 2024-25)", "Rs. 6,500.00"],
    ["4", "DPC-99", "Disputed Delayed Payment Surcharge & Assessment Interest", "Rs. 1,450.00"],
  ];

  for (const row of items) {
    page.drawText(row[0], { x: MARGIN + 8, y, size: 9.2, font: reg, color: rgb(0.1, 0.14, 0.2) });
    page.drawText(row[1], { x: MARGIN + 30, y, size: 8.8, font: bold, color: rgb(0.2, 0.25, 0.33) });
    page.drawText(row[2], { x: MARGIN + 104, y, size: 9.2, font: reg, color: rgb(0.06, 0.09, 0.16) });
    page.drawText(row[3], { x: MARGIN + 424, y, size: 9.2, font: bold, color: rgb(0.06, 0.09, 0.16) });
    y -= 24;
  }

  y -= 6;
  page.drawLine({
    start: { x: MARGIN, y: y + 12 },
    end: { x: PAGE_W - MARGIN, y: y + 12 },
    thickness: 1,
    color: rgb(0.75, 0.8, 0.86),
  });
  page.drawText("Tax / Duty Adjustment: Rs. 0.00    |    TOTAL ARREARS PAYABLE BY 2026-12-10: Rs. 10,350.00", {
    x: MARGIN,
    y: y - 6,
    size: 10.2,
    font: bold,
    color: rgb(0.72, 0.1, 0.1),
  });

  y -= 34;
  const p2 = wrapLines(
    "OPERATIVE NOTICE PARAGRAPH 2 (ARREARS SURCHARGE & PENALTY): Past arrears lump-sum adjustment (Rs. 6,500.00) and compounding penal interest surcharge (Rs. 1,450.00) are demanded at the sole discretion of subdivision billing records. Partial payment of current energy charges will not be accepted at cash counter without written stay order.",
    reg,
    9.5,
    CONTENT_W
  );
  for (const ln of p2) {
    page.drawText(ln, { x: MARGIN, y, size: 9.5, font: reg, color: rgb(0.18, 0.23, 0.31) });
    y -= 14;
  }

  return doc.save();
}

async function buildPuneRentalPdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const reg = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const page = doc.addPage([PAGE_W, PAGE_H]);

  drawDemoStamp(page, bold, reg);

  let y = PAGE_H - 86;
  page.drawText("RESIDENTIAL LEAVE AND LICENSE AGREEMENT (KEY CLAUSES EXCERPT)", {
    x: MARGIN,
    y,
    size: 13.5,
    font: bold,
    color: rgb(0.06, 0.09, 0.16),
  });
  y -= 16;
  page.drawText(
    "Property Location: Baner-Balewadi High Street Corridor, Pune - 411045, Maharashtra",
    {
      x: MARGIN,
      y,
      size: 9.5,
      font: reg,
      color: rgb(0.28, 0.33, 0.41),
    }
  );
  y -= 24;

  page.drawRectangle({
    x: MARGIN,
    y: y - 38,
    width: CONTENT_W,
    height: 46,
    color: rgb(0.96, 0.97, 0.99),
    borderColor: rgb(0.78, 0.83, 0.88),
    borderWidth: 1,
  });
  page.drawText(
    "Draft Ref: PUNE-LL-2026-BNR-309   |   Draft Date: 2026-12-05   |   Execution Deadline: 2026-12-15",
    {
      x: MARGIN + 12,
      y: y - 12,
      size: 9.2,
      font: bold,
      color: rgb(0.1, 0.14, 0.2),
    }
  );
  page.drawText(
    "Term: 11 Months   |   Monthly License Fee: Rs. 25,000/-   |   Demanded Security Deposit: Rs. 1,50,000/- (6 Months)",
    {
      x: MARGIN + 12,
      y: y - 28,
      size: 9.2,
      font: reg,
      color: rgb(0.2, 0.25, 0.33),
    }
  );

  y -= 64;

  const clauses: Array<{ heading: string; body: string }> = [
    {
      heading: "CLAUSE 4 — SECURITY DEPOSIT (SIX MONTHS' LICENSE FEE):",
      body: "The Licensee (Tenant) shall pay an interest-free refundable Security Deposit of Rs. 1,50,000/- (Rupees One Lakh Fifty Thousand Only), equivalent to Six (6) months' License Fee, in full prior to handover of keys.",
    },
    {
      heading: "CLAUSE 7 — ASYMMETRIC 11-MONTH LOCK-IN PERIOD:",
      body: "The Licensee is strictly bound by an 11-month lock-in period covering the entire Agreement tenure and shall have zero right to terminate early. Notwithstanding anything above, the Licensor (Landlord) may terminate this Agreement at any time upon 15 days' written notice without assigning any reason or paying compensation.",
    },
    {
      heading: "CLAUSE 9 — UNILATERAL SECURITY DEPOSIT FORFEITURE:",
      body: "In the event the Licensee vacates the Licensed Premises prior to completion of the 11-month lock-in period for any reason whatsoever (including employment relocation or medical exigency), the Licensor shall unilaterally forfeit 100% of the 6-month security deposit (Rs. 1,50,000/-) without any obligation to mitigate or prove actual loss.",
    },
    {
      heading: "CLAUSE 12 — COMPOUNDING LATE FEE PENALTY INTEREST:",
      body: "Monthly License Fee of Rs. 25,000/- is due on or before the 5th day of each calendar month. Any delay shall attract compounding penal interest at 4% per month (48% p.a.) calculated at the sole discretion of the Licensor.",
    },
  ];

  for (const cl of clauses) {
    page.drawText(cl.heading, {
      x: MARGIN,
      y,
      size: 10.2,
      font: bold,
      color: rgb(0.06, 0.09, 0.16),
    });
    y -= 15;
    const wrapped = wrapLines(cl.body, reg, 9.6, CONTENT_W);
    for (const line of wrapped) {
      page.drawText(line, {
        x: MARGIN,
        y,
        size: 9.6,
        font: reg,
        color: rgb(0.18, 0.23, 0.31),
      });
      y -= 14;
    }
    y -= 12;
  }

  return doc.save();
}

async function main() {
  const outDir = path.resolve(process.cwd(), "public", "samples");
  await fs.mkdir(outDir, { recursive: true });

  const [hospitalBytes, msedclBytes, rentalBytes] = await Promise.all([
    buildHospitalBillPdf(),
    buildMsedclNoticePdf(),
    buildPuneRentalPdf(),
  ]);

  await Promise.all([
    fs.writeFile(
      path.join(outDir, "sample-pune-hospital-bill.pdf"),
      hospitalBytes
    ),
    fs.writeFile(path.join(outDir, "sample-msedcl-notice.pdf"), msedclBytes),
    fs.writeFile(path.join(outDir, "sample-pune-rental.pdf"), rentalBytes),
  ]);

  console.log(
    JSON.stringify({
      generated: [
        {
          file: "public/samples/sample-pune-hospital-bill.pdf",
          bytes: hospitalBytes.byteLength,
        },
        {
          file: "public/samples/sample-msedcl-notice.pdf",
          bytes: msedclBytes.byteLength,
        },
        {
          file: "public/samples/sample-pune-rental.pdf",
          bytes: rentalBytes.byteLength,
        },
      ],
    })
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
