"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertOctagon,
  CheckCircle2,
  Clock,
  Download,
  FileCheck2,
  Loader2,
  Pause,
  Play,
  Quote,
  ShieldCheck,
  Sparkles,
  Upload,
} from "lucide-react";
import { CLIENT_STORAGE_KEY } from "@/lib/db/store";
import {
  AnalyzeResponse,
  AnalyzeResponseSchema,
  DocumentCategory,
  SupportedLocale,
} from "@/lib/schemas";
import { ActionStudio } from "./ActionStudio";
import { PinkCursor } from "./PinkCursor";
import {
  ExtensibleRulePack,
  PublicSampleSummary,
  ScenarioCarousel,
} from "./ScenarioCarousel";
import { SpeechBriefingCard } from "./SpeechBriefingCard";

const LANGUAGE_OPTIONS: Array<{
  code: SupportedLocale;
  label: string;
  langAttr: string;
}> = [
  { code: "en", label: "EN", langAttr: "en" },
  { code: "mr", label: "मराठी", langAttr: "mr" },
  { code: "hi", label: "हिन्दी", langAttr: "hi" },
  { code: "ta", label: "தமிழ்", langAttr: "ta" },
];

const FAIR_PACK_BY_CATEGORY: Record<DocumentCategory, string> = {
  HOSPITAL_BILL: "FAIR-MED-001",
  UTILITY_NOTICE: "FAIR-UTIL-001",
  RENTAL_AGREEMENT: "FAIR-RENT-001",
  WELFARE_NOTICE: "FAIR-WELF-001",
  OTHER_CIVIC_DOC: "FAIR-CIVIC-001",
};

function formatINRFromPaise(paise: number | null): string {
  if (paise === null) return "N/A";
  const sign = paise < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(paise));
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  if (rem === 0) {
    return `${sign}₹${rupees.toLocaleString("en-IN")}`;
  }
  return `${sign}₹${rupees.toLocaleString("en-IN")}.${String(rem).padStart(2, "0")}`;
}

async function downscaleLargePhotoIfNeeded(file: File): Promise<File> {
  if (
    !file.type.startsWith("image/") ||
    file.type === "image/webp" ||
    file.size <= 3_500_000
  ) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const maxDim = 1800;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
            return;
          }
          resolve(
            new File([blob], file.name.replace(new RegExp("\\.[^.]+$"), ".jpg"), {
              type: "image/jpeg",
            })
          );
        },
        "image/jpeg",
        0.84
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };
    img.src = objectUrl;
  });
}

