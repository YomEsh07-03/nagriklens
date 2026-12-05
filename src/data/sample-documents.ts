import { DocumentCategory, ExtractedDocument } from "@/lib/schemas";

export interface SampleDocumentMetadata {
  id: string;
  title: string;
  shortTitle: string;
  category: DocumentCategory;
  issuerName: string;
  locationLabel: string;
  pdfFileName: string;
  pdfPath: string;
  badgeText: string;
  trapPreview: string;
  fallbackExtractedDocument: ExtractedDocument;
}

export const SAMPLE_DOCUMENTS: SampleDocumentMetadata[] = [
  {
    id: "pune-hospital-bill",
    title: "Pune Multi-Specialty Hospital Discharge Bill",
    shortTitle: "Pune Hospital Bill",
    category: "HOSPITAL_BILL",
    issuerName: "Deccan Civic Care Multi-Specialty Hospital, Kothrud, Pune",
    locationLabel: "Kothrud, Pune",
    pdfFileName: "sample-pune-hospital-bill.pdf",
    pdfPath: "/samples/sample-pune-hospital-bill.pdf",
    badgeText: "+Rs. 4,500 Overcharge + Duplicate",
    trapPreview:
      "Line items sum to Rs. 48,200 (Tax Rs. 0), printed Grand Total demands Rs. 52,700 (+Rs. 4,500 error), plus duplicate Surgical Gloves & PPE Consumables Pack (Rs. 2,400).",
    fallbackExtractedDocument: {
      documentCategory: "HOSPITAL_BILL",
      documentTitle: "Inpatient Final Discharge Bill Cum Invoice",
      issuerName: "Deccan Civic Care Multi-Specialty Hospital, Kothrud, Pune",
      referenceNumber: "DCC-PUN-2026-8841",
      issueDateISO: "2026-12-04",
      dueDateISO: "2026-12-12",
      currency: "INR",
      lineItems: [
        {
          lineId: "LINE-01",
          rowNumber: 1,
          rawDescription: "General Ward Bed & Nursing Care Charges",
          normalizedKey: "general ward bed nursing care charges",
          billingCode: "WARD-101",
          serviceDateISO: "2026-12-02",
          quantity: 3,
          unitRatePaise: 450_000,
          printedAmountPaise: 1_350_000,
          sourceAnchor: "Page 1, Table Row 1",
          verbatimQuote:
            "1 | General Ward Bed & Nursing Care Charges | Qty: 3 | Rate: Rs. 4,500.00 | Amt: Rs. 13,500.00",
        },
        {
          lineId: "LINE-02",
          rowNumber: 2,
          rawDescription: "Laparoscopic Procedure & OT Theatre Package",
          normalizedKey: "laparoscopic procedure ot theatre package",
          billingCode: "OT-304",
          serviceDateISO: "2026-12-02",
          quantity: 1,
          unitRatePaise: 1_850_000,
          printedAmountPaise: 1_850_000,
          sourceAnchor: "Page 1, Table Row 2",
          verbatimQuote:
            "2 | Laparoscopic Procedure & OT Theatre Package | Qty: 1 | Rate: Rs. 18,500.00 | Amt: Rs. 18,500.00",
        },
        {
          lineId: "LINE-03",
          rowNumber: 3,
          rawDescription: "Surgeon & Anaesthetist Specialist Consultation Fee",
          normalizedKey: "surgeon anaesthetist specialist consultation fee",
          billingCode: "CONS-210",
          serviceDateISO: "2026-12-03",
          quantity: 1,
          unitRatePaise: 760_000,
          printedAmountPaise: 760_000,
          sourceAnchor: "Page 1, Table Row 3",
          verbatimQuote:
            "3 | Surgeon & Anaesthetist Specialist Consultation Fee | Qty: 1 | Rate: Rs. 7,600.00 | Amt: Rs. 7,600.00",
        },
        {
          lineId: "LINE-04",
          rowNumber: 4,
          rawDescription: "Surgical Gloves & PPE Consumables Pack",
          normalizedKey: "surgical gloves ppe consumables pack",
          billingCode: "PPE-404",
          serviceDateISO: "2026-12-02",
          quantity: 1,
          unitRatePaise: 240_000,
          printedAmountPaise: 240_000,
          sourceAnchor: "Page 1, Table Row 4",
          verbatimQuote:
            "4 | Surgical Gloves & PPE Consumables Pack | Qty: 1 | Rate: Rs. 2,400.00 | Amt: Rs. 2,400.00",
        },
        {
          lineId: "LINE-05",
          rowNumber: 5,
          rawDescription: "IV Fluids, Post-Op Antibiotics & Pharmacy Schedule",
          normalizedKey: "iv fluids post op antibiotics pharmacy schedule",
          billingCode: "PHRM-512",
          serviceDateISO: "2026-12-03",
          quantity: 1,
          unitRatePaise: 380_000,
          printedAmountPaise: 380_000,
          sourceAnchor: "Page 1, Table Row 5",
          verbatimQuote:
            "5 | IV Fluids, Post-Op Antibiotics & Pharmacy Schedule | Qty: 1 | Rate: Rs. 3,800.00 | Amt: Rs. 3,800.00",
        },
        {
          lineId: "LINE-06",
          rowNumber: 6,
          rawDescription: "Surgical Gloves & PPE Consumables Pack",
          normalizedKey: "surgical gloves ppe consumables pack",
          billingCode: "PPE-404",
          serviceDateISO: "2026-12-02",
          quantity: 1,
          unitRatePaise: 240_000,
          printedAmountPaise: 240_000,
          sourceAnchor: "Page 1, Table Row 6",
          verbatimQuote:
            "6 | Surgical Gloves & PPE Consumables Pack | Qty: 1 | Rate: Rs. 2,400.00 | Amt: Rs. 2,400.00",
        },
      ],
      printedSubtotalPaise: 4_820_000,
      printedTaxPaise: 0,
      printedDiscountPaise: 0,
      printedGrandTotalPaise: 5_270_000,
      clauses: [
        {
          clauseId: "CL-HOSP-01",
          heading: "Settlement Prior to Discharge Gate Pass",
          clauseCategory: "GENERAL",
          plainExplanation:
            "Full Net Payable Grand Total of Rs. 52,700.00 is demanded before issuing the final discharge gate pass.",
          depositMonths: null,
          lockInMonths: null,
          forfeitureMonths: null,
          noticePeriodDays: null,
          isUnilateral: false,
          hasUnclearPenalty: false,
          statutoryReference: null,
          sourceAnchor: "Page 1, Billing Summary Note",
          verbatimQuote:
            "Net Payable Grand Total: Rs. 52,700.00 (Tax: Rs. 0.00). Full settlement mandatory prior to discharge clearance.",
        },
      ],
      hasGrievanceOfficerInfo: false,
      extractionConfidence: 0.99,
    },
  },
  {
    id: "msedcl-disconnection-notice",
    title: "MSEDCL Arrear Electricity Disconnection Notice",
    shortTitle: "MSEDCL Notice",
    category: "UTILITY_NOTICE",
    issuerName:
      "Maharashtra State Electricity Distribution Co. Ltd. (MSEDCL) — Kothrud Subdivision, Pune",
    locationLabel: "Pune Urban Circle",
    pdfFileName: "sample-msedcl-notice.pdf",
    pdfPath: "/samples/sample-msedcl-notice.pdf",
    badgeText: "5-Day Urgent Cutoff (Dec 10)",
    trapPreview:
      "5-day disconnection deadline (Dec 10, 2026) shorter than 15-day statutory benchmark, plus unitemized past arrears & disputed surcharge.",
    fallbackExtractedDocument: {
      documentCategory: "UTILITY_NOTICE",
      documentTitle:
        "MSEDCL Urgent Arrears Demand & Supply Disconnection Notice",
      issuerName:
        "Maharashtra State Electricity Distribution Co. Ltd. (MSEDCL) — Kothrud Subdivision, Pune",
      referenceNumber: "MSEDCL-PUN-2026-449102",
      issueDateISO: "2026-12-05",
      dueDateISO: "2026-12-10",
      currency: "INR",
      lineItems: [
        {
          lineId: "LINE-U01",
          rowNumber: 1,
          rawDescription: "Current Cycle Domestic Energy Charges (210 kWh)",
          normalizedKey: "current cycle domestic energy charges 210 kwh",
          billingCode: "LT-I-DOM",
          serviceDateISO: "2026-12-05",
          quantity: 1,
          unitRatePaise: 198_000,
          printedAmountPaise: 198_000,
          sourceAnchor: "Page 1, Arrears Table Row 1",
          verbatimQuote:
            "1 | Current Cycle Domestic Energy Charges (210 kWh) | Rs. 1,980.00",
        },
        {
          lineId: "LINE-U02",
          rowNumber: 2,
          rawDescription: "Fixed Demand & Wheeling Charges",
          normalizedKey: "fixed demand wheeling charges",
          billingCode: "WHL-02",
          serviceDateISO: "2026-12-05",
          quantity: 1,
          unitRatePaise: 42_000,
          printedAmountPaise: 42_000,
          sourceAnchor: "Page 1, Arrears Table Row 2",
          verbatimQuote: "2 | Fixed Demand & Wheeling Charges | Rs. 420.00",
        },
        {
          lineId: "LINE-U03",
          rowNumber: 3,
          rawDescription:
            "Unitemized Past Arrears Lump-Sum Adjustment (FY 2024-25)",
          normalizedKey:
            "unitemized past arrears lump sum adjustment fy 2024 25",
          billingCode: "ARR-LUMP",
          serviceDateISO: "2026-12-05",
          quantity: 1,
          unitRatePaise: 650_000,
          printedAmountPaise: 650_000,
          sourceAnchor: "Page 1, Arrears Table Row 3",
          verbatimQuote:
            "3 | Unitemized Past Arrears Lump-Sum Adjustment (FY 2024-25) | Rs. 6,500.00",
        },
        {
          lineId: "LINE-U04",
          rowNumber: 4,
          rawDescription:
            "Disputed Delayed Payment Surcharge & Assessment Interest",
          normalizedKey:
            "disputed delayed payment surcharge assessment interest",
          billingCode: "DPC-99",
          serviceDateISO: "2026-12-05",
          quantity: 1,
          unitRatePaise: 145_000,
          printedAmountPaise: 145_000,
          sourceAnchor: "Page 1, Arrears Table Row 4",
          verbatimQuote:
            "4 | Disputed Delayed Payment Surcharge & Assessment Interest | Rs. 1,450.00",
        },
      ],
      printedSubtotalPaise: 1_035_000,
      printedTaxPaise: 0,
      printedDiscountPaise: 0,
      printedGrandTotalPaise: 1_035_000,
      clauses: [
        {
          clauseId: "CL-MSEDCL-01",
          heading: "5-Day Supply Disconnection Warning",
          clauseCategory: "DISCONNECTION",
          plainExplanation:
            "Notice warns that domestic electricity supply will be disconnected on 10 December 2026 (only 5 days from issue date 05 December 2026).",
          depositMonths: null,
          lockInMonths: null,
          forfeitureMonths: null,
          noticePeriodDays: 5,
          isUnilateral: true,
          hasUnclearPenalty: false,
          statutoryReference: "Electricity Act, 2003 — Section 56",
          sourceAnchor: "Page 1, Operative Notice Paragraph 1",
          verbatimQuote:
            "Take notice that unless full arrears of Rs. 10,350.00 are paid within FIVE (5) DAYS by 10-12-2026, your domestic electricity supply shall be disconnected without further intimation.",
        },
        {
          clauseId: "CL-MSEDCL-02",
          heading: "Disputed Arrears & Compounding Surcharge Demand",
          clauseCategory: "PENALTY",
          plainExplanation:
            "Includes Rs. 6,500 lump-sum past arrears and Rs. 1,450 delayed payment surcharge without month-wise meter reading breakup.",
          depositMonths: null,
          lockInMonths: null,
          forfeitureMonths: null,
          noticePeriodDays: null,
          isUnilateral: false,
          hasUnclearPenalty: true,
          statutoryReference: null,
          sourceAnchor: "Page 1, Operative Notice Paragraph 2",
          verbatimQuote:
            "Past arrears adjustment (Rs. 6,500.00) and compounding penal interest surcharge (Rs. 1,450.00) are payable in full at sole discretion of subdivision billing ledger.",
        },
      ],
      hasGrievanceOfficerInfo: false,
      extractionConfidence: 0.98,
    },
  },
  {
    id: "pune-leave-license",
    title: "Pune Residential Leave & License Agreement (Excerpt)",
    shortTitle: "Pune Rental Lease",
    category: "RENTAL_AGREEMENT",
    issuerName: "Private Residential Licensor — Baner, Pune",
    locationLabel: "Baner, Pune",
    pdfFileName: "sample-pune-rental.pdf",
    pdfPath: "/samples/sample-pune-rental.pdf",
    badgeText: "6-Mo Deposit Forfeiture Trap",
    trapPreview:
      "6-month security deposit (Rs. 1,50,000), 100% unilateral landlord forfeiture on early exit, and asymmetric 11-month tenant lock-in.",
    fallbackExtractedDocument: {
      documentCategory: "RENTAL_AGREEMENT",
      documentTitle:
        "Residential Leave and License Agreement Excerpt — Baner, Pune",
      issuerName: "Private Residential Licensor — Baner, Pune",
      referenceNumber: "PUNE-LL-2026-BNR-309",
      issueDateISO: "2026-12-05",
      dueDateISO: "2026-12-15",
      currency: "INR",
      lineItems: [],
      printedSubtotalPaise: null,
      printedTaxPaise: null,
      printedDiscountPaise: null,
      printedGrandTotalPaise: null,
      clauses: [
        {
          clauseId: "CL-RENT-04",
          heading: "Clause 4: Six-Month Interest-Free Security Deposit",
          clauseCategory: "DEPOSIT",
          plainExplanation:
            "Requires Rs. 1,50,000 upfront security deposit equal to 6 months of the Rs. 25,000 monthly license fee.",
          depositMonths: 6,
          lockInMonths: null,
          forfeitureMonths: null,
          noticePeriodDays: null,
          isUnilateral: false,
          hasUnclearPenalty: false,
          statutoryReference: null,
          sourceAnchor: "Page 1, Clause 4",
          verbatimQuote:
            "Clause 4 (Security Deposit): The Licensee shall pay an interest-free security deposit of Rs. 1,50,000/- equivalent to Six (6) months' License Fee (Monthly Fee: Rs. 25,000/-) prior to key handover.",
        },
        {
          clauseId: "CL-RENT-07",
          heading: "Clause 7: Asymmetric 11-Month Tenant Lock-In Period",
          clauseCategory: "LOCK_IN",
          plainExplanation:
            "Locks the tenant in for the entire 11-month term, while allowing the landlord to evict at any time with 15 days' notice.",
          depositMonths: null,
          lockInMonths: 11,
          forfeitureMonths: null,
          noticePeriodDays: 15,
          isUnilateral: true,
          hasUnclearPenalty: false,
          statutoryReference: null,
          sourceAnchor: "Page 1, Clause 7",
          verbatimQuote:
            "Clause 7 (Asymmetric Lock-In): The Licensee is bound by a strict 11-month lock-in period and may not terminate this Agreement; however, the Licensor may terminate at any time upon 15 days' written notice without assigning any reason.",
        },
        {
          clauseId: "CL-RENT-09",
          heading: "Clause 9: Unilateral 100% Security Deposit Forfeiture",
          clauseCategory: "TERMINATION",
          plainExplanation:
            "Allows the landlord to confiscate the entire 6-month deposit (Rs. 1,50,000) unilaterally if the tenant vacates early for any reason.",
          depositMonths: 6,
          lockInMonths: 11,
          forfeitureMonths: 6,
          noticePeriodDays: null,
          isUnilateral: true,
          hasUnclearPenalty: false,
          statutoryReference: "Indian Contract Act, 1872 — Section 74",
          sourceAnchor: "Page 1, Clause 9",
          verbatimQuote:
            "Clause 9 (Deposit Forfeiture): If the Licensee vacates prior to expiry of the 11-month lock-in for any reason whatsoever, the Licensor shall unilaterally forfeit 100% of the 6-month security deposit (Rs. 1,50,000/-) without proof of loss.",
        },
        {
          clauseId: "CL-RENT-12",
          heading: "Clause 12: Compounding Late Payment Penalty Interest",
          clauseCategory: "PENALTY",
          plainExplanation:
            "Charges 4% per month (48% annualized compounding) penal interest on any delayed license fee.",
          depositMonths: null,
          lockInMonths: null,
          forfeitureMonths: null,
          noticePeriodDays: null,
          isUnilateral: true,
          hasUnclearPenalty: true,
          statutoryReference: null,
          sourceAnchor: "Page 1, Clause 12",
          verbatimQuote:
            "Clause 12 (Late Fee Penalty): Any delay beyond the 5th day of the month shall attract compounding penal interest at 4% per month (48% p.a.) at the sole discretion of the Licensor.",
        },
      ],
      hasGrievanceOfficerInfo: false,
      extractionConfidence: 0.99,
    },
  },
];

export function getSampleDocumentById(
  sampleId: string
): SampleDocumentMetadata | undefined {
  return SAMPLE_DOCUMENTS.find((sample) => sample.id === sampleId);
}
