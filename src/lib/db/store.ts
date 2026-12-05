import { AnalyzeResponse, AnalyzeResponseSchema } from "@/lib/schemas";

export const CLIENT_STORAGE_KEY = "nagriklens.audits.v1";

export interface AuditRepository {
  save(record: AnalyzeResponse): AnalyzeResponse;
  getById(auditId: string): AnalyzeResponse | undefined;
  listRecent(limit?: number): AnalyzeResponse[];
  deleteById(auditId: string): boolean;
  clear(): void;
  toSnapshot(): AnalyzeResponse[];
  hydrateSnapshot(records: unknown[]): AnalyzeResponse[];
}

export class InMemoryAuditRepository implements AuditRepository {
  private readonly records: Map<string, AnalyzeResponse>;
  private readonly maxEntries: number;

  constructor(maxEntries = 100) {
    this.records = new Map<string, AnalyzeResponse>();
    this.maxEntries = maxEntries;
  }

  save(record: AnalyzeResponse): AnalyzeResponse {
    const validated = AnalyzeResponseSchema.parse(record);
    if (this.records.has(validated.auditId)) {
      this.records.delete(validated.auditId);
    } else if (this.records.size >= this.maxEntries) {
      const oldestKey = this.records.keys().next().value;
      if (oldestKey !== undefined) {
        this.records.delete(oldestKey);
      }
    }
    this.records.set(validated.auditId, validated);
    return validated;
  }

  getById(auditId: string): AnalyzeResponse | undefined {
    return this.records.get(auditId);
  }

  listRecent(limit = 20): AnalyzeResponse[] {
    const items = Array.from(this.records.values()).reverse();
    return items.slice(0, Math.max(0, limit));
  }

  deleteById(auditId: string): boolean {
    return this.records.delete(auditId);
  }

  clear(): void {
    this.records.clear();
  }

  toSnapshot(): AnalyzeResponse[] {
    return this.listRecent(this.maxEntries);
  }

  hydrateSnapshot(records: unknown[]): AnalyzeResponse[] {
    const hydrated: AnalyzeResponse[] = [];
    for (const candidate of records) {
      const parsed = AnalyzeResponseSchema.safeParse(candidate);
      if (parsed.success) {
        this.save(parsed.data);
        hydrated.push(parsed.data);
      }
    }
    return hydrated;
  }
}

const globalStoreRef = globalThis as unknown as {
  __nagriklensAuditStore?: InMemoryAuditRepository;
};

export const auditStore: AuditRepository =
  globalStoreRef.__nagriklensAuditStore ??
  (globalStoreRef.__nagriklensAuditStore = new InMemoryAuditRepository());
