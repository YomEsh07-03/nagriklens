> **Stage 1 Architecture & Contract Specification — Strict Rule 2 Compliance**
>
> This document defines the **planned data contracts, deterministic audit rules, and HTTP API specifications** for **NagrikLens** ahead of **Build with Gemini: Pune Metro Edition** (Saturday, 5 December 2026). Per **Rule 2**, all schemas and interfaces are documented exclusively as **structured Markdown tables**—zero executable code, zero TypeScript source files, and zero prototype assets exist in this Stage-1 repository.

# NagrikLens — Technical Architecture & Data Contracts

---

## 1. Architectural Principles & System Boundaries

| Boundary / Layer | Planned Technology | Architectural Invariant |
| :--- | :--- | :--- |
| **Client UI** | Next.js 15 App Router (Mobile-First Responsive Web) | Client-side image downscaling (`≤ 1.2 MB`) for moving-metro 4G/5G resilience; zero local storage of sensitive citizen documents |
| **Voice Accessibility** | Browser Web Speech API (`window.speechSynthesis`) | Native speech readout with locale voice resolution (`en-IN`, `mr-IN`, `hi-IN`, `ta-IN`) and graceful fallback if an OS voice pack is absent |
| **Compute & Hosting** | Google Cloud Run (`asia-south1` Mumbai) | Single stateless container; zero database or object-storage persistence; in-memory request lifecycle only |
| **Multimodal AI Layer** | Gemini 2.5 Flash via `@google/genai` SDK | Enforced `responseMimeType: "application/json"` + strict schema; `temperature: 0.1` for extraction determinism; mandatory verbatim source quotes |
| **Validation Gate** | `zod` Runtime Contract Validation | Every AI output and HTTP request body must pass strict Zod parsing before touching business logic or PDF generation |
| **Verification Core** | Pure TypeScript Deterministic Audit Engine | **Zero LLM calls** inside audit math/rules; all currency evaluated in **integer paise** (`₹1.00 = 100 paise`); all dates evaluated in `Asia/Kolkata` |
| **Formal Recourse Export** | `pdf-lib` Server-Side PDF Builder | Generates printable A4 **Formal Dispute / Clarification Letters** with itemized discrepancy tables and verbatim clause citations |

---

## 2. Shared Enumerations & Domain Primitives

All planned Zod contracts share the following foundational primitive validators and enumerations:

| Primitive / Enum Name | Planned Zod Validator Rule | Allowed Values / Format | Domain Purpose |
| :--- | :--- | :--- | :--- |
| `SupportedLocale` | `enum` | `en`, `mr`, `hi`, `ta` | Controls UI localization, Gemini explanation language, and Web Speech voice tag (`en-IN`, `mr-IN`, `hi-IN`, `ta-IN`) |
| `DocumentCategory` | `enum` | `HOSPITAL_BILL`, `UTILITY_NOTICE`, `RENTAL_AGREEMENT`, `WELFARE_NOTICE`, `OTHER_CIVIC_DOC` | Selects which domain-specific deterministic fairness rule pack runs alongside universal math/date checks |
| `SeverityLevel` | `enum` | `CRITICAL`, `HIGH`, `MEDIUM`, `LOW`, `INFO` | Drives visual risk badges, sorting order, and inclusion priority in dispute letters |
| `AuditFindingType` | `enum` | `LINE_ITEM_MATH_ERROR`, `TOTAL_MISMATCH`, `DUPLICATE_CHARGE`, `STATUTORY_DEADLINE`, `UNFAIR_CLAUSE`, `MISSING_DISCLOSURE` | Categorizes deterministic findings for UI cards and PDF dispute templates |
| `UrgencyBand` | `enum` | `OVERDUE`, `CRITICAL`, `HIGH`, `NORMAL`, `NONE` | Derived deterministically from `daysRemaining` in `Asia/Kolkata` (`< 0`, `0–5`, `6–14`, `> 14`, or no due date) |
| `PaiseInt` | `number.int.nonnegative.safe` | Integer paise (`0` to `9007199254740991`; e.g., `450000` = `₹4,500.00`) | Eliminates IEEE-754 floating-point rounding errors across all billing audits |
| `SignedPaiseInt` | `number.int.safe` | Signed integer paise (e.g., `+450000` overcharge or `-15000` undercharge) | Represents exact discrepancy deltas (`printedPaise - computedPaise`) |
| `ISODateOnly` | `string.regex` (`YYYY-MM-DD`) | Calendar date in `YYYY-MM-DD` format | Unambiguous calendar arithmetic in `Asia/Kolkata` timezone |
| `SourceAnchor` | `string.min(1).max(120)` | Human-readable locator (e.g., `Page 1, Table Row 7` or `Clause 14, Page 3`) | Links every extracted value and Q&A citation back to the physical page |

