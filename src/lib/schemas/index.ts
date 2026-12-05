import { z } from "zod";

const isoDatePattern = new RegExp("^\\d{4}-\\d{2}-\\d{2}$");

export const SupportedLocaleSchema = z.enum(["en", "mr", "hi", "ta"]);
export type SupportedLocale = z.infer<typeof SupportedLocaleSchema>;

export const DocumentCategorySchema = z.enum([
  "HOSPITAL_BILL",
  "UTILITY_NOTICE",
  "RENTAL_AGREEMENT",
  "WELFARE_NOTICE",
  "OTHER_CIVIC_DOC",
]);
export type DocumentCategory = z.infer<typeof DocumentCategorySchema>;

export const SeverityLevelSchema = z.enum([
  "CRITICAL",
  "HIGH",
  "MEDIUM",
  "LOW",
  "INFO",
]);
export type SeverityLevel = z.infer<typeof SeverityLevelSchema>;

export const UrgencyBandSchema = z.enum([
  "OVERDUE",
  "CRITICAL",
  "HIGH",
  "NORMAL",
  "NONE",
]);
export type UrgencyBand = z.infer<typeof UrgencyBandSchema>;

export const DeadlineStatusSchema = z.enum([
  "overdue",
  "critical",
  "upcoming",
  "normal",
  "none",
]);
export type DeadlineStatus = z.infer<typeof DeadlineStatusSchema>;

export const OverallRiskLevelSchema = z.enum(["low", "medium", "high"]);
export type OverallRiskLevel = z.infer<typeof OverallRiskLevelSchema>;

export const MathVerificationStatusSchema = z.enum([
  "verified",
  "discrepancy",
  "not_applicable",
]);
export type MathVerificationStatus = z.infer<
  typeof MathVerificationStatusSchema
>;

export const AuditFindingTypeSchema = z.enum([
  "LINE_ITEM_MATH_ERROR",
  "TOTAL_MISMATCH",
  "DUPLICATE_CHARGE",
  "NON_PAYABLE_CONSUMABLE",
  "DISPUTED_SURCHARGE",
  "STATUTORY_DEADLINE",
  "UNFAIR_CLAUSE",
  "MISSING_DISCLOSURE",
]);
export type AuditFindingType = z.infer<typeof AuditFindingTypeSchema>;

export const ClauseCategorySchema = z.enum([
  "DEPOSIT",
  "LOCK_IN",
  "TERMINATION",
  "DISCONNECTION",
  "PENALTY",
  "APPEAL_WINDOW",
  "GRIEVANCE",
  "GENERAL",
]);
export type ClauseCategory = z.infer<typeof ClauseCategorySchema>;

export const ExtractedLineItemSchema = z
  .object({
    lineId: z.string().min(1).max(40),
    rowNumber: z.number().int().min(1),
    rawDescription: z.string().min(1).max(300),
    normalizedKey: z.string().min(1).max(160),
    billingCode: z.string().max(64).nullable(),
    serviceDateISO: z.string().regex(isoDatePattern).nullable(),
    quantity: z.number().positive(),
    unitRatePaise: z.number().int().nonnegative().nullable(),
    printedAmountPaise: z.number().int().nonnegative(),
    sourceAnchor: z.string().min(1).max(120),
    verbatimQuote: z.string().min(1).max(400),
    sourceQuote: z.string().min(1).max(400).optional(),
  })
  .strict();
export type ExtractedLineItem = z.infer<typeof ExtractedLineItemSchema>;

export const ExtractedClauseSchema = z
  .object({
    clauseId: z.string().min(1).max(40),
    heading: z.string().min(1).max(160),
    clauseCategory: ClauseCategorySchema,
    plainExplanation: z.string().min(1).max(600),
    depositMonths: z.number().nonnegative().max(36).nullable(),
    lockInMonths: z.number().nonnegative().max(60).nullable(),
    forfeitureMonths: z.number().nonnegative().max(36).nullable(),
    noticePeriodDays: z.number().int().nonnegative().max(365).nullable(),
    isUnilateral: z.boolean().optional().default(false),
    hasUnclearPenalty: z.boolean().optional().default(false),
    statutoryReference: z.string().max(160).nullable(),
    sourceAnchor: z.string().min(1).max(120),
    verbatimQuote: z.string().min(1).max(600),
    sourceQuote: z.string().min(1).max(600).optional(),
  })
  .strict();
