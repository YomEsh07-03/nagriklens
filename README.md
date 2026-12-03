> **Stage 1 Design & Architecture Submission Only — Strict Rule 2 Compliance**
>
> This repository is a **Stage 1 Planning, Design & Architecture Submission** for **Build with Gemini: Pune Metro Edition** (GDG Pune). In strict compliance with **Rule 2**, this repository contains **zero application code**, no `package.json`, no `src/`, no `Dockerfile`, and no pre-built prototype files. **100% of the NagrikLens working prototype will be coded, tested, and deployed live aboard the Pune Metro Pink Line on Saturday, 5 December 2026.**

# NagrikLens

**Theme:** `Civic and Community Tools`  
**Tagline:** *Read clearly. Spot traps. Act fairly — in your own language.*  
**Team Size:** 2 Members (Yomesh Raut & Asisa Singh)  
**Live Cloud Run URL:** `[Dec 5 Live Cloud Run URL — Deployed live aboard Pune Metro by 11:15 AM IST]`

---

## Project Overview — NagrikLens

Across Pune and Maharashtra, everyday citizens—working families, senior citizens, tenants, and commuters—routinely receive high-stakes documents written in dense English legalese, abbreviated billing codes, or rigid bureaucratic templates:

- **Itemized Hospital Discharge Bills** hiding arithmetic overcharges, unbundled surcharges, or duplicate consumable entries when families are under acute emotional stress.
- **MSEDCL Electricity Disconnection Notices** burying urgent statutory deadlines (such as Section 56 disconnection windows) beneath tariff jargon and arrears tables.
- **Government Welfare & Scheme Rejection Slips** where curable document deficiencies go unappealed because citizens cannot decode the rejection code or appeal deadline in time.
- **Pune Leave & License (Rental) Agreements** embedding one-sided lock-in clauses or punitive multi-month security deposit forfeiture terms.

**NagrikLens** is a mobile-first, stateless civic document auditor and action copilot built for real-world Indian citizens. A user snaps a photo or uploads a PDF of a confusing bill, notice, or agreement and receives within seconds:

1. **Multilingual Plain-Language Breakdown** in **English, Marathi (मराठी), Hindi (हिन्दी), or Tamil (தமிழ்)**—including a hands-free **Web Speech Audio** readout for low-literacy or visually fatigued users.
2. **Zero-Hallucination Math & Trap Audit** catching exact rupee/paise billing discrepancies, duplicate charges, urgent statutory countdowns, and unfair clauses—backed by verbatim source quotes.
3. **Actionable Citizen Recourse** via grounded, source-cited Q&A and a one-tap **Formal Dispute / Clarification Letter PDF** ready to print, email, or submit at a billing desk or civic ward office.

---

## Why Hybrid AI + Deterministic Verification (Not a Prompt Wrapper)

Relying on a raw LLM prompt to verify hospital bill totals or calculate statutory notice deadlines invites arithmetic hallucinations and non-reproducible advice. **NagrikLens** enforces a strict architectural separation between **multimodal AI perception/communication** and **deterministic programmatic verification**:

| Responsibility | Gemini 2.5 Flash Layer (`@google/genai`) | Pure TypeScript Deterministic Audit Engine | Why This Split Matters |
| :--- | :--- | :--- | :--- |
| **Document Ingestion** | Multimodal OCR + layout-aware extraction from skewed mobile camera photos & scanned PDFs into strict JSON schemas with verbatim quotes | Validates schema invariants via Zod before any downstream computation runs | Handles messy real-world scans while guaranteeing typed inputs |
| **Financial Math Audit** | Extracts printed quantities, unit rates, taxes, discounts, and printed totals without doing mental math | Converts all currency into **integer paise** (`₹1 = 100 paise`), recomputes `qty × unitRatePaise` and line-item sums, and flags exact paise deltas | Zero floating-point drift and zero LLM arithmetic hallucination |
| **Duplicate Fee Detection** | Normalizes raw line descriptions and extracts billing/HSN codes + service dates | Runs deterministic token-fingerprint & same-day/same-rate duplicate detection across line items | Reproducible evidence citing exact duplicate row anchors |
| **Statutory Deadlines** | Extracts printed `issueDate` and `dueDate` / notice period references | Computes exact calendar-day countdowns in `Asia/Kolkata` (`CRITICAL ≤ 5d`, `HIGH ≤ 14d`, `OVERDUE < 0d`) | Prevents date math errors on urgent disconnection or appeal windows |
| **Civic Fairness Checks** | Extracts structured contract parameters (deposit months, lock-in months, forfeiture terms, statutory refs) | Evaluates deterministic civic rule packs (`FAIR-RENT-001`, `FAIR-UTIL-001`, `FAIR-MED-001`) with fixed severity thresholds | Transparent, auditable rule IDs instead of subjective prompt opinions |
| **Localization & Q&A** | Delivers empathetic explanations in **English, Marathi, Hindi, and Tamil**, plus **source-cited Q&A** anchored strictly to extracted clauses and audit findings | Supplies immutable audit findings that Gemini must cite verbatim without overriding numbers or dates | Citizens get natural native-language clarity backed by hard math |

---

## System Architecture & Data Flow

NagrikLens runs as a single, stateless **Next.js 15** container deployed on **Google Cloud Run (`asia-south1` Mumbai)** for low-latency mobile access along the Pune Metro corridor. No citizen documents or PII are persisted to disk or external databases.

### 1. System Architecture Diagram

```mermaid
flowchart TB
    subgraph Client["Citizen Mobile / Desktop Browser"]
        UI["Browser UI (Next.js 15 App Router — EN / MR / HI / TA)"]
        Audio["Web Speech Audio (window.speechSynthesis Readout)"]
        PDFDownload["Formal Dispute Letter PDF Download"]
    end

    subgraph CloudRun["Google Cloud Run — Next.js 15 Stateless Service (asia-south1)"]
        AnalyzeRoute["POST /api/analyze & GET /api/samples"]
        QARoute["POST /api/qa (Source-Cited Q&A)"]
        LetterRoute["POST /api/letter/pdf"]
        ZodGate["Zod Schema Validation Boundary"]
        AuditEngine["Deterministic TypeScript Audit Engine (Integer-Paise Math + Duplicate + Deadline + Fairness Rules)"]
        PdfEngine["pdf-lib Document Builder (Printable A4 Formal Dispute Letter)"]
    end

    subgraph GoogleAI["Google Gemini API"]
        Gemini["Gemini 2.5 Flash (Multimodal Structured Extraction, Localization & Grounded Q&A)"]
    end

    UI -->|"1. Upload Photo / PDF + Locale"| AnalyzeRoute
    AnalyzeRoute -->|"2. Multimodal Prompt + JSON Schema"| Gemini
    Gemini -->|"3. Structured Extraction + Verbatim Quotes"| ZodGate
    ZodGate -->|"4. Validated Extraction Payload"| AuditEngine
    AuditEngine -->|"5. Verified Math + Trap Report"| UI
    UI -->|"6a. Localized Summary Script"| Audio
    UI -->|"6b. Follow-up Citizen Question"| QARoute
    QARoute <-->|"Grounded Context + Citations"| Gemini
    UI -->|"6c. Selected Findings + Dispute Metadata"| LetterRoute
    LetterRoute --> PdfEngine
    PdfEngine -->|"7. Signed-Ready A4 PDF Binary"| PDFDownload
```

### 2. Request Sequence Diagram