---

## 3. Planned Zod Data Contracts (Markdown Table Specifications)

### 3.1 `ExtractedLineItemSchema`
Represents a single itemized charge extracted from a hospital bill, pharmacy annexure, or utility arrears table.

| Field | Planned Zod Type & Constraints | Required / Nullable | Description |
| :--- | :--- | :--- | :--- |
| `lineId` | `string.min(1).max(32)` | Required | Deterministic sequential identifier within document (e.g., `LINE-01`) |
| `rowNumber` | `number.int.positive` | Required | 1-based printed row order in the source table |
| `rawDescription` | `string.min(1).max(300)` | Required | Exact item description printed on the bill |
| `normalizedKey` | `string.min(1).max(160)` | Required | Lowercased, punctuation-stripped canonical label used for duplicate detection |
| `billingCode` | `string.max(64)` | Nullable | Printed SAC/HSN, hospital tariff code, or utility charge code if present |
| `serviceDateISO` | `ISODateOnly` | Nullable | Date of service or consumable administration (`YYYY-MM-DD`) if printed |
| `quantity` | `number.positive` | Required | Printed quantity/units (supports fractional units such as `1.5` days, validated against rate in integer paise) |
| `unitRatePaise` | `PaiseInt` | Nullable | Printed per-unit rate converted to integer paise (`null` for lump-sum rows) |
| `printedAmountPaise` | `PaiseInt` | Required | Printed line-item total converted to integer paise |
| `sourceAnchor` | `SourceAnchor` | Required | Page and table row locator |
| `verbatimQuote` | `string.min(1).max(400)` | Required | Verbatim text span copied from the document row |

### 3.2 `ExtractedClauseSchema`
Represents an extracted contractual term, disconnection notice condition, or welfare rejection clause.

| Field | Planned Zod Type & Constraints | Required / Nullable | Description |
| :--- | :--- | :--- | :--- |
| `clauseId` | `string.min(1).max(32)` | Required | Sequential clause identifier (e.g., `CL-01`) |
| `heading` | `string.min(1).max(160)` | Required | Clause title or notice section header |
| `clauseCategory` | `enum` (`DEPOSIT`, `LOCK_IN`, `TERMINATION`, `DISCONNECTION`, `PENALTY`, `APPEAL_WINDOW`, `GENERAL`) | Required | Domain classification for deterministic fairness rules |
| `plainExplanationLocalized` | `string.min(1).max(600)` | Required | Citizen-friendly explanation in the requested `SupportedLocale` |
| `depositMonths` | `number.nonnegative.max(36)` | Nullable | Security deposit expressed in months of rent/license fee (rental agreements) |
| `lockInMonths` | `number.nonnegative.max(60)` | Nullable | Mandatory lock-in duration in months, if specified |
| `forfeitureMonths` | `number.nonnegative.max(36)` | Nullable | Number of months of deposit/rent forfeited upon early exit (e.g., `6` in Pune Leave & License demo) |
| `noticePeriodDays` | `number.int.nonnegative.max(365)` | Nullable | Statutory or contractual notice window in days (e.g., `5` or `15` days) |
| `statutoryReference` | `string.max(160)` | Nullable | Cited statute/section (e.g., `Electricity Act 2003, Section 56`) |
| `sourceAnchor` | `SourceAnchor` | Required | Page and clause/paragraph locator |
| `verbatimQuote` | `string.min(1).max(600)` | Required | Exact printed sentence(s) from the source document |