export type ExtractedClause = z.infer<typeof ExtractedClauseSchema>;

export const ExtractedDocumentSchema = z
  .object({
    documentCategory: DocumentCategorySchema,
    documentTitle: z.string().min(1).max(200),
    issuerName: z.string().min(1).max(200),
    referenceNumber: z.string().max(120).nullable(),
    issueDateISO: z.string().regex(isoDatePattern).nullable(),
    dueDateISO: z.string().regex(isoDatePattern).nullable(),
    currency: z.literal("INR").default("INR"),
    lineItems: z.array(ExtractedLineItemSchema).max(250),
    printedSubtotalPaise: z.number().int().nonnegative().nullable(),
    printedTaxPaise: z.number().int().nonnegative().nullable(),
    printedDiscountPaise: z.number().int().nonnegative().nullable(),
    printedGrandTotalPaise: z.number().int().nonnegative().nullable(),
    clauses: z.array(ExtractedClauseSchema).max(60),
    hasGrievanceOfficerInfo: z.boolean().optional().default(false),
    extractionConfidence: z.number().min(0).max(1),
  })
  .strict();
export const ExtractedDocument = ExtractedDocumentSchema;
export type ExtractedDocument = z.infer<typeof ExtractedDocumentSchema>;

export const LineItemMathErrorSchema = z
  .object({
    lineId: z.string().min(1),
    rowNumber: z.number().int().min(1),
    description: z.string().min(1),
    quantity: z.number().positive(),
    unitRatePaise: z.number().int().nonnegative(),
    expectedLineTotalPaise: z.number().int().nonnegative(),
    printedLineTotalPaise: z.number().int().nonnegative(),
    deltaPaise: z.number().int(),
    sourceAnchor: z.string().min(1),
    verbatimQuote: z.string().min(1),
  })
  .strict();
export type LineItemMathError = z.infer<typeof LineItemMathErrorSchema>;

export const DuplicateLineItemMatchSchema = z
  .object({
    normalizedDescription: z.string().min(1),
    amountPaise: z.number().int().nonnegative(),
    amountRupees: z.number().nonnegative(),
    lineIds: z.array(z.string().min(1)).min(2),
    rowNumbers: z.array(z.number().int().min(1)).min(2),
    sourceAnchors: z.array(z.string().min(1)).min(2),
    verbatimQuote: z.string().min(1),
  })
  .strict();
export type DuplicateLineItemMatch = z.infer<
  typeof DuplicateLineItemMatchSchema
>;

export const MathVerificationResultSchema = z
  .object({
    status: MathVerificationStatusSchema,
    calculatedSubtotalPaise: z.number().int().nonnegative().nullable(),
    printedSubtotalPaise: z.number().int().nonnegative().nullable(),
    printedTaxPaise: z.number().int().nonnegative().nullable(),
    printedDiscountPaise: z.number().int().nonnegative().nullable(),
    expectedGrandTotalPaise: z.number().int().nonnegative().nullable(),
    printedGrandTotalPaise: z.number().int().nonnegative().nullable(),
    discrepancyPaise: z.number().int(),
    discrepancyRupees: z.number(),
    withinRoundingTolerance: z.boolean(),
    lineItemErrors: z.array(LineItemMathErrorSchema),
    duplicateItems: z.array(DuplicateLineItemMatchSchema),
  })
  .strict();
export type MathVerificationResult = z.infer<
  typeof MathVerificationResultSchema
>;