```mermaid
sequenceDiagram
    autonumber
    actor Citizen as Citizen (Browser UI)
    participant CR as Cloud Run (Next.js 15 Service)
    participant G25 as Gemini 2.5 Flash
    participant DAE as Deterministic Audit Engine
    participant WS as Web Speech Audio
    participant PDF as pdf-lib Engine

    Citizen->>CR: POST /api/analyze (Compressed Image/PDF + Target Locale)
    CR->>G25: Multimodal generateContent (Strict JSON Response Schema)
    G25-->>CR: Extracted Line Items, Clauses, Dates, Verbatim Quotes & Localized Summary
    CR->>DAE: Execute Zod Validation + Integer-Paise Math, Duplicate, Deadline & Fairness Rules
    DAE-->>CR: DeterministicAuditReport (Exact Paise Deltas, Urgency Countdown, Rule Findings)
    CR-->>Citizen: 200 OK Unified AnalyzeResponse JSON
    Citizen->>WS: Trigger Native Voice Briefing (English / Marathi / Hindi / Tamil)
    Citizen->>CR: POST /api/qa (Follow-up Question + Verified Context)
    CR->>G25: Grounded Q&A Request (Cite Clause/Row Anchors Only)
    G25-->>CR: Localized Answer + Verbatim Source Citations
    CR-->>Citizen: 200 OK Grounded Q&A Response
    Citizen->>CR: POST /api/letter/pdf (Verified Findings + Recipient Details)
    CR->>PDF: Render A4 Formal Dispute / Clarification Letter with Itemized Audit Table
    PDF-->>CR: PDF Byte Stream (application/pdf)
    CR-->>Citizen: Download Formal Dispute Letter PDF
```

Detailed data contracts and endpoint specifications are documented in [`docs/architecture.md`](docs/architecture.md).

---

## 3 Curated Pune Demo Scenarios (Planned for Dec 5)

To guarantee crisp, verifiable live demonstrations—even across underground or cell-handoff stretches on the Pune Metro—NagrikLens will ship with three realistic Pune civic scenarios alongside live camera/PDF upload:

1. **Hospital Discharge Bill (Pune Multi-Specialty Billing Audit):**
   - **What NagrikLens Catches:** Flags an exact **₹4,500 (`450000` paise) arithmetic discrepancy** between itemized charges and the printed grand total, plus a **duplicate consumable charge** billed twice on the same date, and generates an itemized billing dispute letter addressed to the hospital billing desk.
2. **MSEDCL Electricity Disconnection Notice (Urgent Utility Action):**
   - **What NagrikLens Catches:** Decodes tariff/arrears tables into plain Marathi/English, triggers a **`CRITICAL` 5-day statutory deadline countdown**, highlights consumer rights before supply disconnection, and generates a formal clarification and meter/arrears verification request for the local MSEDCL subdivision office.
3. **Pune Leave & License Agreement (Tenant Trap Detection):**
   - **What NagrikLens Catches:** Detects an aggressive **6-month security deposit forfeiture clause** tied to early exit/lock-in ambiguity, explains tenant exposure in plain language, and generates a constructive clause-amendment addendum request before signing/registration.

---

## UI Wireframe Preview

![NagrikLens 3-Screen Wireframe](docs/wireframes/nagriklens-3-screens.svg)

*Planned 3-screen mobile-first citizen workflow: **(1) Capture / Curated Pune Scenario Selector** → **(2) Multilingual Plain-Language Summary, Web Speech Audio & Deterministic Trap/Math Audit Cards** → **(3) Source-Cited Q&A & One-Tap `pdf-lib` Formal Dispute Letter PDF Export**.*

---

## 2-Hour Moving-Metro Build Plan (Dec 5, 10:30 AM – 2:00 PM IST)

Designed for **2-person parallel execution** aboard the **Pune Metro Pink Line** on **Saturday, 5 December 2026**. Locking shared Zod contracts in the first 20 minutes lets both workstreams run concurrently without merge conflicts and hits an early Cloud Run deploy by **11:15 AM**:

- **Track A — Yomesh Raut:** Cloud Run skeleton deploy (`asia-south1`), Gemini 2.5 Flash multimodal extraction / localization / grounded Q&A pipeline, and live deployment verification.
- **Track B — Asisa Singh:** Deterministic TypeScript audit rules & curated Pune civic samples, responsive 3-screen UI/UX polish, Marathi/Hindi Web Speech audio briefing UX, and formal `pdf-lib` Dispute Letter PDF + Stage-2 Writeup QA.