### 3.3 `GeminiExtractionOutputSchema`
The strict structured JSON output contract enforced on Gemini 2.5 Flash during `POST /api/analyze`.

| Field | Planned Zod Type & Constraints | Required / Nullable | Description |
| :--- | :--- | :--- | :--- |
| `documentCategory` | `DocumentCategory` | Required | Detected civic document type |
| `documentTitle` | `string.min(1).max(200)` | Required | Normalized document title |
| `issuerName` | `string.min(1).max(200)` | Required | Issuing hospital, utility (e.g., `MSEDCL`), department, or licensor role |
| `referenceNumber` | `string.max(120)` | Nullable | Bill number, consumer number, application ID, or registration draft ref |
| `issueDateISO` | `ISODateOnly` | Nullable | Document issue/billing date (`YYYY-MM-DD`) |
| `dueDateISO` | `ISODateOnly` | Nullable | Payment due date, disconnection cutoff date, or appeal deadline (`YYYY-MM-DD`) |
| `lineItems` | `array(ExtractedLineItemSchema).max(250)` | Required | Extracted itemized financial rows (empty array for pure text agreements) |
| `printedSubtotalPaise` | `PaiseInt` | Nullable | Printed pre-tax/pre-discount subtotal in integer paise |
| `printedTaxPaise` | `PaiseInt` | Nullable | Printed total GST/taxes/surcharges in integer paise (`0` if tax-exempt) |
| `printedDiscountPaise` | `PaiseInt` | Nullable | Printed concession/deposit adjustment/discount in integer paise |
| `printedGrandTotalPaise` | `PaiseInt` | Nullable | Final printed payable amount in integer paise |
| `clauses` | `array(ExtractedClauseSchema).max(60)` | Required | Extracted legal, notice, or policy clauses |
| `localizedSummary` | `string.min(20).max(1200)` | Required | Plain-language overview in target `SupportedLocale` |
| `speechScriptLocalized` | `string.min(20).max(900)` | Required | Concise, punctuation-paced audio script optimized for Web Speech readout |
| `actionChecklistLocalized` | `array(string.min(5).max(240)).min(1).max(6)` | Required | Step-by-step citizen next actions in target `SupportedLocale` |
| `extractionConfidence` | `number.min(0).max(1)` | Required | Model self-reported legibility/completeness score (`< 0.55` triggers retake warning) |

### 3.4 `DeterministicAuditFindingSchema`
Emitted exclusively by the pure TypeScript Deterministic Audit Engine.

| Field | Planned Zod Type & Constraints | Required / Nullable | Description |
| :--- | :--- | :--- | :--- |
| `findingId` | `string.min(1).max(40)` | Required | Stable finding identifier (e.g., `FIND-MATH-002-1`) |
| `ruleId` | `string.min(1).max(24)` | Required | Rule identifier from the Deterministic Rule Matrix (e.g., `MATH-002`, `DUP-001`) |
| `findingType` | `AuditFindingType` | Required | Category of discrepancy, trap, or deadline |
| `severity` | `SeverityLevel` | Required | Deterministic severity level |
| `titleLocalized` | `string.min(1).max(180)` | Required | Short badge headline localized via deterministic template dictionary |
| `explanationLocalized` | `string.min(1).max(700)` | Required | Clear explanation interpolating verified paise numbers / day counts |
| `expectedPaise` | `PaiseInt` | Nullable | Mathematically verified amount in integer paise |
| `printedPaise` | `PaiseInt` | Nullable | Printed document amount in integer paise |
| `deltaPaise` | `SignedPaiseInt` | Nullable | Exact difference (`printedPaise - expectedPaise`; e.g., `450000` for `₹4,500` overcharge) |
| `daysRemaining` | `number.int` | Nullable | Exact calendar days remaining from current IST date |
| `urgencyBand` | `UrgencyBand` | Required | Urgency classification (`NONE` for non-deadline findings) |
| `relatedIds` | `array(string).min(1)` | Required | Referenced `lineId` or `clauseId` keys |
| `sourceAnchors` | `array(SourceAnchor).min(1)` | Required | Physical page/row/clause citations |
| `verbatimEvidence` | `string.min(1).max(600)` | Required | Verbatim text proving the finding |

