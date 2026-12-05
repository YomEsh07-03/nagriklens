export const MAX_UPLOAD_BYTES = 6 * 1024 * 1024;

export type AllowedMimeType =
  | "image/jpeg"
  | "image/png"
  | "image/webp"
  | "application/pdf";

export interface FileValidationResult {
  valid: boolean;
  detectedMimeType: AllowedMimeType | null;
  byteLength: number;
  errorCode?:
    | "EMPTY_FILE"
    | "FILE_TOO_LARGE"
    | "INVALID_MAGIC_BYTES";
  errorMessage?: string;
}

export function detectMimeTypeFromMagicBytes(
  bytes: Uint8Array
): AllowedMimeType | null {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "image/jpeg";
  }

  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return "image/webp";
  }

  if (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  ) {
    return "application/pdf";
  }

  return null;
}

export function validateUploadedBytes(
  input: ArrayBuffer | Uint8Array,
  maxBytes: number = MAX_UPLOAD_BYTES
): FileValidationResult {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);

  if (bytes.byteLength === 0) {
    return {
      valid: false,
      detectedMimeType: null,
      byteLength: 0,
      errorCode: "EMPTY_FILE",
      errorMessage: "Uploaded file is empty.",
    };
  }

  if (bytes.byteLength > maxBytes) {
    return {
      valid: false,
      detectedMimeType: null,
      byteLength: bytes.byteLength,
      errorCode: "FILE_TOO_LARGE",
      errorMessage: `Uploaded file exceeds the 6 MB maximum limit (${bytes.byteLength} bytes).`,
    };
  }

  const detectedMimeType = detectMimeTypeFromMagicBytes(bytes);
  if (!detectedMimeType) {
    return {
      valid: false,
      detectedMimeType: null,
      byteLength: bytes.byteLength,
      errorCode: "INVALID_MAGIC_BYTES",
      errorMessage:
        "Unsupported file signature. Only genuine JPEG, PNG, WebP, or PDF files are accepted.",
    };
  }

  return {
    valid: true,
    detectedMimeType,
    byteLength: bytes.byteLength,
  };
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export class SlidingWindowRateLimiter {
  private readonly windows = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly maxTrackedKeys: number;

  constructor(maxRequests = 25, windowMs = 60_000, maxTrackedKeys = 2_000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
    this.maxTrackedKeys = maxTrackedKeys;
  }

  check(ipKey: string, nowMs: number = Date.now()): RateLimitDecision {
    const normalizedKey = ipKey.trim() || "unknown";
    const cutoff = nowMs - this.windowMs;
    const timestamps = (this.windows.get(normalizedKey) ?? []).filter(
      (ts) => ts > cutoff
    );

    if (timestamps.length >= this.maxRequests) {
      this.windows.set(normalizedKey, timestamps);
      const oldestInWindow = timestamps[0] ?? nowMs;
      const retryAfterMs = Math.max(1_000, oldestInWindow + this.windowMs - nowMs);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1_000),
      };
    }

    if (!this.windows.has(normalizedKey) && this.windows.size >= this.maxTrackedKeys) {
      const oldestKey = this.windows.keys().next().value;
      if (oldestKey !== undefined) {
        this.windows.delete(oldestKey);
      }
    }

    timestamps.push(nowMs);
    this.windows.set(normalizedKey, timestamps);

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - timestamps.length),
      retryAfterSeconds: 0,
    };
  }

  reset(): void {
    this.windows.clear();
  }
}

export function extractClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const firstHop = forwarded.split(",")[0]?.trim();
    if (firstHop) {
      return firstHop;
    }
  }
  return headers.get("x-real-ip")?.trim() || "127.0.0.1";
}

const globalLimiterRef = globalThis as unknown as {
  __nagriklensRateLimiter?: SlidingWindowRateLimiter;
};

export const apiRateLimiter =
  globalLimiterRef.__nagriklensRateLimiter ??
  (globalLimiterRef.__nagriklensRateLimiter = new SlidingWindowRateLimiter(
    30,
    60_000
  ));
