import { describe, expect, it } from "vitest";
import { analyzeDeadline } from "@/lib/auditor/deadline-analyzer";

describe("deadline-analyzer IST calendar countdown suite", () => {
  it("flags overdue dates accurately", () => {
    const res = analyzeDeadline("2026-12-01", "2026-12-05");
    expect(res.status).toBe("overdue");
    expect(res.urgencyBand).toBe("OVERDUE");
    expect(res.daysRemaining).toBe(-4);
  });

  it("flags 5-day deadlines as critical", () => {
    const res = analyzeDeadline("2026-12-10", "2026-12-05");
    expect(res.status).toBe("critical");
    expect(res.urgencyBand).toBe("CRITICAL");
    expect(res.daysRemaining).toBe(5);
  });

  it("classifies >14 day future deadlines as normal", () => {
    const res = analyzeDeadline("2027-01-15", "2026-12-05");
    expect(res.status).toBe("normal");
    expect(res.urgencyBand).toBe("NORMAL");
    expect(res.daysRemaining).toBe(41);
  });

  it("returns none cleanly when dueDateISO is null", () => {
    const res = analyzeDeadline(null, "2026-12-05");
    expect(res.status).toBe("none");
    expect(res.urgencyBand).toBe("NONE");
    expect(res.daysRemaining).toBeNull();
  });
});