### 3.5 `DeterministicAuditReportSchema`
Aggregate audit summary attached to every analysis response.

| Field | Planned Zod Type & Constraints | Required / Nullable | Description |
| :--- | :--- | :--- | :--- |
| `mathVerified` | `boolean` | Required | `true` only if zero `LINE_ITEM_MATH_ERROR` and zero `TOTAL_MISMATCH` findings exist |
| `computedLineItemsSumPaise` | `PaiseInt` | Nullable | Exact sum of itemized rows in integer paise |
| `computedGrandTotalPaise` | `PaiseInt` | Nullable | `computedLineItemsSumPaise + printedTaxPaise - printedDiscountPaise` |
| `printedGrandTotalPaise` | `PaiseInt` | Nullable | Echoed printed payable total for side-by-side comparison |
| `totalDiscrepancyPaise` | `SignedPaiseInt` | Required | Net overcharge/discrepancy across arithmetic + duplicate findings (`0` if clean) |
| `duplicateCount` | `number.int.nonnegative` | Required | Count of flagged duplicate fee/consumable rows |
| `nearestDeadlineISO` | `ISODateOnly` | Nullable | Nearest actionable due/cutoff date |
| `daysUntilDeadline` | `number.int` | Nullable | Calendar days from `Asia/Kolkata` today to `nearestDeadlineISO` |
| `urgencyBand` | `UrgencyBand` | Required | Highest urgency level across the document |
| `overallRiskScore` | `number.int.min(0).max(100)` | Required | Deterministic weighted risk index (`0` = clean, `100` = severe overcharge/imminent cutoff) |
| `findings` | `array(DeterministicAuditFindingSchema)` | Required | Ordered list of findings (`CRITICAL` → `INFO`) |
| `auditedAtISO` | `string.datetime` | Required | Server audit timestamp in ISO-8601 format |

### 3.6 `AnalyzeResponseSchema`
Unified JSON envelope returned by `POST /api/analyze`.

| Field | Planned Zod Type & Constraints | Required / Nullable | Description |
| :--- | :--- | :--- | :--- |
| `requestId` | `string.uuid` | Required | Ephemeral correlation ID for diagnostic logging (no PII logged) |
| `locale` | `SupportedLocale` | Required | Active output locale |
| `sourceMode` | `enum` (`UPLOAD`, `SAMPLE`) | Required | Indicates live file upload vs. curated Pune demo scenario |
| `extraction` | `GeminiExtractionOutputSchema` | Required | Validated multimodal extraction payload |
| `audit` | `DeterministicAuditReportSchema` | Required | Deterministic math, duplicate, deadline, and fairness verification report |
| `civicDisclaimerLocalized` | `string.min(10).max(400)` | Required | Mandatory notice that NagrikLens provides civic & mathematical audit aid, not formal legal counsel |
| `processingTimeMs` | `number.int.nonnegative` | Required | End-to-end server execution time in milliseconds |

### 3.7 `QaRequestSchema` & `QaResponseSchema`
Contracts governing source-cited follow-up citizen questions on `POST /api/qa`.