export function NagrikLensApp() {
  const [targetLanguage, setTargetLanguage] = useState<SupportedLocale>("en");
  const [samples, setSamples] = useState<PublicSampleSummary[]>([]);
  const [auditData, setAuditData] = useState<AnalyzeResponse | null>(null);
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);
  const [activeFile, setActiveFile] = useState<File | null>(null);
  const [selectedPack, setSelectedPack] = useState<ExtensibleRulePack | null>(
    null
  );
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [marqueePaused, setMarqueePaused] = useState(false);
  const [footerPdfTrigger, setFooterPdfTrigger] = useState(0);
  const [footerRefLabel, setFooterRefLabel] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dropzoneRef = useRef<HTMLDivElement | null>(null);
  const bentoSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    fetch("/api/samples")
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { samples?: PublicSampleSummary[] } | null) => {
        if (payload?.samples) {
          setSamples(payload.samples);
        }
      })
      .catch(() => {});

    try {
      const savedRaw = window.localStorage.getItem(CLIENT_STORAGE_KEY);
      if (savedRaw) {
        const parsedList = JSON.parse(savedRaw) as unknown;
        if (Array.isArray(parsedList) && parsedList.length > 0) {
          const validFirst = AnalyzeResponseSchema.safeParse(parsedList[0]);
          if (validFirst.success) {
            setAuditData(validFirst.data);
            setTargetLanguage(validFirst.data.targetLanguage);
            setActiveSampleId(validFirst.data.sampleId ?? null);
          }
        }
      }
    } catch {}
  }, []);

  const persistAuditLocally = (record: AnalyzeResponse) => {
    try {
      const existingRaw = window.localStorage.getItem(CLIENT_STORAGE_KEY);
      const existingList = existingRaw
        ? (JSON.parse(existingRaw) as unknown[])
        : [];
      const filtered = Array.isArray(existingList)
        ? existingList.filter(
            (item) =>
              typeof item === "object" &&
              item !== null &&
              (item as { auditId?: string }).auditId !== record.auditId
          )
        : [];
      const updated = [record, ...filtered].slice(0, 10);
      window.localStorage.setItem(CLIENT_STORAGE_KEY, JSON.stringify(updated));
    } catch {}
  };

  const executeAnalyzeRequest = async (params: {
    file?: File;
    sampleId?: string;
    language: SupportedLocale;
    scrollToBento?: boolean;
  }) => {
    setIsAnalyzing(true);
    setAnalyzeError(null);

    if (params.scrollToBento) {
      bentoSectionRef.current?.scrollIntoView({ behavior: "smooth" });
    }

    try {
      const formData = new FormData();
      formData.set("targetLanguage", params.language);

      if (params.sampleId) {
        formData.set("sampleId", params.sampleId);
      } else if (params.file) {
        if (params.file.size > 6 * 1024 * 1024) {
          throw new Error("File exceeds the 6 MB maximum upload limit.");
        }
        const preparedFile = await downscaleLargePhotoIfNeeded(params.file);
        formData.set("file", preparedFile);
      } else {
        throw new Error("Select a PDF or photo to audit.");
      }

      const response = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });

      const payload = (await response.json()) as AnalyzeResponse & {
        message?: string;
      };

      if (!response.ok) {
        throw new Error(
          payload.message ?? "Document analysis failed on server."
        );
      }

      setAuditData(payload);
      persistAuditLocally(payload);
      setFooterRefLabel(payload.extractedDocument.referenceNumber ?? "");
    } catch (err) {
      setAnalyzeError(
        err instanceof Error ? err.message : "Could not analyze document."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleLanguageChange = (nextLang: SupportedLocale) => {
    setTargetLanguage(nextLang);
    if (isAnalyzing || nextLang === targetLanguage) return;

    if (activeSampleId) {
      void executeAnalyzeRequest({
        sampleId: activeSampleId,
        language: nextLang,
        scrollToBento: false,
      });
    } else if (activeFile) {
      void executeAnalyzeRequest({
        file: activeFile,
        language: nextLang,
        scrollToBento: false,
      });
    }
  };

  const handleUploadFile = (file: File) => {
    setActiveFile(file);
    setActiveSampleId(null);
    void executeAnalyzeRequest({
      file,
      language: targetLanguage,
      scrollToBento: true,
    });
  };

  const handleRunLiveSample = (sampleId: string) => {
    setActiveSampleId(sampleId);
    setActiveFile(null);
    setSelectedPack(null);
    void executeAnalyzeRequest({
      sampleId,
      language: targetLanguage,
      scrollToBento: true,
    });
  };

  const handleSelectExtensiblePack = (pack: ExtensibleRulePack) => {
    setSelectedPack(pack);
    dropzoneRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    window.setTimeout(() => {
      fileInputRef.current?.focus();
    }, 350);
  };

  const scrollToUploadZone = () => {
    dropzoneRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    fileInputRef.current?.focus();
  };

  const activeCategory = auditData?.extractedDocument.documentCategory;
  const activeFairPack = activeCategory
    ? FAIR_PACK_BY_CATEGORY[activeCategory]
    : selectedPack?.packCode ?? "FAIR-MED-001";

  const topFinding = auditData?.auditResult.findings[0];
  const verdictHeadline = auditData
    ? auditData.auditResult.totalDiscrepancyPaise > 0
      ? `${formatINRFromPaise(auditData.auditResult.totalDiscrepancyPaise)} OVERCHARGE CAUGHT • ${activeFairPack}`
      : topFinding
        ? `${topFinding.title.toUpperCase()} • ${activeFairPack}`
        : `MATH & CLAUSES VERIFIED CLEAN • ${activeFairPack}`
    : "₹4,500 OVERCHARGE CAUGHT • FAIR-MED-001";

  const verdictSubtext = auditData
    ? `${auditData.extractedDocument.issuerName} (${auditData.auditResult.findings.length} deterministic flag${auditData.auditResult.findings.length === 1 ? "" : "s"})`
    : "Ready: Upload your bill/notice or run a 1-click Pune Demo PDF below.";

  const marqueeText =
    "INTEGER-PAISE MATH AUDIT  •  GEMINI 3.6 FLASH VISION  •  ZERO FILE STORAGE  •  BUILT ON PUNE METRO PINK LINE  •  MARATHI / HINDI / TAMIL / ENGLISH  •  ";

  const activeSamplePdfUrl = activeSampleId
    ? samples.find((s) => s.id === activeSampleId)?.pdfPath ?? null
    : null;

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <PinkCursor />

      <a
        href="#audit-hero"
        className="visually-hidden left-4 top-4 z-50 rounded-[10px] border-2 border-[#09090B] bg-[#EC4899] px-4 py-2 text-xs font-bold uppercase text-white focus:fixed"
      >
        Skip to main audit workspace
      </a>

      <header className="sticky top-4 z-30 mx-4">
        <nav
          aria-label="Primary"
          className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 rounded-[12px] border-2 border-[#09090B] bg-[#FDF7FA]/90 px-4 py-3 backdrop-blur-xl shadow-brutal-4"
        >
          <div className="flex items-center gap-2.5">
            <a
              href="#audit-hero"
              className="font-display text-xl tracking-tight text-[#09090B] sm:text-2xl"
            >
              NAGRIKLENS
            </a>
            <span className="font-mono-ledger rounded-full border-2 border-[#09090B] bg-[#EC4899] px-2.5 py-0.5 text-[11px] font-bold uppercase text-white">
              PINK LINE
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Target civic explanation language"
              className="flex flex-wrap items-center gap-1.5"
            >
              {LANGUAGE_OPTIONS.map((lang) => {
                const isSelected = targetLanguage === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    lang={lang.langAttr}
                    disabled={isAnalyzing}
                    onClick={() => handleLanguageChange(lang.code)}
                    aria-pressed={isSelected}
                    className={`nav-pill-btn min-h-[34px] min-w-[42px] rounded-[8px] px-2.5 py-1 text-xs font-bold ${
                      isSelected
                        ? "bg-[#EC4899] text-white"
                        : "bg-white text-[#09090B]"
                    } disabled:opacity-60`}
                  >
                    {lang.label}
                  </button>
                );
              })}
            </div>

            <span className="font-mono-ledger inline-flex items-center gap-1.5 rounded-[8px] border-2 border-[#09090B] bg-[#FCE7F3] px-2.5 py-1 text-[11px] font-bold uppercase text-[#09090B] shadow-brutal-2">
              <ShieldCheck
                className="h-3.5 w-3.5 text-[#059669]"
                aria-hidden="true"
              />
              ZERO DATA SAVED
            </span>
          </div>
        </nav>
      </header>

      <div className="mt-6 border-y-2 border-[#09090B] bg-[#09090B] py-2.5 text-[#FDF7FA]">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 sm:px-6">
          <div className="min-w-0 flex-1 overflow-hidden">
            <div
              className={`marquee-track flex w-max items-center whitespace-nowrap font-mono-ledger text-xs font-bold tracking-wider ${
                marqueePaused ? "marquee-paused" : ""
              }`}
            >
              <span className="pr-4 text-[#FCE7F3]">{marqueeText}</span>
              <span aria-hidden="true" className="pr-4 text-[#EC4899]">
                {marqueeText}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMarqueePaused((prev) => !prev)}
            aria-label={
              marqueePaused
                ? "Play civic capability marquee"
                : "Pause civic capability marquee"
            }
            className="font-mono-ledger inline-flex shrink-0 items-center gap-1 rounded-[8px] border-2 border-[#FDF7FA] bg-[#09090B] px-2.5 py-1 text-[10px] font-bold uppercase text-[#FDF7FA] hover:bg-[#EC4899]"
          >
            {marqueePaused ? (
              <>
                <Play className="h-3 w-3" aria-hidden="true" />
                Play
              </>
            ) : (
              <>
                <Pause className="h-3 w-3" aria-hidden="true" />
                Pause
              </>
            )}
          </button>
        </div>
      </div>

      <main>
        <section className="mx-auto max-w-7xl px-4 pb-8 pt-10 sm:px-6 lg:pt-14">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono-ledger inline-block -rotate-2 rounded-[10px] border-2 border-[#09090B] bg-[#FCE7F3] px-3.5 py-1.5 text-xs font-bold uppercase tracking-wide text-[#09090B] shadow-brutal-4">
                  PUNE METRO PINK LINE • STATELESS AI
                </span>

                {selectedPack && (
                  <span className="font-mono-ledger inline-flex items-center gap-1.5 rounded-[10px] border-2 border-[#09090B] bg-white px-3 py-1.5 text-xs font-bold text-[#DB2777] shadow-brutal-2">
                    ACTIVE PACK: {selectedPack.packCode} ({selectedPack.title})
                  </span>
                )}
              </div>

              <h1
                id="audit-hero"
                tabIndex={-1}
                className="font-display glitch-display mt-6 text-[clamp(3.2rem,7vw,7rem)] leading-[0.85] text-[#09090B] outline-none"
              >
                AUDIT BEFORE YOU PAY
              </h1>

              <p className="mt-5 max-w-2xl text-base font-medium leading-relaxed text-[#09090B]/85 sm:text-lg">
                Read clearly. Spot traps. Act fairly — in{" "}
                <span className="font-bold underline decoration-[#EC4899] decoration-4 underline-offset-4">
                  English, मराठी, हिन्दी, or தமிழ்
                </span>
                . Gemini 3.6 Flash extracts verbatim rows &amp; clauses while a
                pure TypeScript paise engine verifies every rupee and deadline.
              </p>

              <div
                ref={dropzoneRef}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                  const dropped = e.dataTransfer.files?.[0];
                  if (dropped) {
                    handleUploadFile(dropped);
                  }
                }}
                className={`mt-7 rounded-[24px] border-2 border-[#09090B] p-5 transition-colors sm:p-6 ${
                  isDragOver ? "bg-[#FCE7F3]" : "bg-white"
                } shadow-brutal-8`}
              >
                <input
                  ref={fileInputRef}
                  id="hero-document-upload"
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const picked = e.target.files?.[0];
                    if (picked) {
                      handleUploadFile(picked);
                    }
                    e.currentTarget.value = "";
                  }}
                  className="visually-hidden"
                />

                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <label
                      htmlFor="hero-document-upload"
                      className="block text-sm font-bold uppercase tracking-wide text-[#09090B]"
                    >
                      {selectedPack
                        ? `Upload ${selectedPack.title} (PDF / Photo)`
                        : "Drop Hospital Bill, MSEDCL Notice, or Lease"}
                    </label>
                    <p className="font-mono-ledger mt-1 text-xs text-[#09090B]/70">
                      JPEG • PNG • WEBP • PDF | Magic-Byte Verified | Zero Disk
                      Storage
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => fileInputRef.current?.click()}
                    className="btn-tactile-pink-hero inline-flex shrink-0 items-center justify-center gap-2.5 rounded-[16px] px-6 py-4 text-sm font-bold uppercase tracking-wide disabled:opacity-60"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2
                          className="h-5 w-5 animate-spin"
                          aria-hidden="true"
                        />
                        Auditing Live...
                      </>
                    ) : (
                      <>
                        <Upload className="h-5 w-5" aria-hidden="true" />
                        Upload PDF or Photo — Max 6MB
                      </>
                    )}
                  </button>
                </div>

                {analyzeError && (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2.5 rounded-[12px] border-2 border-[#09090B] bg-[#DC2626] p-3.5 text-xs font-bold text-white"
                  >
                    <AlertOctagon
                      className="mt-0.5 h-4 w-4 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{analyzeError}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="relative pb-8 lg:col-span-5 lg:pb-10">
              <div
                data-cursor-card="true"
                className="rounded-[32px] border-2 border-[#09090B] bg-white p-6 shadow-brutal-8 sm:p-7"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-ledger inline-flex items-center gap-1.5 rounded-full border-2 border-[#09090B] bg-[#09090B] px-3 py-1 text-[11px] font-bold uppercase text-[#FDF7FA]">
                    <Sparkles
                      className="h-3.5 w-3.5 text-[#EC4899]"
                      aria-hidden="true"
                    />
                    {isAnalyzing
                      ? "RUNNING GEMINI 3.6 FLASH..."
                      : auditData
                        ? `VERIFIED • ${auditData.modelUsed}`
                        : "DOCUMENT PREVIEW MONITOR"}
                  </span>

                  {auditData && (
                    <span className="font-mono-ledger rounded-full border-2 border-[#09090B] bg-[#FCE7F3] px-2.5 py-0.5 text-[10.5px] font-bold uppercase text-[#09090B]">
                      {auditData.cached ? "SHA-256 CACHED" : `${auditData.processingTimeMs}ms LIVE`}
                    </span>
                  )}
                </div>

                {isAnalyzing ? (
                  <div className="mt-5 space-y-3 py-4">
                    <div className="h-5 w-3/4 animate-pulse rounded bg-[#FCE7F3]" />
                    <div className="h-4 w-1/2 animate-pulse rounded bg-[#09090B]/10" />
                    <div className="h-24 w-full animate-pulse rounded-[16px] border-2 border-[#09090B]/20 bg-[#FDF7FA]" />
                    <p className="font-mono-ledger text-xs font-bold text-[#DB2777]">
                      Extracting verbatim line items &rarr; Running integer-paise
                      audit &rarr; Localizing ({targetLanguage.toUpperCase()})...
                    </p>
                  </div>
                ) : auditData ? (
                  <div className="mt-5 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono-ledger text-xs font-bold uppercase text-[#DB2777]">
                          {auditData.extractedDocument.documentCategory.replace(
                            new RegExp("_", "g"),
                            " "
                          )}{" "}
                          • {activeFairPack}
                        </p>
                        <h2 className="mt-1 text-lg font-bold leading-snug text-[#09090B]">
                          {auditData.extractedDocument.documentTitle}
                        </h2>
                        <p className="text-xs font-medium text-[#09090B]/75">
                          {auditData.extractedDocument.issuerName}
                        </p>
                      </div>
                      <FileCheck2
                        className="h-7 w-7 shrink-0 text-[#059669]"
                        aria-hidden="true"
                      />
                    </div>

                    <div
                      lang={auditData.guidance.targetLanguage}
                      className="rounded-[18px] border-2 border-[#09090B] bg-[#FDF7FA] p-4 text-sm leading-relaxed text-[#09090B]"
                    >
                      {auditData.guidance.plainSummary}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 font-mono-ledger text-xs">
                      <span>
                        REF:{" "}
                        <strong>
                          {auditData.extractedDocument.referenceNumber ?? "N/A"}
                        </strong>
                      </span>
                      {activeSamplePdfUrl && (
                        <a
                          href={activeSamplePdfUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold text-[#DB2777] underline"
                        >
                          Inspect Source PDF &rarr;
                        </a>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="mt-5 space-y-3">
                    <p className="font-mono-ledger text-xs font-bold uppercase text-[#DB2777]">
                      HYBRID CIVIC PIPELINE READY
                    </p>
                    <h2 className="text-lg font-bold text-[#09090B]">
                      No Prompt-Wrapper Guesswork
                    </h2>
                    <div className="rounded-[18px] border-2 border-[#09090B] bg-[#FDF7FA] p-4 text-xs leading-relaxed text-[#09090B]/85">
                      1. <strong>Gemini 3.6 Flash</strong> extracts printed rows
                      &amp; clauses verbatim without auto-correcting math.
                      <br />
                      2. <strong>TypeScript Integer-Paise Engine</strong> checks{" "}
                      <code>qty &times; rate</code>, totals, duplicates, and IST
                      cutoff days.
                      <br />
                      3. <strong>Citizen Studio</strong> reads aloud in Marathi /
                      Hindi / Tamil / English and exports an A4 PDF letter.
                    </div>
                  </div>
                )}
              </div>

              <div
                data-cursor-card="true"
                className="verdict-float relative z-10 mx-3 -mt-5 rounded-[22px] border-2 border-[#09090B] bg-[#FCE7F3] p-4 shadow-brutal-8 sm:mx-6"
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono-ledger rounded-full border-2 border-[#09090B] px-2.5 py-0.5 text-[10.5px] font-bold uppercase text-white ${
                      auditData &&
                      auditData.auditResult.overallRiskLevel === "low"
                        ? "bg-[#059669]"
                        : "bg-[#DC2626]"
                    }`}
                  >
                    {auditData
                      ? `${auditData.auditResult.overallRiskLevel.toUpperCase()} RISK`
                      : "LIVE DEMO CATCH"}
                  </span>
                  <span className="font-mono-ledger text-xs font-bold text-[#09090B]">
                    CODE-ENGINE VERDICT
                  </span>
                </div>
                <p className="font-mono-ledger mt-2 text-sm font-bold text-[#09090B]">
                  {verdictHeadline}
                </p>
                <p className="mt-0.5 text-xs font-medium text-[#09090B]/80">
                  {verdictSubtext}
                </p>
              </div>
            </div>
          </div>
        </section>

        <ScenarioCarousel
          samples={samples}
          activeSampleId={activeSampleId}
          activePackCode={selectedPack?.packCode ?? null}
          isAnalyzing={isAnalyzing}
          onRunSample={handleRunLiveSample}
          onSelectRulePack={handleSelectExtensiblePack}
        />

        <section
          ref={bentoSectionRef}
          aria-label="Deterministic Bento Audit Results"
          className="mx-auto max-w-7xl px-4 py-10 sm:px-6"
        >
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="font-mono-ledger inline-block rounded-full border-2 border-[#09090B] bg-white px-3 py-1 text-xs font-bold uppercase text-[#09090B] shadow-brutal-2">
                HYBRID VERIFICATION WORKBENCH
              </span>
              <h2 className="font-display mt-3 text-2xl leading-none text-[#09090B] sm:text-4xl">
                DETERMINISTIC AUDIT BENTO GRID
              </h2>
            </div>

            {auditData && (
              <p className="font-mono-ledger text-xs font-bold text-[#09090B]/75">
                SHA-256: {auditData.fileSha256.slice(0, 14)}... • SCORE:{" "}
                {auditData.auditResult.overallRiskScore}/100
              </p>
            )}
          </div>

          {isAnalyzing ? (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="h-[420px] animate-pulse rounded-[28px] border-2 border-[#09090B] bg-[#09090B]/90 p-8 shadow-brutal-8 lg:col-span-2 lg:row-span-2">
                <div className="h-6 w-64 rounded bg-[#EC4899]/50" />
                <div className="mt-6 h-28 w-full rounded-[18px] bg-white/10" />
                <div className="mt-4 h-44 w-full rounded-[18px] bg-white/10" />
              </div>
              <div className="h-[200px] animate-pulse rounded-[28px] border-2 border-[#09090B] bg-white p-6 shadow-brutal-4" />
              <div className="h-[200px] animate-pulse rounded-[28px] border-2 border-[#09090B] bg-[#FCE7F3] p-6 shadow-brutal-4" />
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div
                data-cursor-card="true"
                className="pattern-dark-grid flex flex-col justify-between rounded-[28px] border-2 border-[#09090B] p-6 text-[#FDF7FA] shadow-brutal-8 sm:p-8 lg:col-span-2 lg:row-span-2"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-ledger inline-flex items-center gap-1.5 rounded-full border-2 border-[#FDF7FA] bg-[#EC4899] px-3 py-1 text-xs font-bold uppercase text-white">
                      VERIFIED BY CODE ENGINE • PAISE LEDGER
                    </span>

                    <div className="flex flex-wrap items-center gap-2">
                      {auditData ? (
                        <span
                          className={`font-mono-ledger inline-flex items-center gap-1 rounded-full border-2 border-[#FDF7FA] px-3 py-1 text-xs font-bold uppercase text-white ${
                            auditData.auditResult.overallRiskLevel === "high"
                              ? "bg-[#DC2626]"
                              : auditData.auditResult.overallRiskLevel ===
                                  "medium"
                                ? "bg-[#DB2777]"
                                : "bg-[#059669]"
                          }`}
                        >
                          {auditData.auditResult.overallRiskLevel === "low" ? (
                            <CheckCircle2
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          ) : (
                            <AlertOctagon
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          )}
                          {auditData.auditResult.overallRiskLevel.toUpperCase()}{" "}
                          SEVERITY
                        </span>
                      ) : (
                        <span className="font-mono-ledger rounded-full border-2 border-[#FDF7FA]/50 px-3 py-1 text-xs font-bold uppercase text-[#FCE7F3]">
                          AWAITING DOCUMENT
                        </span>
                      )}
                    </div>
                  </div>

                  <h3 className="font-display mt-5 text-2xl leading-tight text-[#FDF7FA] sm:text-3xl">
                    DETERMINISTIC PAISE-PRECISION LEDGER
                  </h3>

                  <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="rounded-[18px] border-2 border-[#FDF7FA]/25 bg-[#09090B]/80 p-4">
                      <p className="font-mono-ledger text-[11px] font-bold uppercase text-[#FCE7F3]">
                        COMPUTED VERIFIED TOTAL
                      </p>
                      <p className="font-mono-ledger mt-2 text-2xl font-bold text-[#059669]">
                        {auditData
                          ? formatINRFromPaise(
                              auditData.auditResult.computedGrandTotalPaise
                            )
                          : "—"}
                      </p>
                      <p className="font-mono-ledger mt-1 text-[11px] text-[#FDF7FA]/70">
                        {auditData?.auditResult.computedGrandTotalPaise !==
                          null && auditData
                          ? `${auditData.auditResult.computedGrandTotalPaise.toLocaleString("en-IN")} paise`
                          : "Run a demo or upload"}
                      </p>
                    </div>

                    <div className="rounded-[18px] border-2 border-[#FDF7FA]/25 bg-[#09090B]/80 p-4">
                      <p className="font-mono-ledger text-[11px] font-bold uppercase text-[#FCE7F3]">
                        PRINTED DOCUMENT TOTAL
                      </p>
                      <p className="font-mono-ledger mt-2 text-2xl font-bold text-[#FDF7FA]">
                        {auditData
                          ? formatINRFromPaise(
                              auditData.auditResult.printedGrandTotalPaise
                            )
                          : "—"}
                      </p>
                      <p className="font-mono-ledger mt-1 text-[11px] text-[#FDF7FA]/70">
                        {auditData?.auditResult.printedGrandTotalPaise !==
                          null && auditData
                          ? `${auditData.auditResult.printedGrandTotalPaise.toLocaleString("en-IN")} paise`
                          : "Verbatim printed sum"}
                      </p>
                    </div>

                    <div
                      className={`rounded-[18px] border-2 p-4 ${
                        auditData &&
                        auditData.auditResult.totalDiscrepancyPaise > 0
                          ? "border-[#FDF7FA] bg-[#DC2626]"
                          : "border-[#FDF7FA]/25 bg-[#09090B]/80"
                      }`}
                    >
                      <p className="font-mono-ledger text-[11px] font-bold uppercase text-[#FDF7FA]">
                        EXACT PAISE DELTA
                      </p>
                      <p className="font-mono-ledger mt-2 text-2xl font-bold text-white">
                        {auditData
                          ? `${auditData.auditResult.totalDiscrepancyPaise > 0 ? "+" : ""}${formatINRFromPaise(auditData.auditResult.totalDiscrepancyPaise)}`
                          : "—"}
                      </p>
                      <p className="font-mono-ledger mt-1 text-[11px] text-[#FDF7FA]/90">
                        {auditData
                          ? `Duplicates: ${auditData.auditResult.duplicateCount}`
                          : "0 floating-point drift"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <span
                      className={`font-mono-ledger inline-flex items-center gap-1.5 rounded-full border-2 border-[#FDF7FA] px-3 py-1 text-xs font-bold uppercase ${
                        auditData?.auditResult.deadlineAnalysis.status ===
                          "critical" ||
                        auditData?.auditResult.deadlineAnalysis.status ===
                          "overdue"
                          ? "bg-[#DC2626] text-white"
                          : "bg-[#09090B] text-[#FCE7F3]"
                      }`}
                    >
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {auditData
                        ? auditData.auditResult.deadlineAnalysis.summary
                        : "IST STATUTORY DEADLINE COUNTDOWN READY"}
                    </span>
                  </div>

                  {auditData &&
                  auditData.extractedDocument.lineItems.length > 0 ? (
                    <div className="mt-5 overflow-x-auto rounded-[16px] border-2 border-[#FDF7FA]/25 bg-[#09090B]/90">
                      <table className="w-full text-left font-mono-ledger text-xs">
                        <caption className="visually-hidden">
                          Extracted and verified line items ledger
                        </caption>
                        <thead className="border-b-2 border-[#FDF7FA]/20 bg-[#EC4899]/20 text-[11px] uppercase text-[#FCE7F3]">
                          <tr>
                            <th scope="col" className="px-3 py-2.5">
                              #
                            </th>
                            <th scope="col" className="px-3 py-2.5">
                              Item Description
                            </th>
                            <th scope="col" className="px-3 py-2.5">
                              Qty
                            </th>
                            <th scope="col" className="px-3 py-2.5 text-right">
                              Printed
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#FDF7FA]/10">
                          {auditData.extractedDocument.lineItems.map((item) => (
                            <tr key={item.lineId}>
                              <td className="px-3 py-2 text-[#EC4899]">
                                {item.rowNumber}
                              </td>
                              <td className="px-3 py-2 font-sans text-[#FDF7FA]">
                                {item.rawDescription}
                              </td>
                              <td className="px-3 py-2 text-[#FDF7FA]/80">
                                {item.quantity}
                              </td>
                              <td className="px-3 py-2 text-right font-bold text-[#FDF7FA]">
                                {formatINRFromPaise(item.printedAmountPaise)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="mt-5 rounded-[18px] border-2 border-[#FDF7FA]/20 bg-[#09090B]/75 p-4 text-xs leading-relaxed text-[#FDF7FA]/85">
                      {auditData
                        ? "Non-tabular agreement/notice audited via deterministic clause & statutory notice rules (deposit months, unilateral forfeiture, asymmetric lock-in, and cutoff days)."
                        : "Click 'Audit Live PDF' on Hospital Bill, MSEDCL Notice, or Pune Leave & License above — or upload your own PDF/photo — to populate the live paise ledger."}
                    </div>
                  )}
                </div>

                <p className="mt-5 border-t border-[#FDF7FA]/20 pt-3 font-mono-ledger text-[11px] text-[#FDF7FA]/70">
                  {auditData?.guidance.civicDisclaimer ??
                    "Informational civic & mathematical verification aid only — not formal legal counsel."}
                </p>
              </div>

              <SpeechBriefingCard
                targetLanguage={targetLanguage}
                hasActiveAudit={Boolean(auditData)}
                audioScript={
                  auditData?.guidance.audioScript ??
                  "Select one of the Pune Live Demo cards or upload a document to hear a spoken 30 to 45 second civic summary in English, Marathi, Hindi, or Tamil."
                }
              />

              <div
                data-cursor-card="true"
                className="bento-card-lift pattern-pink-dots flex flex-col justify-between rounded-[28px] bg-[#FCE7F3] p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-ledger inline-flex items-center gap-1.5 rounded-full border-2 border-[#09090B] bg-white px-3 py-1 text-[11px] font-bold uppercase text-[#09090B]">
                      <Quote
                        className="h-3.5 w-3.5 text-[#EC4899]"
                        aria-hidden="true"
                      />
                      VERBATIM QUOTES &amp; FLAGS
                    </span>
                    <span className="font-mono-ledger rounded-full border-2 border-[#09090B] bg-[#EC4899] px-2.5 py-0.5 text-[10.5px] font-bold text-white">
                      {activeFairPack}
                    </span>
                  </div>

                  <div className="mt-4 max-h-64 space-y-3 overflow-y-auto pr-1">
                    {auditData && auditData.auditResult.findings.length > 0 ? (
                      auditData.auditResult.findings.map((finding, idx) => {
                        const localizedFlag =
                          auditData.guidance.translatedFlags.find(
                            (tf) => tf.findingId === finding.findingId
                          ) ?? auditData.guidance.translatedFlags[idx];

                        return (
                          <div
                            key={finding.findingId}
                            className="rounded-[16px] border-2 border-[#09090B] bg-white p-3.5 shadow-brutal-2"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <span
                                className={`font-mono-ledger rounded px-2 py-0.5 text-[10px] font-bold uppercase text-white ${
                                  finding.severity === "CRITICAL" ||
                                  finding.severity === "HIGH"
                                    ? "bg-[#DC2626]"
                                    : "bg-[#09090B]"
                                }`}
                              >
                                {finding.ruleId} • {finding.severity}
                              </span>
                              <span className="font-mono-ledger text-[10px] font-bold text-[#09090B]/70">
                                {finding.sourceAnchors.join(", ")}
                              </span>
                            </div>

                            <p
                              lang={targetLanguage}
                              className="mt-2 text-xs font-bold text-[#09090B]"
                            >
                              {localizedFlag?.title ?? finding.title}
                            </p>
                            <p
                              lang={targetLanguage}
                              className="mt-1 text-xs leading-relaxed text-[#09090B]/80"
                            >
                              {localizedFlag?.plainExplanation ??
                                finding.explanation}
                            </p>
                            <p className="font-mono-ledger mt-2 rounded border border-[#09090B]/20 bg-[#FDF7FA] px-2.5 py-1.5 text-[10.5px] italic text-[#09090B]">
                              &ldquo;{finding.verbatimEvidence}&rdquo;
                            </p>
                          </div>
                        );
                      })
                    ) : auditData ? (
                      <div className="rounded-[16px] border-2 border-[#09090B] bg-white p-4 text-xs font-bold text-[#059669]">
                        Zero arithmetic or civic rule traps triggered on this
                        document.
                      </div>
                    ) : (
                      <div className="rounded-[16px] border-2 border-[#09090B] bg-white p-4 text-xs leading-relaxed text-[#09090B]/80">
                        Every deterministic finding cites the exact printed row
                        or clause quote and maps to{" "}
                        <span className="font-mono-ledger font-bold">
                          FAIR-MED / FAIR-UTIL / FAIR-RENT
                        </span>{" "}
                        rule IDs.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        <ActionStudio
          auditData={auditData}
          targetLanguage={targetLanguage}
          externalPdfTriggerCount={footerPdfTrigger}
          onRequireDocument={scrollToUploadZone}
        />
      </main>

      <footer className="mt-12 border-t-2 border-[#09090B] bg-[#09090B] py-12 text-[#FDF7FA]">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-3">
          <div>
            <p className="font-display text-xl text-[#EC4899]">
              MODULAR RULE PACKS
            </p>
            <p className="mt-3 text-xs leading-relaxed text-[#FDF7FA]/80">
              Deterministic Maharashtra &amp; Indian civic verification packs
              separating LLM perception from hard arithmetic &amp; statutory
              day math:
            </p>
            <div className="mt-4 flex flex-wrap gap-2 font-mono-ledger text-[11px] font-bold">
              {[
                "FAIR-MED",
                "FAIR-UTIL",
                "FAIR-RENT",
                "FAIR-INS",
                "FAIR-TAX",
                "FAIR-BANK",
                "FAIR-RTO",
                "FAIR-EDU",
              ].map((code) => (
                <span
                  key={code}
                  className="rounded-full border border-[#FDF7FA]/40 bg-[#FDF7FA]/10 px-2.5 py-1 text-[#FCE7F3]"
                >
                  {code}
                </span>
              ))}
            </div>
          </div>

          <div>
            <p className="font-display text-xl text-[#EC4899]">ARCHITECTURE</p>
            <ul className="mt-3 space-y-2 font-mono-ledger text-xs text-[#FDF7FA]/85">
              <li>• Gemini 3.6 Flash Vision + 3.5 Flash Lite Fallback</li>
              <li>• Strict Zod Runtime Schemas + Magic-Byte File Gate</li>
              <li>• Pure TypeScript Integer-Paise Math Engine</li>
              <li>• Stateless Google Cloud Run (Zero File Persistence)</li>
            </ul>
            <p className="mt-4 text-[11px] text-[#FDF7FA]/60">
              Built live aboard the Pune Metro Pink Line (Dec 5, 2026) by Yomesh
              Raut &amp; Asisa Singh.
            </p>
          </div>

          <div>
            <p className="font-display text-xl text-[#EC4899]">
              DISPUTE EXPORT
            </p>
            <p className="mt-3 text-xs leading-relaxed text-[#FDF7FA]/80">
              Export your active audit into a clean, printable A4 Formal Dispute
              / Clarification Letter PDF powered by <code>pdf-lib</code>.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!auditData) {
                  scrollToUploadZone();
                  return;
                }
                setFooterPdfTrigger((c) => c + 1);
              }}
              className="mt-4 flex flex-col gap-2 rounded-[14px] border-2 border-[#FDF7FA] bg-[#09090B] p-2 sm:flex-row"
            >
              <label htmlFor="footer-pdf-ref" className="visually-hidden">
                Active Audit Reference ID
              </label>
              <input
                id="footer-pdf-ref"
                type="text"
                readOnly
                value={
                  auditData
                    ? `READY: ${footerRefLabel || auditData.extractedDocument.documentTitle.slice(0, 26)}`
                    : "AUDIT A FILE FIRST TO EXPORT PDF"
                }
                className="font-mono-ledger min-w-0 flex-1 bg-transparent px-3 py-2 text-xs font-bold text-[#FDF7FA] outline-none"
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-[10px] border-2 border-[#09090B] bg-[#EC4899] px-4 py-2.5 text-xs font-bold uppercase text-white transition-colors hover:bg-[#DB2777]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Generate A4 Dispute Letter PDF
              </button>
            </form>
          </div>
        </div>
      </footer>
    </div>
  );
}
