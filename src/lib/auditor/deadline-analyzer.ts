import {
  DeadlineAnalysisResult,
  DeadlineAnalysisResultSchema,
  DeadlineStatus,
  UrgencyBand,
} from "@/lib/schemas";

const MS_PER_DAY = 86_400_000;

export function getISTDateISO(referenceDate: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(referenceDate);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

function parseISODateToUTCMidnight(isoDate: string): number {
  const [yearStr, monthStr, dayStr] = isoDate.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  return Date.UTC(year, month - 1, day);
}

export function analyzeDeadline(
  dueDateISO: string | null,
  referenceDateOrISO: Date | string = new Date()
): DeadlineAnalysisResult {
  const referenceDateISO =
    typeof referenceDateOrISO === "string"
      ? referenceDateOrISO
      : getISTDateISO(referenceDateOrISO);

  if (!dueDateISO) {
    return DeadlineAnalysisResultSchema.parse({
      status: "none",
      urgencyBand: "NONE",
      dueDateISO: null,
      referenceDateISO,
      daysRemaining: null,
      summary: "No explicit statutory or payment deadline printed on document.",
    });
  }

  const dueUTC = parseISODateToUTCMidnight(dueDateISO);
  const refUTC = parseISODateToUTCMidnight(referenceDateISO);
  const daysRemaining = Math.round((dueUTC - refUTC) / MS_PER_DAY);

  let status: DeadlineStatus = "normal";
  let urgencyBand: UrgencyBand = "NORMAL";
  let summary = `${daysRemaining} calendar days remaining until ${dueDateISO}.`;

  if (daysRemaining < 0) {
    status = "overdue";
    urgencyBand = "OVERDUE";
    summary = `Deadline ${dueDateISO} passed ${Math.abs(daysRemaining)} calendar day(s) ago.`;
  } else if (daysRemaining === 0) {
    status = "critical";
    urgencyBand = "CRITICAL";
    summary = `Action deadline is TODAY (${dueDateISO}). Immediate response required.`;
  } else if (daysRemaining <= 5) {
    status = "critical";
    urgencyBand = "CRITICAL";
    summary = `URGENT: Only ${daysRemaining} calendar day(s) remaining until ${dueDateISO}.`;
  } else if (daysRemaining <= 14) {
    status = "upcoming";
    urgencyBand = "HIGH";
    summary = `Upcoming deadline in ${daysRemaining} calendar days (${dueDateISO}).`;
  }

  return DeadlineAnalysisResultSchema.parse({
    status,
    urgencyBand,
    dueDateISO,
    referenceDateISO,
    daysRemaining,
    summary,
  });
}