| Contract | Field | Planned Zod Type & Constraints | Required / Nullable | Description |
| :--- | :--- | :--- | :--- | :--- |
| **Request** | `locale` | `SupportedLocale` | Required | Language in which the citizen wants the answer |
| **Request** | `question` | `string.min(2).max(500)` | Required | Citizen's natural-language question |
| **Request** | `extraction` | `GeminiExtractionOutputSchema` | Required | Previously validated extraction context (keeps backend stateless) |
| **Request** | `audit` | `DeterministicAuditReportSchema` | Required | Previously verified audit findings (immutable ground truth for numbers/dates) |
| **Request** | `history` | `array(object).max(5)` | Required | Up to 5 prior `{ role, text }` turns for conversational continuity |
| **Response** | `answerLocalized` | `string.min(5).max(1500)` | Required | Grounded answer written in `locale` |
| **Response** | `citations` | `array(object).max(8)` | Required | List of `{ refId, sourceAnchor, verbatimQuote }` proving the answer |
| **Response** | `isGroundedInDocument` | `boolean` | Required | `false` when the document lacks info to answer, triggering safe refusal/guidance |
| **Response** | `suggestedFollowUps` | `array(string.max(120)).max(3)` | Required | Helpful next questions tailored to the document category |

### 3.8 `LetterPdfRequestSchema`
Validated input contract for `POST /api/letter/pdf` to build a printable A4 PDF using `pdf-lib`.

| Field | Planned Zod Type & Constraints | Required / Nullable | Description |
| :--- | :--- | :--- | :--- |
| `locale` | `SupportedLocale` | Required | Controls bilingual header/summary metadata (formal body produced in clear official English + optional transliterated reference note for office acceptance) |
| `letterTemplate` | `enum` (`BILLING_DISPUTE`, `UTILITY_STAY_CLARIFICATION`, `RENTAL_CLAUSE_AMENDMENT`, `WELFARE_RECONSIDERATION`) | Required | Selects structure, salutation, and relief request phrasing |
| `senderName` | `string.min(1).max(120)` | Required | Citizen / patient representative / tenant / consumer name (defaults to `"Citizen / Applicant"` if left blank in UI) |
| `senderContactLine` | `string.max(200)` | Nullable | Optional address / phone / email line for reply correspondence |
| `recipientOrganization` | `string.min(1).max(200)` | Required | Hospital Billing Desk, MSEDCL Subdivision Office, Licensor, or Ward Officer |
| `referenceNumber` | `string.max(120)` | Nullable | Bill No., Consumer No., or Draft Agreement reference |
| `documentDateISO` | `ISODateOnly` | Nullable | Date printed on the disputed document |
| `selectedFindings` | `array(DeterministicAuditFindingSchema).min(1).max(25)` | Required | Verified findings rendered into an itemized evidence table inside the PDF |
| `totalDisputedPaise` | `PaiseInt` | Nullable | Total disputed overcharge formatted in `₹` and paise |
| `requestedActionSummary` | `string.min(10).max(800)` | Required | Specific administrative remedy requested (re-computation, stay of disconnection, or clause revision) |

---

## 4. Deterministic Audit Engine — Rule Matrix

Every rule below executes as a pure, side-effect-free TypeScript function with **zero network or LLM dependencies**:

| Rule ID | Target Scope | Deterministic Condition | Emitted Severity | Demo Scenario Covered |
| :--- | :--- | :--- | :--- | :--- |
| `MATH-001` | Each row in `lineItems` where `unitRatePaise != null` | `abs(round(quantity * unitRatePaise) - printedAmountPaise) > 100` (`> ₹1.00` tolerance for printed rounding) | `HIGH` | Hospital Discharge Bill & Utility Arrears |
| `MATH-002` | Document totals (`lineItems` vs `printedGrandTotalPaise`) | `printedGrandTotalPaise - (sum(printedAmountPaise) + (printedTaxPaise ?? 0) - (printedDiscountPaise ?? 0)) != 0` | `CRITICAL` (if `> 10000` paise / `₹100`), else `MEDIUM` | **Hospital Discharge Bill** (catches exact `₹4,500` / `450000` paise overcharge) |
| `DUP-001` | Pairwise scan across `lineItems` | Two distinct rows share identical `normalizedKey` + identical `printedAmountPaise` + matching `serviceDateISO` (or both null dates) | `HIGH` | **Hospital Discharge Bill** (catches duplicate surgical/PPE consumable kit) |
| `TIME-001` | `dueDateISO` evaluated against current `Asia/Kolkata` date | `daysRemaining < 0` → `OVERDUE` (`CRITICAL`); `0..5` → `CRITICAL`; `6..14` → `HIGH` | `CRITICAL` / `HIGH` | **MSEDCL Disconnection Notice** (catches **5-day urgent deadline**) |
| `FAIR-RENT-001` | `RENTAL_AGREEMENT` clauses (`DEPOSIT` / `LOCK_IN` / `TERMINATION`) | Flags `forfeitureMonths >= 3` (`CRITICAL`), `depositMonths > 6` (`HIGH`), or unilateral lock-in binding tenant only (`HIGH`) | `CRITICAL` / `HIGH` | **Pune Leave & License Agreement** (catches **6-month deposit forfeiture clause**) |
| `FAIR-UTIL-001` | `UTILITY_NOTICE` clauses & dates | Flags disconnection warning where `noticePeriodDays < 15` when statutory Section 56 applies, or missing arrears breakup | `HIGH` | **MSEDCL Disconnection Notice** |
| `FAIR-MED-001` | `HOSPITAL_BILL` lump-sum rows | Flags any unitemized `"Miscellaneous" / "Consumables Bundle"` row exceeding `10%` of `computedLineItemsSumPaise` | `MEDIUM` | Hospital Discharge Bill |

---

## 5. HTTP API Route Plan

### 5.1 Master Endpoint Summary

| Endpoint | HTTP Method | Request Content-Type | Response Content-Type | Target Latency (P95) | Purpose |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `/api/health` | `GET` | None | `application/json` | `< 50 ms` | Cloud Run readiness probe, build metadata, and boolean Gemini config verification (11:15 AM canary check) |
| `/api/samples` | `GET` | Query (`?id=` optional) | `application/json` | `< 80 ms` | Lists the 3 curated Pune demo scenarios and serves deterministic sample fixtures for offline/metro-tunnel reliability |
| `/api/analyze` | `POST` | `multipart/form-data` or `application/json` | `application/json` | `< 8,500 ms` | Runs Gemini 2.5 Flash multimodal extraction + Zod validation + Deterministic Audit Engine |
| `/api/qa` | `POST` | `application/json` | `application/json` | `< 4,000 ms` | Answers citizen follow-up questions strictly grounded in extracted clauses and verified audit findings |
| `/api/letter/pdf` | `POST` | `application/json` | `application/pdf` | `< 600 ms` | Generates downloadable A4 Formal Dispute / Clarification Letter PDF via `pdf-lib` |

---

### 5.2 Per-Route Detailed Specifications

#### Route 1: `GET /api/health`
| Aspect | Specification |
| :--- | :--- |
| **Input Parameters** | None |
| **Processing Logic** | Checks process uptime, active region (`K_SERVICE` / `asia-south1`), configured model identifier (`gemini-2.5-flash`), and boolean presence of `GEMINI_API_KEY` (never exposes secret values) |
| **200 OK Payload** | `{ status: "ok", service: "nagriklens", model: "gemini-2.5-flash", geminiConfigured: boolean, region: string, timestampIST: string }` |
| **Error Responses** | `503 SERVICE_UNAVAILABLE` if mandatory runtime configuration is missing in production |

#### Route 2: `GET /api/samples`
| Aspect | Specification |
| :--- | :--- |
| **Query Parameters** | Optional `id` in `["pune-hospital-bill", "msedcl-disconnection-notice", "pune-leave-license"]` and optional `locale` (`en \| mr \| hi \| ta`) |
| **Processing Logic** | Without `id`: returns catalog cards for the 3 curated Pune scenarios (title, category, preview summary, trap badges). With `id`: returns the scenario's realistic sample document metadata/preview so `/api/analyze` can run live or via deterministic fixture fallback if metro connectivity drops |
| **200 OK Payload** | `{ samples: SampleCardMeta[] }` or `{ sample: SampleScenarioDetail }` |
| **Error Responses** | `404 SAMPLE_NOT_FOUND` if an unknown `id` is requested |

