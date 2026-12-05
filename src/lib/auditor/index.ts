import civicPlaybook from "@/data/civic-rules.json";
import {
  AuditFinding,
  DeterministicAuditResult,
  DeterministicAuditResultSchema,
  ExtractedDocument,
  OverallRiskLevel,
  SeverityLevel,
} from "@/lib/schemas";
import { analyzeDeadline } from "./deadline-analyzer";
import {
  formatRupeesFromPaise,
  verifyDocumentMath,
} from "./math-verifier";

type PlaybookRule = (typeof civicPlaybook.rules)[number];

const severityRank: Record<SeverityLevel, number> = {
  CRITICAL: 5,
  HIGH: 4,
  MEDIUM: 3,
  LOW: 2,
  INFO: 1,
};

function findPlaybookRule(ruleId: string): PlaybookRule | undefined {
  return civicPlaybook.rules.find((rule) => rule.ruleId === ruleId);
}

function matchesAnyKeyword(haystack: string, keywords: string[]): boolean {
  const lower = haystack.toLowerCase();
  return keywords.some((kw) => lower.includes(kw.toLowerCase()));
}

export interface RunAuditOptions {
  referenceDate?: Date | string;
}

export function runDeterministicAudit(
  doc: ExtractedDocument,
  options: RunAuditOptions = {}
): DeterministicAuditResult {
  const mathVerification = verifyDocumentMath(doc);
  const deadlineAnalysis = analyzeDeadline(
    doc.dueDateISO,
    options.referenceDate
  );

  const findings: AuditFinding[] = [];

  for (const lineErr of mathVerification.lineItemErrors) {
    findings.push({
      findingId: `FIND-LINE-MATH-${lineErr.lineId}`,
      ruleId: "BILL-MATH-03",
      findingType: "LINE_ITEM_MATH_ERROR",
      severity: "HIGH",
      title: `Line-Item Multiplication Error (Row ${lineErr.rowNumber})`,
      explanation: `Quantity ${lineErr.quantity} x ${formatRupeesFromPaise(lineErr.unitRatePaise)} equals ${formatRupeesFromPaise(lineErr.expectedLineTotalPaise)}, but row prints ${formatRupeesFromPaise(lineErr.printedLineTotalPaise)} (delta ${formatRupeesFromPaise(lineErr.deltaPaise)}).`,
      civicReference: findPlaybookRule("BILL-MATH-03")?.reference,
      expectedPaise: lineErr.expectedLineTotalPaise,
      printedPaise: lineErr.printedLineTotalPaise,
      deltaPaise: lineErr.deltaPaise,
      daysRemaining: null,
      urgencyBand: "NONE",
      relatedIds: [lineErr.lineId],
      sourceAnchors: [lineErr.sourceAnchor],
      verbatimEvidence: lineErr.verbatimQuote,
    });
  }

  if (
    !mathVerification.withinRoundingTolerance &&
    mathVerification.expectedGrandTotalPaise !== null
  ) {
    const rule = findPlaybookRule("BILL-MATH-03");
    const printedTarget =
      mathVerification.printedGrandTotalPaise ??
      mathVerification.printedSubtotalPaise ??
      0;
    const direction =
      mathVerification.discrepancyPaise > 0 ? "Overcharge" : "Discrepancy";
    findings.push({
      findingId: "FIND-TOTAL-MATH-01",
      ruleId: "BILL-MATH-03",
      findingType: "TOTAL_MISMATCH",
      severity:
        Math.abs(mathVerification.discrepancyPaise) >= 10_000
          ? "CRITICAL"
          : "HIGH",
      title: `Grand Total ${direction}: ${mathVerification.discrepancyPaise > 0 ? "+" : ""}${formatRupeesFromPaise(mathVerification.discrepancyPaise)}`,
      explanation: `Itemized sum (${formatRupeesFromPaise(mathVerification.calculatedSubtotalPaise ?? 0)}) + printed tax (${formatRupeesFromPaise(mathVerification.printedTaxPaise ?? 0)}) - discount (${formatRupeesFromPaise(mathVerification.printedDiscountPaise ?? 0)}) = ${formatRupeesFromPaise(mathVerification.expectedGrandTotalPaise)}, whereas document demands ${formatRupeesFromPaise(printedTarget)}.`,
      civicReference: rule?.reference,
      expectedPaise: mathVerification.expectedGrandTotalPaise,
      printedPaise: printedTarget,
      deltaPaise: mathVerification.discrepancyPaise,
      daysRemaining: null,
      urgencyBand: "NONE",
      relatedIds:
        doc.lineItems.length > 0
          ? doc.lineItems.map((i) => i.lineId)
          : ["DOCUMENT-TOTAL"],
      sourceAnchors: ["Document Summary / Grand Total"],
      verbatimEvidence: `Printed Grand Total: ${formatRupeesFromPaise(printedTarget)} vs Verified Calculation: ${formatRupeesFromPaise(mathVerification.expectedGrandTotalPaise)}`,
    });
  }

  mathVerification.duplicateItems.forEach((dup, idx) => {
    const rule = findPlaybookRule("BILL-DUPLICATE-02");
    findings.push({
      findingId: `FIND-DUP-${idx + 1}`,
      ruleId: "BILL-DUPLICATE-02",
      findingType: "DUPLICATE_CHARGE",
      severity: "HIGH",
      title: `Duplicate Charge (${formatRupeesFromPaise(dup.amountPaise)}) Across Rows ${dup.rowNumbers.join(", ")}`,
      explanation: `Identical item "${dup.normalizedDescription}" is billed ${dup.lineIds.length} times at ${formatRupeesFromPaise(dup.amountPaise)} each. ${rule?.guidance ?? ""}`.trim(),
      civicReference: rule?.reference,
      expectedPaise: dup.amountPaise,
      printedPaise: dup.amountPaise * dup.lineIds.length,
      deltaPaise: dup.amountPaise * (dup.lineIds.length - 1),
      daysRemaining: null,
      urgencyBand: "NONE",
      relatedIds: dup.lineIds,
      sourceAnchors: dup.sourceAnchors,
      verbatimEvidence: dup.verbatimQuote,
    });
  });

  if (doc.documentCategory === "HOSPITAL_BILL") {
    const hospRule = findPlaybookRule("HOSP-NONPAYABLE-01");
    const keywords = hospRule?.keywords ?? [];
    const flaggedConsumables = doc.lineItems.filter((item) =>
      matchesAnyKeyword(item.rawDescription, keywords)
    );
    if (flaggedConsumables.length > 0) {
      const totalConsumablePaise = flaggedConsumables.reduce(
        (acc, item) => acc + item.printedAmountPaise,
        0
      );
      findings.push({
        findingId: "FIND-HOSP-CONSUMABLES-01",
        ruleId: "HOSP-NONPAYABLE-01",
        findingType: "NON_PAYABLE_CONSUMABLE",
        severity: "MEDIUM",
        title: `Non-Payable / Bundled Consumables Billed Separately (${formatRupeesFromPaise(totalConsumablePaise)})`,
        explanation: `${hospRule?.guidance ?? "Routine surgical gloves/PPE consumables billed separately."} Flagged on row(s) ${flaggedConsumables.map((c) => c.rowNumber).join(", ")}.`,
        civicReference: hospRule?.reference,
        expectedPaise: 0,
        printedPaise: totalConsumablePaise,
        deltaPaise: totalConsumablePaise,
        daysRemaining: null,
        urgencyBand: "NONE",
        relatedIds: flaggedConsumables.map((c) => c.lineId),
        sourceAnchors: flaggedConsumables.map((c) => c.sourceAnchor),
        verbatimEvidence: flaggedConsumables[0].verbatimQuote,
      });
    }
  }

  let handledDeadlineInNoticeRule = false;
  if (doc.documentCategory === "UTILITY_NOTICE") {
    const noticeRule = findPlaybookRule("MSEDCL-NOTICE-04");
    const disconnectionClause = doc.clauses.find(
      (c) =>
        c.clauseCategory === "DISCONNECTION" ||
        matchesAnyKeyword(
          `${c.heading} ${c.plainExplanation} ${c.verbatimQuote}`,
          noticeRule?.keywords ?? []
        )
    );
    const effectiveNoticeDays =
      disconnectionClause?.noticePeriodDays ?? deadlineAnalysis.daysRemaining;

    if (effectiveNoticeDays !== null && effectiveNoticeDays < 15) {
      handledDeadlineInNoticeRule = true;
      findings.push({
        findingId: "FIND-MSEDCL-NOTICE-01",
        ruleId: "MSEDCL-NOTICE-04",
        findingType: "STATUTORY_DEADLINE",
        severity: "CRITICAL",
        title: `Urgent ${effectiveNoticeDays}-Day Disconnection Window (< 15 Clear Days Benchmark)`,
        explanation: `Notice sets a ${effectiveNoticeDays}-day cutoff (${doc.dueDateISO ?? "imminent"}). ${noticeRule?.guidance ?? ""}`.trim(),
        civicReference: noticeRule?.reference,
        expectedPaise: null,
        printedPaise: null,
        deltaPaise: null,
        daysRemaining: deadlineAnalysis.daysRemaining,
        urgencyBand:
          deadlineAnalysis.urgencyBand === "NONE"
            ? "CRITICAL"
            : deadlineAnalysis.urgencyBand,
        relatedIds: disconnectionClause
          ? [disconnectionClause.clauseId]
          : ["DOCUMENT-DEADLINE"],
        sourceAnchors: disconnectionClause
          ? [disconnectionClause.sourceAnchor]
          : ["Notice Header / Cutoff Date"],
        verbatimEvidence:
          disconnectionClause?.verbatimQuote ?? deadlineAnalysis.summary,
      });
    }

    const surchargeRule = findPlaybookRule("MSEDCL-SURCHARGE-05");
    const surchargeItems = doc.lineItems.filter((item) =>
      matchesAnyKeyword(item.rawDescription, surchargeRule?.keywords ?? [])
    );
    const surchargeClauses = doc.clauses.filter((cl) =>
      matchesAnyKeyword(
        `${cl.heading} ${cl.verbatimQuote}`,
        surchargeRule?.keywords ?? []
      )
    );

    if (surchargeItems.length > 0 || surchargeClauses.length > 0) {
      const disputedSumPaise = surchargeItems.reduce(
        (acc, item) => acc + item.printedAmountPaise,
        0
      );
      findings.push({
        findingId: "FIND-MSEDCL-SURCHARGE-01",
        ruleId: "MSEDCL-SURCHARGE-05",
        findingType: "DISPUTED_SURCHARGE",
        severity: "HIGH",
        title:
          disputedSumPaise > 0
            ? `Unitemized Arrears / Surcharge Demand (${formatRupeesFromPaise(disputedSumPaise)})`
            : "Disputed Arrears Surcharge Without Month-Wise Breakup",
        explanation: surchargeRule?.guidance ?? "",
        civicReference: surchargeRule?.reference,
        expectedPaise: null,
        printedPaise: disputedSumPaise > 0 ? disputedSumPaise : null,
        deltaPaise: disputedSumPaise > 0 ? disputedSumPaise : null,
        daysRemaining: null,
        urgencyBand: "NONE",
        relatedIds:
          surchargeItems.length > 0
            ? surchargeItems.map((i) => i.lineId)
            : surchargeClauses.map((c) => c.clauseId),
        sourceAnchors:
          surchargeItems.length > 0
            ? surchargeItems.map((i) => i.sourceAnchor)
            : surchargeClauses.map((c) => c.sourceAnchor),
        verbatimEvidence:
          surchargeItems[0]?.verbatimQuote ??
          surchargeClauses[0]?.verbatimQuote ??
          "Unitemized arrears surcharge",
      });
    }
  }

  if (
    !handledDeadlineInNoticeRule &&
    (deadlineAnalysis.status === "overdue" ||
      deadlineAnalysis.status === "critical" ||
      deadlineAnalysis.status === "upcoming")
  ) {
    findings.push({
      findingId: "FIND-DEADLINE-01",
      ruleId: "MSEDCL-NOTICE-04",
      findingType: "STATUTORY_DEADLINE",
      severity:
        deadlineAnalysis.status === "upcoming" ? "HIGH" : "CRITICAL",
      title:
        deadlineAnalysis.status === "overdue"
          ? `Overdue Action Deadline (${doc.dueDateISO})`
          : `Urgent Action Window: ${deadlineAnalysis.daysRemaining} Day(s) Left`,
      explanation: deadlineAnalysis.summary,
      civicReference:
        "Timely Citizen Representation & Statutory Response Window",
      expectedPaise: null,
      printedPaise: null,
      deltaPaise: null,
      daysRemaining: deadlineAnalysis.daysRemaining,
      urgencyBand: deadlineAnalysis.urgencyBand,
      relatedIds: ["DOCUMENT-DEADLINE"],
      sourceAnchors: ["Document Header / Due Date"],
      verbatimEvidence: `Printed Due / Cutoff Date: ${doc.dueDateISO}`,
    });
  }

  if (doc.documentCategory === "RENTAL_AGREEMENT") {
    const depRule = findPlaybookRule("RENT-DEPOSIT-06");
    for (const cl of doc.clauses) {
      if (cl.depositMonths !== null && cl.depositMonths > 3) {
        findings.push({
          findingId: `FIND-RENT-DEP-${cl.clauseId}`,
          ruleId: "RENT-DEPOSIT-06",
          findingType: "UNFAIR_CLAUSE",
          severity: "HIGH",
          title: `Excessive ${cl.depositMonths}-Month Security Deposit (> 3-Month Benchmark)`,
          explanation: `Clause demands ${cl.depositMonths} months' license fee upfront. ${depRule?.guidance ?? ""}`.trim(),
          civicReference: depRule?.reference,
          expectedPaise: null,
          printedPaise: null,
          deltaPaise: null,
          daysRemaining: null,
          urgencyBand: "NONE",
          relatedIds: [cl.clauseId],
          sourceAnchors: [cl.sourceAnchor],
          verbatimEvidence: cl.verbatimQuote,
        });
      }
    }

    const forfRule = findPlaybookRule("RENT-FORFEITURE-07");
    for (const cl of doc.clauses) {
      const hasForfeitureSignal =
        (cl.forfeitureMonths !== null && cl.forfeitureMonths > 0) ||
        matchesAnyKeyword(
          `${cl.heading} ${cl.verbatimQuote}`,
          forfRule?.keywords ?? []
        );
      if (hasForfeitureSignal) {
        findings.push({
          findingId: `FIND-RENT-FORF-${cl.clauseId}`,
          ruleId: "RENT-FORFEITURE-07",
          findingType: "UNFAIR_CLAUSE",
          severity: "CRITICAL",
          title:
            cl.forfeitureMonths !== null && cl.forfeitureMonths > 0
              ? `Unilateral ${cl.forfeitureMonths}-Month Security Deposit Forfeiture Trap`
              : "Unilateral Security Deposit Forfeiture Clause",
          explanation: forfRule?.guidance ?? cl.plainExplanation,
          civicReference: forfRule?.reference,
          expectedPaise: null,
          printedPaise: null,
          deltaPaise: null,
          daysRemaining: null,
          urgencyBand: "NONE",
          relatedIds: [cl.clauseId],
          sourceAnchors: [cl.sourceAnchor],
          verbatimEvidence: cl.verbatimQuote,
        });
      }
    }

    const lockRule = findPlaybookRule("RENT-LOCKIN-08");
    for (const cl of doc.clauses) {
      const isAsymmetricLockIn =
        (cl.lockInMonths !== null && cl.lockInMonths > 0 && cl.isUnilateral) ||
        (cl.clauseCategory === "LOCK_IN" &&
          matchesAnyKeyword(
            `${cl.heading} ${cl.plainExplanation} ${cl.verbatimQuote}`,
            lockRule?.keywords ?? []
          ));
      if (isAsymmetricLockIn) {
        findings.push({
          findingId: `FIND-RENT-LOCK-${cl.clauseId}`,
          ruleId: "RENT-LOCKIN-08",
          findingType: "UNFAIR_CLAUSE",
          severity: "HIGH",
          title:
            cl.lockInMonths !== null
              ? `Asymmetric ${cl.lockInMonths}-Month Lock-In Favoring Licensor`
              : "One-Sided Lock-In & Termination Asymmetry",
          explanation: lockRule?.guidance ?? cl.plainExplanation,
          civicReference: lockRule?.reference,
          expectedPaise: null,
          printedPaise: null,
          deltaPaise: null,
          daysRemaining: null,
          urgencyBand: "NONE",
          relatedIds: [cl.clauseId],
          sourceAnchors: [cl.sourceAnchor],
          verbatimEvidence: cl.verbatimQuote,
        });
      }
    }
  }

  const penaltyRule = findPlaybookRule("CIVIC-PENALTY-10");
  for (const cl of doc.clauses) {
    if (
      cl.hasUnclearPenalty ||
      matchesAnyKeyword(
        `${cl.heading} ${cl.verbatimQuote}`,
        penaltyRule?.keywords ?? []
      )
    ) {
      findings.push({
        findingId: `FIND-PENALTY-${cl.clauseId}`,
        ruleId: "CIVIC-PENALTY-10",
        findingType: "UNFAIR_CLAUSE",
        severity: "MEDIUM",
        title: "Excessive or Unclear Compounding Penalty Interest",
        explanation: penaltyRule?.guidance ?? cl.plainExplanation,
        civicReference: penaltyRule?.reference,
        expectedPaise: null,
        printedPaise: null,
        deltaPaise: null,
        daysRemaining: null,
        urgencyBand: "NONE",
        relatedIds: [cl.clauseId],
        sourceAnchors: [cl.sourceAnchor],
        verbatimEvidence: cl.verbatimQuote,
      });
    }
  }

  const hasExplicitGrievanceClause = doc.clauses.some(
    (c) => c.clauseCategory === "GRIEVANCE"
  );
  if (
    !doc.hasGrievanceOfficerInfo &&
    !hasExplicitGrievanceClause &&
    findings.length > 0
  ) {
    const grievRule = findPlaybookRule("CIVIC-GRIEVANCE-09");
    findings.push({
      findingId: "FIND-GRIEVANCE-01",
      ruleId: "CIVIC-GRIEVANCE-09",
      findingType: "MISSING_DISCLOSURE",
      severity: "LOW",
      title: "Missing Grievance Redressal / Nodal Officer Contact Details",
      explanation: grievRule?.guidance ?? "",
      civicReference: grievRule?.reference,
      expectedPaise: null,
      printedPaise: null,
      deltaPaise: null,
      daysRemaining: null,
      urgencyBand: "NONE",
      relatedIds: ["DOCUMENT-METADATA"],
      sourceAnchors: ["Document Footer / Escalation Block"],
      verbatimEvidence:
        "No Grievance Officer, CGRF, or Nodal Escalation contact printed on document.",
    });
  }

  findings.sort(
    (a, b) => severityRank[b.severity] - severityRank[a.severity]
  );

  let rawScore = 0;
  let criticalCount = 0;
  let highCount = 0;
  for (const f of findings) {
    if (f.severity === "CRITICAL") {
      rawScore += 45;
      criticalCount += 1;
    } else if (f.severity === "HIGH") {
      rawScore += 25;
      highCount += 1;
    } else if (f.severity === "MEDIUM") {
      rawScore += 14;
    } else if (f.severity === "LOW") {
      rawScore += 6;
    }
  }
  const overallRiskScore = Math.min(100, rawScore);

  let overallRiskLevel: OverallRiskLevel = "low";
  if (criticalCount >= 1 || highCount >= 2 || overallRiskScore >= 60) {
    overallRiskLevel = "high";
  } else if (highCount >= 1 || overallRiskScore >= 20) {
    overallRiskLevel = "medium";
  }

  const duplicateCount = mathVerification.duplicateItems.reduce(
    (acc, d) => acc + (d.lineIds.length - 1),
    0
  );

  return DeterministicAuditResultSchema.parse({
    overallRiskLevel,
    overallRiskScore,
    mathVerified:
      mathVerification.withinRoundingTolerance &&
      mathVerification.lineItemErrors.length === 0,
    mathVerification,
    deadlineAnalysis,
    computedLineItemsSumPaise: mathVerification.calculatedSubtotalPaise,
    computedGrandTotalPaise: mathVerification.expectedGrandTotalPaise,
    printedGrandTotalPaise: mathVerification.printedGrandTotalPaise,
    totalDiscrepancyPaise: mathVerification.discrepancyPaise,
    duplicateCount,
    nearestDeadlineISO: deadlineAnalysis.dueDateISO,
    daysUntilDeadline: deadlineAnalysis.daysRemaining,
    urgencyBand: deadlineAnalysis.urgencyBand,
    findings,
    playbookDisclaimer: civicPlaybook.disclaimer,
    auditedAtISO: new Date().toISOString(),
  });
}

export * from "./deadline-analyzer";
export * from "./math-verifier";
