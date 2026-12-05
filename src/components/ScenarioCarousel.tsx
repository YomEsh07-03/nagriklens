"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  FileText,
  Sparkles,
  Upload,
} from "lucide-react";

export interface PublicSampleSummary {
  id: string;
  title: string;
  shortTitle: string;
  category: string;
  pdfPath: string;
  badgeText: string;
  trapPreview: string;
}

export interface ExtensibleRulePack {
  packCode: string;
  title: string;
  subtitle: string;
  description: string;
}

interface ScenarioCardEntry {
  kind: "live" | "pack";
  sampleId?: string;
  packCode: string;
  title: string;
  trapTagline: string;
  description: string;
  criticalBadge?: string;
  highlightPinkBorder?: boolean;
  pdfPath?: string;
}

const EXTENSIBLE_PACKS: ExtensibleRulePack[] = [
  {
    packCode: "FAIR-WELF-001",
    title: "Welfare Rejection Slip",
    subtitle: "Appeal Deadline • FAIR-WELF-001",
    description:
      "Decodes rejection reason codes, missing KYC/income certificates, and statutory appeal countdown windows.",
  },
  {
    packCode: "FAIR-INS-001",
    title: "Health Insurance / TPA Claim Deduction",
    subtitle: "Claim Deduction • FAIR-INS-001",
    description:
      "Audits cashless/reimbursement disallowance sheets against IRDAI non-payable norms and proportionate room-rent deductions.",
  },
  {
    packCode: "FAIR-TAX-001",
    title: "PMC / PCMC Property Tax & Water Bill",
    subtitle: "Municipal Arrears • FAIR-TAX-001",
    description:
      "Verifies Pune & Pimpri-Chinchwad municipal tax arrears, rebate cutoff dates, and penalty interest calculations.",
  },
  {
    packCode: "FAIR-BANK-001",
    title: "Bank Loan / Credit Card Penalty Statement",
    subtitle: "Penalty Ledger • FAIR-BANK-001",
    description:
      "Spots compounding penal charges, duplicate late-fee debits, and GST-on-fee discrepancies in monthly statements.",
  },
  {
    packCode: "FAIR-RTO-001",
    title: "Traffic E-Challan Notice",
    subtitle: "Contest Window • FAIR-RTO-001",
    description:
      "Extracts violation section codes, fine amounts, Lok Adalat settlement windows, and online grievance steps.",
  },
  {
    packCode: "FAIR-EDU-001",
    title: "Private School / College Fee Notice",
    subtitle: "Fee Fairness • FAIR-EDU-001",
    description:
      "Flags unbundled mandatory development surcharges, admission refund forfeitures, and abrupt deadline notices.",
  },
];

interface ScenarioCarouselProps {
  samples: PublicSampleSummary[];
  activeSampleId: string | null;
  activePackCode: string | null;
  isAnalyzing: boolean;
  onRunSample: (sampleId: string) => void;
  onSelectRulePack: (pack: ExtensibleRulePack) => void;
}