#### Route 3: `POST /api/analyze`
| Aspect | Specification |
| :--- | :--- |
| **Accepted Inputs** | **Mode A (`multipart/form-data`):** `file` (`image/jpeg`, `image/png`, `image/webp`, or `application/pdf`, max `10 MB`) + `locale` (`en \| mr \| hi \| ta`). **Mode B (`application/json`):** `{ sampleId: string, locale: SupportedLocale }` |
| **Execution Pipeline** | 1. Validate MIME type, byte size, and `locale` via Zod.<br>2. Invoke **Gemini 2.5 Flash** multimodal `generateContent` with `GeminiExtractionOutputSchema` JSON schema.<br>3. Parse & validate output at the Zod boundary.<br>4. Pass validated extraction into the **Deterministic Audit Engine** (`MATH-001`, `MATH-002`, `DUP-001`, `TIME-001`, `FAIR-*`).<br>5. Return `AnalyzeResponseSchema` and discard raw file bytes from memory. |
| **200 OK Payload** | `AnalyzeResponseSchema` |
| **Error Responses** | `400 INVALID_REQUEST`, `413 FILE_TOO_LARGE` (`> 10 MB`), `415 UNSUPPORTED_FILE_TYPE`, `422 UNREADABLE_DOCUMENT` (blurry/non-document image), `502 AI_EXTRACTION_FAILED` |

#### Route 4: `POST /api/qa`
| Aspect | Specification |
| :--- | :--- |
| **Accepted Input** | JSON body conforming to `QaRequestSchema` (`locale`, `question`, `extraction`, `audit`, `history`) |
| **Execution Pipeline** | 1. Validate payload via `QaRequestSchema`.<br>2. Construct a grounded system prompt locking numeric/date facts to `audit` and textual facts to `extraction.clauses` / `extraction.lineItems`.<br>3. Call **Gemini 2.5 Flash** with `QaResponseSchema` structured JSON output.<br>4. Enforce citation presence whenever `isGroundedInDocument == true`. |
| **200 OK Payload** | `QaResponseSchema` |
| **Error Responses** | `400 INVALID_QA_PAYLOAD`, `429 RATE_LIMITED`, `502 AI_QA_TIMEOUT` |

#### Route 5: `POST /api/letter/pdf`
| Aspect | Specification |
| :--- | :--- |
| **Accepted Input** | JSON body conforming to `LetterPdfRequestSchema` |
| **Execution Pipeline** | 1. Validate payload via `LetterPdfRequestSchema`.<br>2. Initialize an A4 document (`595.28 × 841.89 pt`) using `pdf-lib` with embedded standard fonts.<br>3. Render formal header (Date, Reference No., Recipient Authority, Subject line), concise dispute statement, an **Itemized Deterministic Audit Table** (Rule ID, Printed vs. Verified Amount in `₹`, Source Anchor, Verbatim Quote), requested relief, and citizen signature block.<br>4. Stream PDF bytes with `Content-Disposition: attachment; filename="nagriklens-dispute-letter.pdf"`. |
| **200 OK Payload** | Binary `application/pdf` stream |
| **Error Responses** | `400 INVALID_LETTER_PAYLOAD`, `500 PDF_RENDER_ERROR` |

---

## 6. Planned Target Directory Layout & 2-Person Module Ownership (Dec 5, 2026)

*Note: None of the application directories below exist in Stage 1. Locking `src/lib/schemas/*` first lets our 2-member team develop in parallel aboard the Pune Metro without merge conflicts.*

