import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
// Older suites write to their own screenshot paths. Preserve prior evidence.
const saved = new Map();
for (const file of readdirSync("qa", { recursive: true })) {
  if (
    (!file.endsWith(".png") && !file.endsWith(".pdf")) ||
    file.startsWith("round15")
  )
    continue;
  const path = resolve("qa", file);
  saved.set(path, readFileSync(path));
}
try {
  for (const suite of [
    "fourteenth",
    "thirteenth",
    "twelfth",
    "eleventh",
    "tenth",
    "ninth",
    "eighth",
    "seventh",
    "sixth",
    "fifth",
    "fourth",
    "third",
    "smoke",
  ]) {
    execFileSync(process.execPath, [resolve("qa", suite + ".mjs"), "final"], {
      stdio: "inherit",
    });
  }
} finally {
  for (const [file, bytes] of saved)
    if (!readFileSync(file).equals(bytes)) writeFileSync(file, bytes);
}