export const DeadlineAnalysisResultSchema = z
  .object({
    status: DeadlineStatusSchema,
    urgencyBand: UrgencyBandSchema,
    dueDateISO: z.string().regex(isoDatePattern).nullable(),
    referenceDateISO: z.string().regex(isoDatePattern),
    daysRemaining: z.number().int().nullable(),
    summary: z.string().min(1),
  })
  .strict();
export type DeadlineAnalysisResult = z.infer<
  typeof DeadlineAnalysisResultSchema
>;

export const AuditFindingSchema = z
  .object({
    findingId: z.string().min(1).max(48),
    ruleId: z.string().min(1).max(32),
    findingType: AuditFindingTypeSchema,
    severity: SeverityLevelSchema,
    title: z.string().min(1).max(180),
    explanation: z.string().min(1).max(700),
    civicReference: z.string().max(260).optional(),
    expectedPaise: z.number().int().nonnegative().nullable(),
    printedPaise: z.number().int().nonnegative().nullable(),
    deltaPaise: z.number().int().nullable(),
    daysRemaining: z.number().int().nullable(),
    urgencyBand: UrgencyBandSchema,
    relatedIds: z.array(z.string().min(1)).min(1),
    sourceAnchors: z.array(z.string().min(1).max(120)).min(1),
    verbatimEvidence: z.string().min(1).max(600),
  })
  .strict();
export type AuditFinding = z.infer<typeof AuditFindingSchema>;

export const DeterministicAuditResultSchema = z
  .object({
    overallRiskLevel: OverallRiskLevelSchema,
    overallRiskScore: z.number().int().min(0).max(100),
    mathVerified: z.boolean(),
    mathVerification: MathVerificationResultSchema,
    deadlineAnalysis: DeadlineAnalysisResultSchema,
    computedLineItemsSumPaise: z.number().int().nonnegative().nullable(),
    computedGrandTotalPaise: z.number().int().nonnegative().nullable(),
    printedGrandTotalPaise: z.number().int().nonnegative().nullable(),
    totalDiscrepancyPaise: z.number().int(),
    duplicateCount: z.number().int().nonnegative(),
    nearestDeadlineISO: z.string().regex(isoDatePattern).nullable(),
    daysUntilDeadline: z.number().int().nullable(),
    urgencyBand: UrgencyBandSchema,
    findings: z.array(AuditFindingSchema),
    playbookDisclaimer: z.string().min(1),
    auditedAtISO: z.string().min(1),
  })
  .strict();
export const DeterministicAuditResult = DeterministicAuditResultSchema;
export type DeterministicAuditResult = z.infer<
  typeof DeterministicAuditResultSchema
>;

export const TranslatedFlagSchema = z
  .object({
    findingId: z.string().min(1).max(64),
    severity: SeverityLevelSchema,
    title: z.string().min(1).max(240),
    plainExplanation: z.string().min(1).max(1000),
    sourceQuote: z.string().min(1).max(600),
  })
  .strict();
export type TranslatedFlag = z.infer<typeof TranslatedFlagSchema>;

export const DraftFormalLetterSchema = z
  .object({
    recipientOrganization: z.string().min(1).max(200),
    subject: z.string().min(1).max(240),
    body: z.string().min(1).max(4000),
    requestedActionSummary: z.string().min(1).max(800),
  })
  .strict();
export type DraftFormalLetter = z.infer<typeof DraftFormalLetterSchema>;

export const LocalizedGuidanceSchema = z
  .object({
    targetLanguage: SupportedLocaleSchema,
    plainSummary: z.string().min(1).max(2000),
    audioScript: z.string().min(1).max(1500),
    translatedFlags: z.array(TranslatedFlagSchema),
    actionChecklist: z.array(z.string().min(1).max(320)).min(1).max(8),
    draftFormalLetter: DraftFormalLetterSchema,
    civicDisclaimer: z.string().min(1).max(500),
  })
  .strict();
export const LocalizedGuidance = LocalizedGuidanceSchema;
export type LocalizedGuidance = z.infer<typeof LocalizedGuidanceSchema>;

