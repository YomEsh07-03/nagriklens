"use client";

import { useEffect, useState } from "react";
import {
  CheckSquare,
  Download,
  FileSignature,
  Loader2,
  MessageSquareQuote,
  Send,
  Square,
} from "lucide-react";
import type {
  AnalyzeResponse,
  LetterTemplate,
  QAResponse,
  QATurn,
  SupportedLocale,
} from "@/lib/schemas";

interface ActionStudioProps {
  auditData: AnalyzeResponse | null;
  targetLanguage: SupportedLocale;
  externalPdfTriggerCount: number;
  onRequireDocument: () => void;
}

function resolveLetterTemplate(category: string | undefined): LetterTemplate {
  if (category === "UTILITY_NOTICE") return "UTILITY_STAY_CLARIFICATION";
  if (category === "RENTAL_AGREEMENT") return "RENTAL_CLAUSE_AMENDMENT";
  if (category === "WELFARE_NOTICE") return "WELFARE_RECONSIDERATION";
  return "BILLING_DISPUTE";
}

export function ActionStudio({
  auditData,
  targetLanguage,
  externalPdfTriggerCount,
  onRequireDocument,
}: ActionStudioProps) {
  const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
  const [questionInput, setQuestionInput] = useState("");
  const [qaEntries, setQaEntries] = useState<
    Array<{ question: string; response: QAResponse }>
  >([]);
  const [qaLoading, setQaLoading] = useState(false);
  const [qaError, setQaError] = useState<string | null>(null);

  const [senderName, setSenderName] = useState("Citizen Applicant");
  const [senderContact, setSenderContact] = useState("Pune, Maharashtra");
  const [recipientOrg, setRecipientOrg] = useState("");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [letterSubject, setLetterSubject] = useState("");
  const [letterBody, setLetterBody] = useState("");
  const [requestedAction, setRequestedAction] = useState("");
  const [pdfDownloading, setPdfDownloading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);

  useEffect(() => {
    setCheckedSteps({});
    setQaEntries([]);
    setQaError(null);
    setPdfError(null);

    if (!auditData) {
      setRecipientOrg("Hospital Billing Superintendent / Subdivision Officer");
      setReferenceNumber("");
      setLetterSubject(
        "Formal Request for Itemized Audit Verification & Rectification"
      );
      setLetterBody(
        "Upload a document or run one of the 3 Pune Live Demo cards above to populate a verified formal dispute letter with exact dates, reference IDs, and rupee discrepancies."
      );
      setRequestedAction(
        "Issue a corrected itemized statement before demanding settlement."
      );
      return;
    }

    const draft = auditData.guidance.draftFormalLetter;
    setRecipientOrg(
      draft.recipientOrganization || auditData.extractedDocument.issuerName
    );
    setReferenceNumber(auditData.extractedDocument.referenceNumber ?? "");
    setLetterSubject(draft.subject);
    setLetterBody(draft.body);
    setRequestedAction(draft.requestedActionSummary);
  }, [auditData]);

  const handleDownloadPdf = async () => {
    if (!auditData) {
      onRequireDocument();
      return;
    }

    setPdfDownloading(true);
    setPdfError(null);

    try {
      const finalizedBody = letterBody
        .replace(new RegExp("\\[YOUR NAME\\]", "gi"), senderName.trim() || "Citizen Applicant")
        .replace(new RegExp("\\[YOUR PHONE\\]", "gi"), senderContact.trim() || "Provided at Counter");

      const response = await fetch("/api/letter", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          locale: targetLanguage,
          letterTemplate: resolveLetterTemplate(
            auditData.extractedDocument.documentCategory
          ),
          senderName: senderName.trim() || "Citizen Applicant",
          senderContactLine: senderContact.trim() || null,
          recipientOrganization:
            recipientOrg.trim() || auditData.extractedDocument.issuerName,
          referenceNumber: referenceNumber.trim() || null,
          documentDateISO: auditData.extractedDocument.issueDateISO,
          subject: letterSubject.trim() || "Formal Civic Clarification Request",
          body: finalizedBody,
          selectedFindings: auditData.auditResult.findings,
          totalDisputedPaise:
            auditData.auditResult.totalDiscrepancyPaise > 0
              ? auditData.auditResult.totalDiscrepancyPaise
              : null,
          requestedActionSummary: requestedAction.trim(),
        }),
      });

      if (!response.ok) {
        const errPayload = (await response.json().catch(() => null)) as {
          message?: string;
        } | null;
        throw new Error(
          errPayload?.message ?? "Failed to generate formal A4 PDF."
        );
      }

      const blob = await response.blob();
      const downloadUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = `nagriklens-dispute-${(referenceNumber || auditData.auditId).toLowerCase().replace(new RegExp("[^a-z0-9\\-]+", "g"), "-")}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(downloadUrl);
    } catch (err) {
      setPdfError(
        err instanceof Error ? err.message : "Could not generate PDF."
      );
    } finally {
      setPdfDownloading(false);
    }
  };

  useEffect(() => {
    if (externalPdfTriggerCount > 0) {
      void handleDownloadPdf();
    }
  }, [externalPdfTriggerCount]);

  const submitQuestion = async (rawQuestion: string) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed) return;
    if (!auditData) {
      onRequireDocument();
      return;
    }

    setQaLoading(true);
    setQaError(null);

    const historyTurns: QATurn[] = qaEntries
      .slice(-3)
      .flatMap((entry) => [
        { role: "user" as const, content: entry.question },
        { role: "assistant" as const, content: entry.response.answer },
      ]);

    try {
      const response = await fetch("/api/qa", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          auditId: auditData.auditId,
          targetLanguage,
          question: trimmed,
          extractedDocument: auditData.extractedDocument,
          auditResult: auditData.auditResult,
          history: historyTurns,
        }),
      });

      const payload = (await response.json()) as QAResponse & {
        message?: string;
      };
      if (!response.ok) {
        throw new Error(payload.message ?? "Grounded Q&A request failed.");
      }

      setQaEntries((prev) => [...prev, { question: trimmed, response: payload }]);
      setQuestionInput("");
    } catch (err) {
      setQaError(
        err instanceof Error ? err.message : "Unable to answer right now."
      );
    } finally {
      setQaLoading(false);
    }
  };

  const quickQuestions = [
    "Which exact rows or clauses prove the overcharge or unfair term?",
    "What is the exact deadline and is a grievance officer listed?",
    "Does this document mention an interest rate or refund timeline?",
  ];

  const checklistItems = auditData?.guidance.actionChecklist ?? [
    "Upload a PDF/photo or select a Pune Live Demo scenario above.",
    "Review the integer-paise audit ledger and verbatim source quotes.",
    "Customize and download the A4 Formal Dispute Letter PDF.",
  ];

  return (
    <section
      id="action-studio"
      aria-label="Grounded Q&A and Formal Dispute Letter Studio"
      className="mx-auto max-w-7xl px-4 py-10 sm:px-6"
    >
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div
          data-cursor-card="true"
          className="flex flex-col justify-between rounded-[28px] border-2 border-[#09090B] bg-white p-6 shadow-brutal-8 sm:p-8 lg:col-span-6"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-ledger inline-flex items-center gap-1.5 rounded-full border-2 border-[#09090B] bg-[#FCE7F3] px-3 py-1 text-xs font-bold uppercase text-[#09090B]">
                <MessageSquareQuote
                  className="h-3.5 w-3.5 text-[#EC4899]"
                  aria-hidden="true"
                />
                GROUNDED Q&amp;A • /API/QA
              </span>
              <span className="font-mono-ledger rounded-full border-2 border-[#09090B] bg-[#059669] px-2.5 py-0.5 text-[11px] font-bold uppercase text-white">
                ZERO HALLUCINATION LOCK
              </span>
            </div>

            <h2 className="font-display mt-4 text-2xl leading-none text-[#09090B] sm:text-3xl">
              ASK YOUR DOCUMENT
            </h2>
            <p className="mt-2 text-sm text-[#09090B]/80">
              Answers strictly from extracted clauses &amp; deterministic math.
              Explicitly reports{" "}
              <span className="font-semibold">
                &ldquo;Not stated in this document&rdquo;
              </span>{" "}
              when absent.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              {quickQuestions.map((promptText) => (
                <button
                  key={promptText}
                  type="button"
                  disabled={!auditData || qaLoading}
                  onClick={() => void submitQuestion(promptText)}
                  className="nav-pill-btn rounded-full bg-[#FDF7FA] px-3 py-1.5 text-left text-xs font-semibold text-[#09090B] disabled:opacity-50"
                >
                  {promptText}
                </button>
              ))}
            </div>

            <div className="mt-5 max-h-[380px] space-y-4 overflow-y-auto pr-1">
              {qaEntries.length === 0 ? (
                <div className="rounded-[18px] border-2 border-dashed border-[#09090B]/40 bg-[#FDF7FA] p-5 text-sm text-[#09090B]/75">
                  {auditData
                    ? "Click a starter question above or ask anything about amounts, clauses, dates, or missing disclosures."
                    : "Run a Pune Demo Scenario or upload your own bill/notice first to unlock source-cited Q&A."}
                </div>
              ) : (
                qaEntries.map((entry, idx) => (
                  <div
                    key={`${entry.question}-${idx}`}
                    className="space-y-2 rounded-[18px] border-2 border-[#09090B] bg-[#FDF7FA] p-4 shadow-brutal-4"
                  >
                    <p className="text-xs font-bold uppercase tracking-wide text-[#DB2777]">
                      Q: {entry.question}
                    </p>
                    <p
                      lang={entry.response.targetLanguage}
                      className="text-sm leading-relaxed text-[#09090B]"
                    >
                      {entry.response.answer}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span
                        className={`font-mono-ledger rounded-full border-2 border-[#09090B] px-2.5 py-0.5 text-[10.5px] font-bold uppercase ${
                          entry.response.confidence === "not_in_document" ||
                          !entry.response.isGroundedInDocument
                            ? "bg-[#FCE7F3] text-[#09090B]"
                            : "bg-[#059669] text-white"
                        }`}
                      >
                        {entry.response.confidence === "not_in_document" ||
                        !entry.response.isGroundedInDocument
                          ? "NOT STATED IN THIS DOCUMENT"
                          : `GROUNDED • ${entry.response.confidence.toUpperCase()}`}
                      </span>

                      {entry.response.citations.map((cite) => (
                        <span
                          key={`${cite.refId}-${cite.sourceAnchor}`}
                          className="font-mono-ledger rounded-full border-2 border-[#09090B] bg-white px-2.5 py-0.5 text-[10.5px] font-semibold text-[#09090B]"
                        >
                          {cite.sourceAnchor}: &ldquo;
                          {cite.sourceQuote.slice(0, 68)}
                          {cite.sourceQuote.length > 68 ? "..." : ""}&rdquo;
                        </span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>

            {qaError && (
              <div
                role="alert"
                className="mt-4 rounded-[12px] border-2 border-[#09090B] bg-[#DC2626] px-4 py-2.5 text-xs font-bold text-white"
              >
                {qaError}
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submitQuestion(questionInput);
            }}
            className="mt-6 border-t-2 border-[#09090B] pt-4"
          >
            <label
              htmlFor="grounded-qa-input"
              className="block text-xs font-bold uppercase tracking-wide text-[#09090B]"
            >
              Ask a Question About This Document
            </label>
            <div className="mt-2 flex flex-col gap-2.5 sm:flex-row">
              <input
                id="grounded-qa-input"
                type="text"
                value={questionInput}
                onChange={(e) => setQuestionInput(e.target.value)}
                placeholder={
                  auditData
                    ? "e.g., Why is ₹52,700 wrong? Is a grievance officer named?"
                    : "Audit a document first to ask grounded questions..."
                }
                disabled={!auditData || qaLoading}
                className="min-w-0 flex-1 rounded-[12px] border-2 border-[#09090B] bg-[#FDF7FA] px-4 py-3 text-sm font-medium text-[#09090B] placeholder:text-[#09090B]/50 disabled:opacity-60"
              />
              <button
                type="submit"
                disabled={!auditData || qaLoading || !questionInput.trim()}
                className="btn-tactile-pink inline-flex items-center justify-center gap-2 rounded-[12px] px-5 py-3 text-xs font-bold uppercase tracking-wide disabled:opacity-50"
              >
                {qaLoading ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    Checking...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    Ask Gemini
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        <div
          id="letter-studio"
          data-cursor-card="true"
          className="flex flex-col justify-between rounded-[28px] border-2 border-[#09090B] bg-[#FCE7F3] p-6 shadow-brutal-8 sm:p-8 lg:col-span-6"
        >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-ledger inline-flex items-center gap-1.5 rounded-full border-2 border-[#09090B] bg-white px-3 py-1 text-xs font-bold uppercase text-[#09090B]">
                <FileSignature
                  className="h-3.5 w-3.5 text-[#EC4899]"
                  aria-hidden="true"
                />
                DISPUTE LETTER STUDIO • /API/LETTER
              </span>
              <span className="font-mono-ledger rounded-full border-2 border-[#09090B] bg-[#09090B] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#FDF7FA]">
                PDF-LIB A4 BINARY
              </span>
            </div>

            <h2 className="font-display mt-4 text-2xl leading-none text-[#09090B] sm:text-3xl">
              ACTION CHECKLIST &amp; FORMAL PDF
            </h2>

            <div className="mt-4 rounded-[18px] border-2 border-[#09090B] bg-white p-4 shadow-brutal-4">
              <p className="font-mono-ledger text-xs font-bold uppercase text-[#09090B]">
                CITIZEN ACTION CHECKLIST (CLICK TO MARK DONE)
              </p>
              <div className="mt-2.5 space-y-2">
                {checklistItems.map((step, index) => {
                  const done = Boolean(checkedSteps[index]);
                  return (
                    <button
                      key={`${index}-${step.slice(0, 20)}`}
                      type="button"
                      onClick={() =>
                        setCheckedSteps((prev) => ({
                          ...prev,
                          [index]: !prev[index],
                        }))
                      }
                      className="flex w-full items-start gap-2.5 rounded-[10px] p-1.5 text-left text-xs font-medium text-[#09090B] hover:bg-[#FDF7FA]"
                    >
                      {done ? (
                        <CheckSquare
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]"
                          aria-hidden="true"
                        />
                      ) : (
                        <Square
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#09090B]"
                          aria-hidden="true"
                        />
                      )}
                      <span
                        lang={targetLanguage}
                        className={done ? "line-through opacity-65" : ""}
                      >
                        {step}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="letter-sender-name"
                  className="block text-xs font-bold uppercase text-[#09090B]"
                >
                  Your Name (Sender)
                </label>
                <input
                  id="letter-sender-name"
                  type="text"
                  autoComplete="name"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  className="mt-1 w-full rounded-[10px] border-2 border-[#09090B] bg-white px-3 py-2 text-xs font-semibold text-[#09090B]"
                />
              </div>
              <div>
                <label
                  htmlFor="letter-sender-contact"
                  className="block text-xs font-bold uppercase text-[#09090B]"
                >
                  Phone / City Line
                </label>
                <input
                  id="letter-sender-contact"
                  type="text"
                  value={senderContact}
                  onChange={(e) => setSenderContact(e.target.value)}
                  className="mt-1 w-full rounded-[10px] border-2 border-[#09090B] bg-white px-3 py-2 text-xs font-semibold text-[#09090B]"
                />
              </div>
              <div>
                <label
                  htmlFor="letter-recipient-org"
                  className="block text-xs font-bold uppercase text-[#09090B]"
                >
                  Recipient Authority / Desk
                </label>
                <input
                  id="letter-recipient-org"
                  type="text"
                  value={recipientOrg}
                  onChange={(e) => setRecipientOrg(e.target.value)}
                  className="mt-1 w-full rounded-[10px] border-2 border-[#09090B] bg-white px-3 py-2 text-xs font-semibold text-[#09090B]"
                />
              </div>
              <div>
                <label
                  htmlFor="letter-ref-num"
                  className="block text-xs font-bold uppercase text-[#09090B]"
                >
                  Bill / Notice Reference
                </label>
                <input
                  id="letter-ref-num"
                  type="text"
                  value={referenceNumber}
                  onChange={(e) => setReferenceNumber(e.target.value)}
                  className="font-mono-ledger mt-1 w-full rounded-[10px] border-2 border-[#09090B] bg-white px-3 py-2 text-xs font-semibold text-[#09090B]"
                />
              </div>
            </div>

            <div className="mt-3">
              <label
                htmlFor="letter-subject"
                className="block text-xs font-bold uppercase text-[#09090B]"
              >
                Formal Subject Line
              </label>
              <input
                id="letter-subject"
                type="text"
                value={letterSubject}
                onChange={(e) => setLetterSubject(e.target.value)}
                className="mt-1 w-full rounded-[10px] border-2 border-[#09090B] bg-white px-3 py-2 text-xs font-bold text-[#09090B]"
              />
            </div>

            <div className="mt-3">
              <label
                htmlFor="letter-body"
                className="block text-xs font-bold uppercase text-[#09090B]"
              >
                Editable Dispute / Clarification Body
              </label>
              <textarea
                id="letter-body"
                rows={5}
                value={letterBody}
                onChange={(e) => setLetterBody(e.target.value)}
                className="mt-1 w-full rounded-[12px] border-2 border-[#09090B] bg-white p-3 text-xs leading-relaxed text-[#09090B]"
              />
            </div>

            {pdfError && (
              <div
                role="alert"
                className="mt-3 rounded-[10px] border-2 border-[#09090B] bg-[#DC2626] px-3 py-2 text-xs font-bold text-white"
              >
                {pdfError}
              </div>
            )}
          </div>

          <div className="mt-5">
            <button
              type="button"
              disabled={pdfDownloading}
              onClick={() => void handleDownloadPdf()}
              className="btn-tactile-pink flex w-full items-center justify-center gap-2 rounded-[14px] px-5 py-3.5 text-sm font-bold uppercase tracking-wide disabled:opacity-60"
            >
              {pdfDownloading ? (
                <>
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  Rendering A4 PDF...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" aria-hidden="true" />
                  Download Formal A4 PDF
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
