export interface ParsedCsv {
  headers: string[];
  rows: Array<{ lineNumber: number; data: Record<string, string> }>;
}

/**
 * Parse RFC-4180 compliant CSV text into trimmed headers and line-numbered row objects.
 * Supports UTF-8 BOM, CRLF/LF line endings, quoted fields, embedded newlines, and escaped quotes ("").
 */
export function parseCsv(input: string): ParsedCsv {
  const text = input.startsWith("\uFEFF") ? input.slice(1) : input;
  const records: Array<{ lineNumber: number; fields: string[] }> = [];

  let fields: string[] = [];
  let field = "";
  let inQuotes = false;
  let recordStartLine = 1;
  let currentLine = 1;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        if (ch === "\n") currentLine += 1;
        field += ch;
      }
      continue;
    }

    if (ch === '"' && field.length === 0) {
      inQuotes = true;
      continue;
    }

    if (ch === ",") {
      fields.push(field);
      field = "";
      continue;
    }

    if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") {
        i += 1;
      }
      fields.push(field);
      const isBlankLine =
        fields.length === 1 && fields[0].trim() === "";
      if (!isBlankLine) {
        records.push({ lineNumber: recordStartLine, fields });
      }
      fields = [];
      field = "";
      currentLine += 1;
      recordStartLine = currentLine;
      continue;
    }

    field += ch;
  }

  if (inQuotes) {
    throw new Error(`CSV parse error: unclosed quote starting on line ${recordStartLine}.`);
  }

  if (field.length > 0 || fields.length > 0) {
    fields.push(field);
    const isBlankLine =
      fields.length === 1 && fields[0].trim() === "";
    if (!isBlankLine) {
      records.push({ lineNumber: recordStartLine, fields });
    }
  }

  if (records.length === 0) {
    throw new Error("CSV file is empty.");
  }

  const headers = records[0].fields.map((h) => h.trim());
  if (headers.some((h) => h.length === 0)) {
    throw new Error("CSV header row contains an empty column name.");
  }

  const uniqueHeaders = new Set(headers);
  if (uniqueHeaders.size !== headers.length) {
    throw new Error("CSV header row contains duplicate column names.");
  }

  const rows: ParsedCsv["rows"] = [];
  for (let idx = 1; idx < records.length; idx++) {
    const rec = records[idx];
    if (rec.fields.length !== headers.length) {
      throw new Error(
        `CSV line ${rec.lineNumber}: expected ${headers.length} columns, found ${rec.fields.length}.`
      );
    }

    const data: Record<string, string> = {};
    for (let col = 0; col < headers.length; col++) {
      data[headers[col]] = rec.fields[col].trim();
    }
    rows.push({ lineNumber: rec.lineNumber, data });
  }

  return { headers, rows };
}

