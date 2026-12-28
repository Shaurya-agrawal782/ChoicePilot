import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const RAW_DIR = path.resolve(process.cwd(), "data/raw");
const MANIFEST_PATH = path.join(RAW_DIR, "manifest.json");

function inspectPdfTextHeuristic(buffer) {
  const sample = buffer.toString("latin1");
  const hasFontDict = /\/Font\b/.test(sample);
  const hasTextOperators = /\bBT\b[\s\S]{0,400}\b(Tj|TJ)\b/.test(sample);
  const hasImageXObject = /\/Subtype\s*\/Image\b/.test(sample);
  const hasFlateStreams = /\/Filter\s*\/FlateDecode\b/.test(sample);

  if (hasFontDict && hasTextOperators) {
    return "likely_selectable_text";
  }
  if (hasFontDict && hasFlateStreams) {
    return "compressed_streams_check_with_ctrl_f";
  }
  if (hasImageXObject && !hasFontDict) {
    return "likely_scanned_images_no_fonts";
  }
  return "unknown_open_and_test_ctrl_f";
}

function main() {
  if (!fs.existsSync(RAW_DIR)) {
    fs.mkdirSync(RAW_DIR, { recursive: true });
  }

  let existingEntries = {};
  if (fs.existsSync(MANIFEST_PATH)) {
    try {
      const prev = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8"));
      if (Array.isArray(prev.files)) {
        for (const item of prev.files) {
          if (item && typeof item.fileName === "string") {
            existingEntries[item.fileName] = item;
          }
        }
      }
    } catch {
      existingEntries = {};
    }
  }

  const pdfFiles = fs
    .readdirSync(RAW_DIR)
    .filter((name) => name.toLowerCase().endsWith(".pdf"))
    .sort();

  const files = pdfFiles.map((fileName) => {
    const fullPath = path.join(RAW_DIR, fileName);
    const buffer = fs.readFileSync(fullPath);
    const stat = fs.statSync(fullPath);
    const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
    const prev = existingEntries[fileName] || {};

    return {
      fileName,
      bytes: stat.size,
      sha256,
      pdfTextCheck: inspectPdfTextHeuristic(buffer),
      sourceUrl: prev.sourceUrl ?? "",
      downloadedAt: prev.downloadedAt ?? stat.mtime.toISOString(),
      year: prev.year ?? null,
      round: prev.round ?? null,
      notes: prev.notes ?? "",
    };
  });

  const manifest = {
    generatedAt: new Date().toISOString(),
    directory: "data/raw",
    fileCount: files.length,
    files,
  };

  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n", "utf8");

  console.log(`Scanned ${files.length} PDF file(s) in data/raw/ -> data/raw/manifest.json`);
  for (const f of files) {
    console.log(`  - ${f.fileName} (${f.bytes} bytes) sha256=${f.sha256} [${f.pdfTextCheck}]`);
  }
}

main();

