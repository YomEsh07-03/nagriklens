import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();

function collectFiles(dir: string, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, out);
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

const sourceFiles = [
  ...collectFiles(path.join(rootDir, "src")),
  ...collectFiles(path.join(rootDir, "scripts")),
  path.join(rootDir, "next.config.ts"),
  path.join(rootDir, "postcss.config.mjs"),
  path.join(rootDir, "vitest.config.ts"),
].filter((f) => fs.existsSync(f));

const violations: string[] = [];
const doubleSlashToken = "/" + "/";
const localhostHttpToken = "http:" + doubleSlashToken + "localhost";

for (const filePath of sourceFiles) {
  const rel = path.relative(rootDir, filePath).replace(new RegExp("\\\\", "g"), "/");
  const ext = path.extname(filePath);
  if (![".ts", ".tsx", ".js", ".jsx", ".mjs", ".css"].includes(ext)) {
    continue;
  }

  const content = fs.readFileSync(filePath, "utf-8");
  const lines = content.split("\n");

  lines.forEach((line, idx) => {
    if (line.includes(doubleSlashToken) && !line.includes(localhostHttpToken)) {
      violations.push(`${rel}:${idx + 1}: inline double-slash comment forbidden`);
    }
  });

  const isClientFile =
    rel.startsWith("src/components/") ||
    rel === "src/app/page.tsx" ||
    rel === "src/app/layout.tsx";

  if (isClientFile && content.includes("GEMINI_API_KEY")) {
    violations.push(`${rel}: GEMINI_API_KEY referenced in client module`);
  }

const nextPublicSecretPrefix = "NEXT_PUBLIC_" + "GEMINI";

  if (content.includes(nextPublicSecretPrefix)) {
    violations.push(`${rel}: public env secret exposure forbidden`);
  }

  if (
    rel.startsWith("src/app/api/") &&
    (content.includes("writeFile") || content.includes("createWriteStream"))
  ) {
    violations.push(`${rel}: disk write API forbidden inside stateless API routes`);
  }
}

if (violations.length > 0) {
  console.error("Lint & Security Check FAILED:");
  for (const v of violations) {
    console.error(` - ${v}`);
  }
  process.exit(1);
}

console.log(
  `Lint & Security Check PASSED (${sourceFiles.length} source files verified clean).`
);