export const AnalyzeResponseSchema = z
  .object({
    auditId: z.string().min(1).max(64),
    sourceMode: z.enum(["UPLOAD", "SAMPLE"]),
    sampleId: z.string().max(64).nullable().optional(),
    targetLanguage: SupportedLocaleSchema,
    cached: z.boolean(),
    fileSha256: z.string().min(16).max(128),
    modelUsed: z.string().min(1).max(80),
    extractedDocument: ExtractedDocumentSchema,
    auditResult: DeterministicAuditResultSchema,
    guidance: LocalizedGuidanceSchema,
    createdAtISO: z.string().min(1),
    processingTimeMs: z.number().int().nonnegative(),
  })
  .strict();
export const AnalyzeResponse = AnalyzeResponseSchema;
export type AnalyzeResponse = z.infer<typeof AnalyzeResponseSchema>;

export const QATurnSchema = z
  .object({
    role: z.enum(["user", "assistant"]),
    content: z.string().min(1).max(1500),
  })
  .strict();
export type QATurn = z.infer<typeof QATurnSchema>;

export const QARequestSchema = z
  .object({
    auditId: z.string().min(1).max(64).optional(),
    targetLanguage: SupportedLocaleSchema.optional(),
    locale: SupportedLocaleSchema.optional(),
    question: z.string().min(2).max(500),
    extractedDocument: ExtractedDocumentSchema.optional(),
    auditResult: DeterministicAuditResultSchema.optional(),
    history: z.array(QATurnSchema).max(6).default([]),
  })
  .strict();
export const QARequest = QARequestSchema;
export type QARequest = z.infer<typeof QARequestSchema>;

export const QACitationSchema = z
  .object({
    refId: z.string().min(1).max(64),
    sourceAnchor: z.string().min(1).max(120),
    sourceQuote: z.string().min(1).max(600),
  })
  .strict();
export type QACitation = z.infer<typeof QACitationSchema>;

export const QAConfidenceSchema = z.enum([
  "high",
  "medium",
  "low",
  "not_in_document",
]);
export type QAConfidence = z.infer<typeof QAConfidenceSchema>;

export const QAResponseSchema = z
  .object({
    targetLanguage: SupportedLocaleSchema,
    answer: z.string().min(1).max(2500),
    citations: z.array(QACitationSchema).max(8),
    confidence: QAConfidenceSchema,
    isGroundedInDocument: z.boolean(),
    suggestedFollowUps: z.array(z.string().min(1).max(180)).max(3),
    modelUsed: z.string().min(1).max(80),
    civicDisclaimer: z.string().min(1).max(500),
  })
  .strict();
export const QAResponse = QAResponseSchema;
export type QAResponse = z.infer<typeof QAResponseSchema>;

export const LetterTemplateSchema = z.enum([
  "BILLING_DISPUTE",
  "UTILITY_STAY_CLARIFICATION",
  "RENTAL_CLAUSE_AMENDMENT",
  "WELFARE_RECONSIDERATION",
]);
export type LetterTemplate = z.infer<typeof LetterTemplateSchema>;

export const LetterPdfRequestSchema = z
  .object({
    locale: SupportedLocaleSchema.default("en"),
    letterTemplate: LetterTemplateSchema.default("BILLING_DISPUTE"),
    senderName: z.string().min(1).max(120).default("Citizen Applicant"),
    senderContactLine: z.string().max(200).nullable().default(null),
    recipientOrganization: z.string().min(1).max(200),
    referenceNumber: z.string().max(120).nullable().default(null),
    documentDateISO: z.string().regex(isoDatePattern).nullable().default(null),
    subject: z.string().min(1).max(240),
    body: z.string().min(1).max(4000),
    selectedFindings: z.array(AuditFindingSchema).max(25).default([]),
    totalDisputedPaise: z.number().int().nonnegative().nullable().default(null),
    requestedActionSummary: z.string().max(800).default(""),
  })
  .strict();
export const LetterPdfRequest = LetterPdfRequestSchema;
export type LetterPdfRequest = z.infer<typeof LetterPdfRequestSchema>;