| Time Window (IST) | Phase | Yomesh Raut (Infra + Gemini AI) | Asisa Singh (Audit Rules + UI/UX + QA) | Verification Gate |
| :--- | :--- | :--- | :--- | :--- |
| **10:30 – 10:50 AM** | **0. Live Scaffold & Shared Contracts** | Initialize Next.js 15 + TypeScript repo, configure `@google/genai`, `zod`, `pdf-lib`, and `/api/health` | Co-lock Zod schemas (`src/lib/schemas/*`) and scaffold 3-screen mobile layout shell + Pune sample fixtures | Local build green; zero TypeScript errors; contracts locked |
| **10:50 – 11:15 AM** | **1. Early Cloud Run Canary Deploy** | Containerize & deploy initial skeleton to **Google Cloud Run (`asia-south1`)**, bind `GEMINI_API_KEY` | Implement `/api/samples` + integer-paise math & duplicate rules (`MATH-001/002`, `DUP-001`) | **Public Cloud Run URL live by 11:15 AM**; `GET /api/health` returns `200 OK` |
| **11:15 – 12:00 PM** | **2. Parallel Core Pipelines** | Build Gemini 2.5 Flash multimodal extraction + `EN/MR/HI/TA` localization + `/api/analyze` integration | Complete `TIME-001` IST countdown & `FAIR-*` civic rules; wire Screen 1 upload/samples & Screen 2 verified cards | All 3 Pune scenarios pass exact paise, duplicate, deadline & clause checks |
| **12:00 – 12:40 PM** | **3. Grounded Q&A, Audio & PDF Studio** | Build source-cited `POST /api/qa` endpoint with strict clause/row anchor enforcement | Wire Marathi/Hindi Web Speech audio briefing UX, Screen 3 checklist, and `pdf-lib` `/api/letter/pdf` A4 export | End-to-end upload/sample → audit → audio → Q&A → PDF flow verified |
| **12:40 – 1:00 PM** | **4. Production Metro Deploy** | Deploy full MVP revision to Cloud Run (`min-instances=1`), verify latency & low-data error handling | Run mobile viewport, Marathi/Hindi voice fallback, and live HTTPS smoke tests across all 3 scenarios | **Full MVP live on Cloud Run before leaving the train at 1:00 PM** |
| **1:00 – 2:00 PM** | **5. Final QA, Writeup & Submission** | Lock production Cloud Run revision, verify public endpoints & repo cleanliness, update live URL | Finalize formal PDF formatting QA, demo walkthrough rehearsal, and Stage-2 submission writeup | **Final Stage-2 Hackathon Submission completed before 2:00 PM** |

---

## Team & Shipping Track Record

### Team Members (Team Size: 2)
- **Yomesh Raut** — `yomeshraut@gmail.com` | GitHub: [https://github.com/YomEsh07-03](https://github.com/YomEsh07-03) | **Role:** Lead Architect, Full-Stack & Gemini AI Integration
- **Asisa Singh** — `newaashi12@gmail.com` | **Role:** Product, Frontend UI/UX, Deterministic Verification & QA

### Prior Live Shipped Builds (Proving Full-Stack + AI Execution Speed)
- **CleanCity** ([https://cleancity-sqdwos.freebuff.site](https://cleancity-sqdwos.freebuff.site)) — Civic web application deployed live
- **ArthaPulse AI** ([https://arthapulse-ai-eight.vercel.app](https://arthapulse-ai-eight.vercel.app) | [https://github.com/YomEsh07-03/arthapulse-ai](https://github.com/YomEsh07-03/arthapulse-ai)) — Deployed AI analytics web app
- **R.V AI** ([https://rv-ai-pi.vercel.app/](https://rv-ai-pi.vercel.app/) | [https://github.com/YomEsh07-03/rv-ai](https://github.com/YomEsh07-03/rv-ai)) — Geo-spatial computer vision web app for urban road infrastructure monitoring (YOLOv8 defect detection, Hazard Priority Index, and OpenCV privacy processing), built collaboratively by Yomesh Raut and Asisa Singh.
