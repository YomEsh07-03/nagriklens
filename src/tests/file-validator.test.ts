import { describe, expect, it } from "vitest";
import {
  MAX_UPLOAD_BYTES,
  validateUploadedBytes,
} from "@/lib/security/file-validator";

describe("file-validator magic-byte & size security suite", () => {
  it("accepts valid JPEG, PNG, WebP, and PDF magic-byte signatures", () => {
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    const png = new Uint8Array([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
    ]);
    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);
    const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37]);

    expect(validateUploadedBytes(jpeg)).toMatchObject({
      valid: true,
      detectedMimeType: "image/jpeg",
    });
    expect(validateUploadedBytes(png)).toMatchObject({
      valid: true,
      detectedMimeType: "image/png",
    });
    expect(validateUploadedBytes(webp)).toMatchObject({
      valid: true,
      detectedMimeType: "image/webp",
    });
    expect(validateUploadedBytes(pdf)).toMatchObject({
      valid: true,
      detectedMimeType: "application/pdf",
    });
  });

  it("rejects spoofed extensions carrying executable or HTML/script payloads", () => {
    const spoofedWindowsExeAsPdf = new Uint8Array([
      0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00,
    ]);
    const spoofedHtmlScriptAsJpg = new TextEncoder().encode(
      "<!DOCTYPE html><script>alert(1)</script>"
    );

    expect(validateUploadedBytes(spoofedWindowsExeAsPdf)).toMatchObject({
      valid: false,
      errorCode: "INVALID_MAGIC_BYTES",
    });
    expect(validateUploadedBytes(spoofedHtmlScriptAsJpg)).toMatchObject({
      valid: false,
      errorCode: "INVALID_MAGIC_BYTES",
    });
  });

  it("enforces the 6 MB maximum upload size ceiling", () => {
    expect(MAX_UPLOAD_BYTES).toBe(6 * 1024 * 1024);

    const exactSixMbPdf = new Uint8Array(MAX_UPLOAD_BYTES);
    exactSixMbPdf.set([0x25, 0x50, 0x44, 0x46, 0x2d], 0);
    expect(validateUploadedBytes(exactSixMbPdf).valid).toBe(true);

    const overSixMbPdf = new Uint8Array(MAX_UPLOAD_BYTES + 1);
    overSixMbPdf.set([0x25, 0x50, 0x44, 0x46, 0x2d], 0);
    expect(validateUploadedBytes(overSixMbPdf)).toMatchObject({
      valid: false,
      errorCode: "FILE_TOO_LARGE",
    });
  });
});