export function ScenarioCarousel({
  samples,
  activeSampleId,
  activePackCode,
  isAnalyzing,
  onRunSample,
  onSelectRulePack,
}: ScenarioCarouselProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [settledAnnouncement, setSettledAnnouncement] = useState("");
  const lastSettledIndexRef = useRef(0);

  const findPdfPath = (id: string, fallback: string) =>
    samples.find((s) => s.id === id)?.pdfPath ?? fallback;

  const cards: ScenarioCardEntry[] = [
    {
      kind: "live",
      sampleId: "pune-hospital-bill",
      packCode: "FAIR-MED-001",
      title: "Hospital Discharge Bill",
      trapTagline: "₹4,500 Math & Duplicate Trap • FAIR-MED-001",
      description:
        "Itemized rows sum to ₹48,200 (Tax ₹0) while Grand Total demands ₹52,700, plus a duplicate ₹2,400 PPE Consumables Pack.",
      criticalBadge: "CRITICAL",
      highlightPinkBorder: true,
      pdfPath: findPdfPath(
        "pune-hospital-bill",
        "/samples/sample-pune-hospital-bill.pdf"
      ),
    },
    {
      kind: "live",
      sampleId: "msedcl-disconnection-notice",
      packCode: "FAIR-UTIL-001",
      title: "MSEDCL Disconnection Notice",
      trapTagline: "CRITICAL 5-Day Countdown • FAIR-UTIL-001",
      description:
        "Dec 10, 2026 electricity cutoff (< 15 clear days Sec. 56 benchmark) plus ₹6,500 unitemized past arrears & surcharge.",
      criticalBadge: "CRITICAL",
      pdfPath: findPdfPath(
        "msedcl-disconnection-notice",
        "/samples/sample-msedcl-notice.pdf"
      ),
    },
    {
      kind: "live",
      sampleId: "pune-leave-license",
      packCode: "FAIR-RENT-001",
      title: "Pune Leave & License Agreement",
      trapTagline: "6-Month Deposit Trap • FAIR-RENT-001",
      description:
        "Baner residential lease demanding 6-month deposit (₹1,50,000), unilateral 100% forfeiture, and one-sided 11-month lock-in.",
      criticalBadge: "HIGH RISK",
      pdfPath: findPdfPath(
        "pune-leave-license",
        "/samples/sample-pune-rental.pdf"
      ),
    },
    ...EXTENSIBLE_PACKS.map((p) => ({
      kind: "pack" as const,
      packCode: p.packCode,
      title: p.title,
      trapTagline: p.subtitle,
      description: p.description,
    })),
  ];

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    let debounceTimer: ReturnType<typeof setTimeout> | undefined;

    const handleSettled = () => {
      const children = Array.from(track.children) as HTMLElement[];
      if (children.length === 0) return;
      const scrollLeft = track.scrollLeft;
      let nearestIdx = 0;
      let nearestDist = Number.POSITIVE_INFINITY;
      children.forEach((child, idx) => {
        const dist = Math.abs(child.offsetLeft - scrollLeft);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestIdx = idx;
        }
      });
      if (nearestIdx !== lastSettledIndexRef.current) {
        lastSettledIndexRef.current = nearestIdx;
        setSettledAnnouncement(
          `Showing card ${nearestIdx + 1} of ${children.length}`
        );
      }
    };

    const supportsScrollEnd = "onscrollend" in window;
    const onScrollFallback = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(handleSettled, 150);
    };

    if (supportsScrollEnd) {
      track.addEventListener("scrollend", handleSettled);
    } else {
      track.addEventListener("scroll", onScrollFallback, { passive: true });
    }

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      if (supportsScrollEnd) {
        track.removeEventListener("scrollend", handleSettled);
      } else {
        track.removeEventListener("scroll", onScrollFallback);
      }
    };
  }, []);

  const scrollByCard = (direction: -1 | 1) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({
      left: direction * 344,
    });
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Pune Demo Scenarios and Modular Rule Packs"
      className="mx-auto max-w-7xl px-4 py-10 sm:px-6"
    >
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono-ledger inline-block rounded-full border-2 border-[#09090B] bg-[#FCE7F3] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#09090B] shadow-brutal-2">
            9 CIVIC SCENARIOS • LIVE GEMINI + RULE ENGINE
          </span>
          <h2 className="font-display mt-3 text-2xl leading-none text-[#09090B] sm:text-4xl">
            PUNE DEMO SCENARIOS &amp; RULE PACKS
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => scrollByCard(-1)}
            aria-label="Previous scenario card"
            className="btn-tactile-blush flex h-11 w-11 items-center justify-center rounded-[12px]"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => scrollByCard(1)}
            aria-label="Next scenario card"
            className="btn-tactile-pink flex h-11 w-11 items-center justify-center rounded-[12px]"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={trackRef}
        role="group"
        aria-label="Scenario and rule pack slides"
        className="scenario-scroller pb-4 pt-1"
      >
        {cards.map((card, index) => {
          const isSelectedLive =
            card.kind === "live" && card.sampleId === activeSampleId;
          const isSelectedPack =
            card.kind === "pack" && card.packCode === activePackCode;

          const borderStyle =
            card.highlightPinkBorder || isSelectedLive
              ? "border-2 border-[#EC4899] ring-2 ring-[#09090B]"
              : "border-2 border-[#09090B]";

          return (
            <div
              key={card.packCode}
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${cards.length}: ${card.title}`}
              data-cursor-card="true"
              className={`scenario-slide flex w-[296px] shrink-0 flex-col justify-between rounded-[24px] p-5 shadow-brutal-8 sm:w-[320px] ${borderStyle} ${
                card.kind === "live"
                  ? isSelectedLive
                    ? "bg-[#FCE7F3]"
                    : "bg-white"
                  : isSelectedPack
                    ? "bg-[#FCE7F3]"
                    : "bg-[#FDF7FA]"
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {card.kind === "live" ? (
                    <span className="font-mono-ledger inline-flex items-center gap-1 rounded-full border-2 border-[#09090B] bg-[#EC4899] px-2.5 py-0.5 text-[11px] font-bold uppercase text-white">
                      <Sparkles className="h-3 w-3" aria-hidden="true" />
                      LIVE DEMO
                    </span>
                  ) : (
                    <span className="font-mono-ledger inline-flex items-center gap-1 rounded-full border-2 border-[#09090B] bg-[#FCE7F3] px-2.5 py-0.5 text-[10.5px] font-bold uppercase text-[#09090B]">
                      RULE PACK • UPLOAD TO AUDIT
                    </span>
                  )}

                  {card.criticalBadge && (
                    <span className="font-mono-ledger inline-flex items-center gap-1 rounded-full border-2 border-[#09090B] bg-[#DC2626] px-2.5 py-0.5 text-[10.5px] font-bold uppercase text-white">
                      <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                      {card.criticalBadge}
                    </span>
                  )}
                </div>

                <h3 className="mt-4 text-lg font-bold leading-snug text-[#09090B]">
                  {card.title}
                </h3>

                <p className="font-mono-ledger mt-1.5 text-xs font-bold text-[#DB2777]">
                  {card.trapTagline}
                </p>

                <p className="mt-3 text-xs leading-relaxed text-[#09090B]/80">
                  {card.description}
                </p>
              </div>

              <div className="mt-5 flex items-center gap-2 pt-3 border-t-2 border-[#09090B]/10">
                {card.kind === "live" && card.sampleId ? (
                  <>
                    <button
                      type="button"
                      disabled={isAnalyzing}
                      onClick={() => onRunSample(card.sampleId!)}
                      className="btn-tactile-pink flex-1 rounded-[12px] px-3 py-2.5 text-xs font-bold uppercase tracking-wide disabled:opacity-60"
                    >
                      {isAnalyzing && isSelectedLive
                        ? "Auditing..."
                        : "Audit Live PDF"}
                    </button>
                    {card.pdfPath && (
                      <a
                        href={card.pdfPath}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${card.title} sample PDF`}
                        className="btn-tactile-blush inline-flex h-10 w-10 items-center justify-center rounded-[12px]"
                      >
                        <FileText className="h-4 w-4" aria-hidden="true" />
                      </a>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      const matched = EXTENSIBLE_PACKS.find(
                        (item) => item.packCode === card.packCode
                      );
                      if (matched) onSelectRulePack(matched);
                    }}
                    className="btn-tactile-blush flex w-full items-center justify-center gap-1.5 rounded-[12px] px-3 py-2.5 text-xs font-bold uppercase tracking-wide"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    Select &amp; Upload Your File
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <p className="visually-hidden" role="status" aria-live="polite">
        {settledAnnouncement}
      </p>
    </section>
  );
}