| Planned Path (Dec 5 Only) | Primary Owner | Responsibility | Allowed Dependencies |
| :--- | :--- | :--- | :--- |
| `src/lib/schemas/*` | **Yomesh + Asisa (Locked 10:50 AM)** | Single source of truth for Zod contracts & TypeScript inferred types | `zod` only |
| `src/lib/audit/*` | **Asisa Singh** | Pure deterministic integer-paise math, duplicate detection, IST countdowns, and civic fairness rules | `src/lib/schemas/*` only (**strictly zero `@google/genai` imports**) |
| `src/lib/samples/*` | **Asisa Singh** | Curated Pune Hospital Bill, MSEDCL Notice, and Leave & License deterministic fixtures | `src/lib/schemas/*` |
| `src/lib/gemini/*` | **Yomesh Raut** | Multimodal extraction, `EN/MR/HI/TA` localization & grounded Q&A wrappers around `gemini-2.5-flash` | `@google/genai`, `src/lib/schemas/*` |
| `src/lib/pdf/*` | **Asisa Singh** | `pdf-lib` A4 Formal Dispute / Clarification Letter layout builder & PDF output QA | `pdf-lib`, `src/lib/schemas/*` |
| `src/app/api/health`, `analyze`, `qa` | **Yomesh Raut** | Stateless Cloud Run readiness, multimodal extraction orchestration & grounded Q&A handlers | Internal `src/lib/*` modules |
| `src/app/api/samples`, `letter/pdf` | **Asisa Singh** | Pune civic sample catalog endpoint & server-side `pdf-lib` export handler | Internal `src/lib/*` modules |
| `src/app/*` & `src/components/*` | **Asisa Singh** | Responsive 3-screen citizen UI/UX, locale selector (`EN/MR/HI/TA`), and Marathi/Hindi Web Speech briefing controller | React 19 / Next.js 15 client primitives |

---

## 7. Cloud Run Deployment & Moving-Metro Operational Guardrails

| Parameter | Planned Configuration | Rationale for Pune Metro Live Build |
| :--- | :--- | :--- |
| **Live Production Endpoint** | `[Dec 5 Live Cloud Run URL — Provisioned live by 11:15 AM IST]` | Deployed live from scratch on Dec 5 per Rule 2 |
| **GCP Region** | `asia-south1` (Mumbai) | Lowest network RTT (~15–25 ms) from Pune cellular towers along the Pink Line |
| **Container Memory / CPU** | `1 GiB RAM`, `1 vCPU` | Headroom for concurrent in-memory PDF/image buffers + `pdf-lib` generation |
| **Warm Instance Policy** | `min-instances=1`, `max-instances=5` (during demo window) | Eliminates cold-start latency during live judging on Dec 5 |
| **Client Upload Compression** | HTML5 Canvas resize (`max dimension 1800px`, JPEG quality `0.82`) | Cuts 8 MB smartphone camera photos down to ~400–900 KB for rapid upload over fluctuating metro 4G/5G |
| **Secret Management** | `GEMINI_API_KEY` injected via Cloud Run environment/Secret Manager | API key never reaches browser bundles (`NEXT_PUBLIC_*` strictly forbidden for secrets) |

---

## 8. Team Roster & Parallel Execution Split (Team Size: 2 Members)

| Member | Contact & GitHub | Role | Dec 5 Moving-Metro Ownership (10:30 AM – 2:00 PM IST) |
| :--- | :--- | :--- | :--- |
| **Yomesh Raut** | `yomeshraut@gmail.com` · [github.com/YomEsh07-03](https://github.com/YomEsh07-03) | Lead Architect, Full-Stack & Gemini AI Integration | Early 11:15 AM Cloud Run skeleton deploy, Gemini 2.5 Flash extraction/localization/grounded Q&A pipeline (`/api/analyze`, `/api/qa`), and live Cloud Run deployment verification |
| **Asisa Singh** | `newaashi12@gmail.com` | Product, Frontend UI/UX, Deterministic Verification & QA | Deterministic TypeScript audit rules (`MATH-*`, `DUP-001`, `TIME-001`, `FAIR-*`) & Pune civic samples (`/api/samples`), responsive 3-screen UI/UX polish, Marathi/Hindi Web Speech audio briefing UX, and formal `pdf-lib` PDF + Stage-2 Writeup QA |
