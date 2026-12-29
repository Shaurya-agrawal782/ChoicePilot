import type {
  BranchCode,
  Category,
  CollegeType,
  DomicileQuota,
  SeatPool,
} from "@prisma/client";

export interface PdfTextItem {
  x: number;
  y: number;
  width: number;
  str: string;
}

export interface TargetCollegeSpec {
  slug: string;
  name: string;
  city: string;
  state: string;
  collegeType: CollegeType;
  matchers: RegExp[];
}

export interface CanonicalBranchSpec {
  code: BranchCode;
  name: string;
}

export interface ParsedDteMpRow {
  sNo: number;
  instituteName: string;
  instituteType: string;
  fwFlag: string;
  branchRaw: string;
  openingRank: number;
  closingRank: number;
  eligibleCategoryRaw?: string;
  allottedCategoryRaw: string;
  domicileRaw: string;
  totalAllotted: number;
}

export interface ExtractPageResult {
  rows: ParsedDteMpRow[];
  skipped: {
    nationalPlayerOrDecimal: number;
    malformedRow: number;
  };
}

export interface NormalizedCutoffCandidate {
  collegeSlug: string;
  collegeName: string;
  city: string;
  state: string;
  collegeType: CollegeType;
  branchCode: BranchCode;
  branchName: string;
  year: number;
  round: number;
  category: Category;
  quota: DomicileQuota;
  seatPool: SeatPool;
  openingRank: number;
  closingRank: number;
  officialInstituteName: string;
  officialBranchRaw: string;
  officialAllottedCategory: string;
  officialDomicile: string;
  totalAllotted: number;
  sourceTitle: string;
  sourceUrl: string;
  sourceSha256: string;
  sourceDownloadedAt: string;
}

export interface AggregatedCsvRecord {
  college_name: string;
  college_slug: string;
  city: string;
  state: string;
  college_type: CollegeType;
  branch_code: BranchCode;
  branch_name: string;
  degree: string;
  duration_years: number;
  exam_accepted: "JEE_MAIN";
  annual_fee: number | "";
  average_package: number | "";
  highest_package: number | "";
  placement_year: string;
  counselling_authority: "DTE MP";
  year: number;
  round: number;
  category: Category;
  quota: DomicileQuota;
  seat_pool: SeatPool;
  rank_type: "CRL";
  opening_rank: number;
  closing_rank: number;
  source_title: string;
  source_url: string;
  source_type: "OFFICIAL_COUNSELLING";
  confidence: "VERIFIED";
  source_sha256: string;
  source_downloaded_at: string;
  source_notes: string;
}

export const CSV_HEADER_COLUMNS = [
  "college_name",
  "college_slug",
  "city",
  "state",
  "college_type",
  "branch_code",
  "branch_name",
  "degree",
  "duration_years",
  "exam_accepted",
  "annual_fee",
  "average_package",
  "highest_package",
  "placement_year",
  "counselling_authority",
  "year",
  "round",
  "category",
  "quota",
  "seat_pool",
  "rank_type",
  "opening_rank",
  "closing_rank",
  "source_title",
  "source_url",
  "source_type",
  "confidence",
  "source_sha256",
  "source_downloaded_at",
  "source_notes",
] as const;

export const DTE_MP_TARGET_COLLEGES: TargetCollegeSpec[] = [
  {
    slug: "sgsits-indore",
    name: "SGSITS Indore",
    city: "Indore",
    state: "Madhya Pradesh",
    collegeType: "AUTONOMOUS",
    matchers: [/^Shri G\.S\. Institute of Technology & Science/i],
  },
  {
    slug: "iet-davv-indore",
    name: "IET DAVV Indore",
    city: "Indore",
    state: "Madhya Pradesh",
    collegeType: "AUTONOMOUS",
    matchers: [/^Institute of Engineering and Technology, DAVV/i],
  },
  {
    slug: "mits-gwalior",
    name: "MITS Gwalior",
    city: "Gwalior",
    state: "Madhya Pradesh",
    collegeType: "AUTONOMOUS",
    matchers: [/^Madhav Institute of Technology and Science/i],
  },
  {
    slug: "jec-jabalpur",
    name: "JEC Jabalpur",
    city: "Jabalpur",
    state: "Madhya Pradesh",
    collegeType: "GOVERNMENT",
    matchers: [/^Jabalpur Engineering College, Jabalpur/i],
  },
  {
    slug: "uit-rgpv-bhopal",
    name: "UIT RGPV Bhopal",
    city: "Bhopal",
    state: "Madhya Pradesh",
    collegeType: "AUTONOMOUS",
    matchers: [/^University Institute of Technology RGPV, Bhopal/i],
  },
  {
    slug: "sati-vidisha",
    name: "SATI Vidisha",
    city: "Vidisha",
    state: "Madhya Pradesh",
    collegeType: "AUTONOMOUS",
    matchers: [/^Samrat Ashok Technological Institute, Vidisha/i],
  },
  {
    slug: "uec-ujjain",
    name: "UEC Ujjain",
    city: "Ujjain",
    state: "Madhya Pradesh",
    collegeType: "GOVERNMENT",
    matchers: [/^UJJAIN ENGINEERING COLLEGE/i],
  },
  {
    slug: "igec-sagar",
    name: "IGEC Sagar",
    city: "Sagar",
    state: "Madhya Pradesh",
    collegeType: "GOVERNMENT",
    matchers: [/^Indira Gandhi Engineering College, Sagar/i],
  },
  {
    slug: "rec-rewa",
    name: "REC Rewa",
    city: "Rewa",
    state: "Madhya Pradesh",
    collegeType: "GOVERNMENT",
    matchers: [/^Rewa Engineering College, Rewa/i],
  },
  {
    slug: "lnct-bhopal",
    name: "LNCT Bhopal",
    city: "Bhopal",
    state: "Madhya Pradesh",
    collegeType: "PRIVATE",
    matchers: [/^Lakshmi Narain College of Technology, Bhopal \(1994\)/i],
  },
  {
    slug: "lncts-bhopal",
    name: "LNCT&S Bhopal",
    city: "Bhopal",
    state: "Madhya Pradesh",
    collegeType: "PRIVATE",
    matchers: [/^Lakshmi Narain College of Technology & Science, Bhopal/i],
  },
  {
    slug: "oist-bhopal",
    name: "OIST Bhopal",
    city: "Bhopal",
    state: "Madhya Pradesh",
    collegeType: "PRIVATE",
    matchers: [/^Oriental Institute of Science & Technology, Bhopal/i],
  },
  {
    slug: "tit-bhopal",
    name: "TIT Bhopal",
    city: "Bhopal",
    state: "Madhya Pradesh",
    collegeType: "PRIVATE",
    matchers: [/^Technocrats Institute of Technology, Bhopal \(2000\)/i],
  },
  {
    slug: "acropolis-indore",
    name: "Acropolis Indore",
    city: "Indore",
    state: "Madhya Pradesh",
    collegeType: "PRIVATE",
    matchers: [/^Acropolis Institute of Technology & Research, Indore/i],
  },
  {
    slug: "ips-academy-indore",
    name: "IPS Academy Indore",
    city: "Indore",
    state: "Madhya Pradesh",
    collegeType: "PRIVATE",
    matchers: [/^IPS Academy, Institute of Engineering and Science, Indore/i],
  },
];

const BRANCH_LOOKUP = new Map<string, CanonicalBranchSpec>([
  ["CSE", { code: "CSE", name: "Computer Science & Engineering" }],
  ["AIML", { code: "AIML", name: "Artificial Intelligence & Machine Learning" }],
  [
    "CSEIML",
    {
      code: "AIML",
      name: "CSE (Artificial Intelligence & Machine Learning)",
    },
  ],
  ["IT", { code: "IT", name: "Information Technology" }],
  ["EC", { code: "EC", name: "Electronics & Communication Engineering" }],
  ["ET", { code: "EC", name: "Electronics & Telecommunication Engineering" }],
  [
    "ELECTRONICS AND TELECOMMUNICATIONS",
    { code: "EC", name: "Electronics & Telecommunication Engineering" },
  ],
  ["MECH", { code: "ME", name: "Mechanical Engineering" }],
  ["CE", { code: "CE", name: "Civil Engineering" }],
]);

const ALLOTTED_CATEGORY_LOOKUP = new Map<
  string,
  { category: Category; seatPool: SeatPool }
>([
  ["UR/X/OP", { category: "GENERAL", seatPool: "OPEN" }],
  ["UR/X/F", { category: "GENERAL", seatPool: "FEMALE" }],
  ["OBC/X/OP", { category: "OBC", seatPool: "OPEN" }],
  ["OBC/X/F", { category: "OBC", seatPool: "FEMALE" }],
  ["SC/X/OP", { category: "SC", seatPool: "OPEN" }],
  ["SC/X/F", { category: "SC", seatPool: "FEMALE" }],
  ["ST/X/OP", { category: "ST", seatPool: "OPEN" }],
  ["ST/X/F", { category: "ST", seatPool: "FEMALE" }],
  ["EWS", { category: "EWS", seatPool: "OPEN" }],
  ["EWS/X/OP", { category: "EWS", seatPool: "OPEN" }],
  ["EWS/X/F", { category: "EWS", seatPool: "FEMALE" }],
  ["FW/OP", { category: "GENERAL", seatPool: "TFW" }],
]);

export function matchTargetCollege(
  officialInstituteName: string
): TargetCollegeSpec | null {
  const normalized = officialInstituteName.replace(/\s+/g, " ").trim();
  for (const spec of DTE_MP_TARGET_COLLEGES) {
    if (spec.matchers.some((re) => re.test(normalized))) {
      return spec;
    }
  }
  return null;
}

export function mapDteMpBranch(rawBranch: string): CanonicalBranchSpec | null {
  const normalized = rawBranch
    .replace(/Telecommunic\s+ations/gi, "Telecommunications")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
  return BRANCH_LOOKUP.get(normalized) ?? null;
}

export function parseAllottedCategory(
  rawCategory: string
): { category: Category; seatPool: SeatPool } | null {
  const normalized = rawCategory.replace(/\s+/g, "").toUpperCase();
  return ALLOTTED_CATEGORY_LOOKUP.get(normalized) ?? null;
}

export function mapDomicileQuota(
  rawDomicile: string,
  rawInstituteType: string
): DomicileQuota | null {
  const dom = rawDomicile.trim().toUpperCase();
  if (dom === "Y") return "MP_DOMICILE";
  if (dom === "AI") return "ALL_INDIA";
  if (dom === "" && /^private$/i.test(rawInstituteType.trim())) {
    return "MP_DOMICILE";
  }
  return null;
}

export function toPdfTextItems(
  rawItems: Array<{ str?: string; transform?: number[]; width?: number }>
): PdfTextItem[] {
  const result: PdfTextItem[] = [];
  for (const item of rawItems) {
    if (!item.str || item.str.trim().length === 0 || !item.transform) continue;
    result.push({
      x: item.transform[4] ?? 0,
      y: item.transform[5] ?? 0,
      width: item.width ?? 0,
      str: item.str.trim(),
    });
  }
  return result;
}

interface TextLine {
  y: number;
  items: PdfTextItem[];
}

function groupItemsIntoLines(items: PdfTextItem[]): TextLine[] {
  const sorted = [...items].sort((a, b) =>
    Math.abs(b.y - a.y) > 2.2 ? b.y - a.y : a.x - b.x
  );
  const lines: TextLine[] = [];
  for (const item of sorted) {
    const last = lines[lines.length - 1];
    if (last && Math.abs(last.y - item.y) <= 2.2) {
      last.items.push(item);
    } else {
      lines.push({ y: item.y, items: [item] });
    }
  }
  for (const line of lines) {
    line.items.sort((a, b) => a.x - b.x);
  }
  return lines;
}

const INST_TYPE_RE = /^(private|govt|aided|s\.f\.i\.)$/i;
const HEADER_LINE_RE =
  /DIRECTORATE|BACHELOR|OPENING|BASED ON|INSTITUTE NAME|INSTITUTE TYPE|TOTAL ALLOTTED|ELIGIBLE CATEGORY|ALLOTTED CATEGORY/i;

export function extractDteMpPageRows(
  items: PdfTextItem[],
  options?: { hasEligibleCategoryColumn?: boolean }
): ExtractPageResult {
  const lines = groupItemsIntoLines(items);
  let minHeaderY = Infinity;
  let detectedEligibleColumn = options?.hasEligibleCategoryColumn ?? false;

  interface AnchorRow {
    y: number;
    sNo: number;
    items: PdfTextItem[];
    nameFragments: PdfTextItem[];
    branchFragments: PdfTextItem[];
    hasInlineBranch: boolean;
  }

  const anchors: AnchorRow[] = [];

  for (const line of lines) {
    const joined = line.items.map((i) => i.str).join(" ");
    if (/ELIGIBLE\s+CATEGORY/i.test(joined)) {
      detectedEligibleColumn = true;
    }
    if (HEADER_LINE_RE.test(joined)) {
      minHeaderY = Math.min(minHeaderY, line.y);
      continue;
    }
    if (/^Page\s+\d+/i.test(joined)) continue;

    const first = line.items[0];
    if (
      first &&
      first.x < 75 &&
      /^\d+$/.test(first.str) &&
      line.items.some((i) => i.x > 350 && /\d/.test(i.str))
    ) {
      anchors.push({
        y: line.y,
        sNo: Number(first.str),
        items: line.items,
        nameFragments: [],
        branchFragments: [],
        hasInlineBranch: false,
      });
    }
  }

  const skipped = {
    nationalPlayerOrDecimal: 0,
    malformedRow: 0,
  };

  if (anchors.length === 0) {
    return { rows: [], skipped };
  }

  const typeXs: number[] = [];
  const fwEnds: number[] = [];
  const openRankXs: number[] = [];

  for (const anchor of anchors) {
    const typeItem = anchor.items.find(
      (i) => i.x >= 230 && INST_TYPE_RE.test(i.str)
    );
    if (typeItem) {
      typeXs.push(typeItem.x);
      const fwItem = anchor.items.find(
        (i) => i.x > typeItem.x + 15 && /^[YN]$/i.test(i.str)
      );
      if (fwItem) {
        fwEnds.push(fwItem.x + fwItem.width);
      }
    }
    const rankItem = anchor.items.find(
      (i) => i.x > 370 && /^\d+(?:\.\d+)?(?:\s|$)/.test(i.str)
    );
    if (rankItem) {
      openRankXs.push(rankItem.x);
    }
  }

  const sNoMaxX = Math.max(...anchors.map((a) => a.items[0].x + a.items[0].width)) + 2;
  const instTypeMinX = (typeXs.length > 0 ? Math.min(...typeXs) : 265) - 3;
  const branchMinX = (fwEnds.length > 0 ? Math.max(...fwEnds) : instTypeMinX + 42) + 2;
  const openMinX = (openRankXs.length > 0 ? Math.min(...openRankXs) : 395) - 6;

  // Estimate baseline start X for normal branches to separate NATIONALPLAYER (~+60pt to the right)
  const inlineBranchStarts: number[] = [];
  for (const anchor of anchors) {
    const inlineBranch = anchor.items.find(
      (i) => i.x >= branchMinX && i.x < openMinX && !/\d{4,}|%/.test(i.str)
    );
    if (inlineBranch) {
      inlineBranchStarts.push(inlineBranch.x);
    }
  }
  const branchBaseX =
    inlineBranchStarts.length > 0 ? Math.min(...inlineBranchStarts) : branchMinX;
  const npMinX = Math.min(openMinX, branchBaseX + 46);

  // Lock inline branch items strictly to their own anchor so single-line branches cannot absorb wrapped neighbors
  for (const anchor of anchors) {
    const inlineItems = anchor.items.filter(
      (i) => i.x >= branchMinX && i.x < npMinX
    );
    if (inlineItems.length > 0) {
      anchor.branchFragments.push(...inlineItems);
      anchor.hasInlineBranch = true;
    }
  }

  // Assign institute name fragments and multi-line wrapped branch fragments to nearest Y anchor
  for (const item of items) {
    if (item.y >= minHeaderY - 1 || /^Page\s+\d+\s+of\s+\d+$/i.test(item.str)) {
      continue;
    }
    if (item.x >= sNoMaxX && item.x < instTypeMinX) {
      let best: AnchorRow | null = null;
      let bestDist = Infinity;
      for (const anchor of anchors) {
        const dist = Math.abs(item.y - anchor.y);
        if (dist < bestDist) {
          bestDist = dist;
          best = anchor;
        }
      }
      if (best && bestDist <= 22) {
        best.nameFragments.push(item);
      }
    } else if (item.x >= branchMinX && item.x < npMinX) {
      const onAnchorLine = anchors.some((a) => Math.abs(item.y - a.y) <= 2.2);
      if (onAnchorLine) continue;

      let best: AnchorRow | null = null;
      let bestDist = Infinity;
      for (const anchor of anchors) {
        if (anchor.hasInlineBranch) continue;
        const dist = Math.abs(item.y - anchor.y);
        if (dist < bestDist) {
          bestDist = dist;
          best = anchor;
        }
      }
      if (best && bestDist <= 22) {
        best.branchFragments.push(item);
      }
    }
  }

  const sortCellFragments = (a: PdfTextItem, b: PdfTextItem) =>
    Math.abs(b.y - a.y) > 2.2 ? b.y - a.y : a.x - b.x;

  const parsedRows: ParsedDteMpRow[] = [];

  for (const anchor of anchors) {
    // Detect NATIONALPLAYER entries strictly inside [npMinX, openMinX) on or near anchor.y
    const hasNpContent = items.some(
      (it) =>
        it.y < minHeaderY - 1 &&
        it.x >= npMinX &&
        it.x < openMinX &&
        Math.abs(it.y - anchor.y) <= 12 &&
        !/^Page\s+\d+/i.test(it.str)
    );

    anchor.nameFragments.sort(sortCellFragments);
    anchor.branchFragments.sort(sortCellFragments);

    let instituteName = anchor.nameFragments
      .map((f) => f.str)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();

    const branchRaw = anchor.branchFragments
      .map((f) => f.str)
      .join(" ")
      .replace(/Telecommunic\s+ations/gi, "Telecommunications")
      .replace(/\s+/g, " ")
      .trim();

    const typeItem = anchor.items.find(
      (i) => i.x >= instTypeMinX && INST_TYPE_RE.test(i.str)
    );
    let instTypeStr = typeItem?.str ?? "";
    let fwSearchAfterX = typeItem ? typeItem.x + 12 : instTypeMinX + 20;

    // Fallback when PDF merged trailing institute type into INSTITUTE NAME span
    if (!typeItem && instituteName) {
      const fusedMatch = instituteName.match(
        /^(.*\S)\s+(private|govt|aided|s\.f\.i\.)$/i
      );
      if (fusedMatch) {
        instituteName = fusedMatch[1].trim();
        instTypeStr = fusedMatch[2];
        fwSearchAfterX = instTypeMinX;
      }
    }

    const fwItem = instTypeStr
      ? anchor.items.find(
          (i) => i.x >= fwSearchAfterX && /^[YN]$/i.test(i.str)
        )
      : undefined;

    if (!instTypeStr || !fwItem || !instituteName || !branchRaw) {
      skipped.malformedRow += 1;
      continue;
    }

    if (hasNpContent) {
      skipped.nationalPlayerOrDecimal += 1;
      continue;
    }

    // Tokenize everything from openMinX rightward (splitting merged tokens like "1434121 1434121 EWS/X/M")
    const rightTokens: string[] = [];
    for (const item of anchor.items) {
      if (item.x < openMinX) continue;
      for (const piece of item.str.split(/\s+/)) {
        if (piece.length > 0) rightTokens.push(piece);
      }
    }

    if (rightTokens.length < 4) {
      skipped.malformedRow += 1;
      continue;
    }

    const openStr = rightTokens[0];
    const closeStr = rightTokens[1];
    const totalStr = rightTokens[rightTokens.length - 1];

    if (openStr.includes(".") || closeStr.includes(".")) {
      skipped.nationalPlayerOrDecimal += 1;
      continue;
    }

    if (
      !/^\d+$/.test(openStr) ||
      !/^\d+$/.test(closeStr) ||
      !/^\d+$/.test(totalStr)
    ) {
      skipped.malformedRow += 1;
      continue;
    }

    const openingRank = Number(openStr);
    const closingRank = Number(closeStr);
    const totalAllotted = Number(totalStr);

    if (openingRank > closingRank) {
      skipped.malformedRow += 1;
      continue;
    }

    const middleTokens = rightTokens.slice(2, -1);
    let eligibleCategoryRaw: string | undefined;
    let allottedCategoryRaw = "";
    let domicileRaw = "";

    if (detectedEligibleColumn) {
      if (middleTokens.length === 0) {
        skipped.malformedRow += 1;
        continue;
      }
      if (middleTokens.length === 1) {
        // Rare PDF wrapping case where ELIGIBLE wrapped onto neighboring Y line (e.g., UR/NCC/F-JKM)
        allottedCategoryRaw = middleTokens[0];
      } else if (middleTokens.length === 2) {
        eligibleCategoryRaw = middleTokens[0];
        allottedCategoryRaw = middleTokens[1];
      } else {
        eligibleCategoryRaw = middleTokens[0];
        allottedCategoryRaw = middleTokens[1];
        domicileRaw = middleTokens[2];
      }
    } else {
      if (middleTokens.length === 0) {
        skipped.malformedRow += 1;
        continue;
      }
      allottedCategoryRaw = middleTokens[0];
      domicileRaw = middleTokens[1] ?? "";
    }

    parsedRows.push({
      sNo: anchor.sNo,
      instituteName,
      instituteType: instTypeStr,
      fwFlag: fwItem.str,
      branchRaw,
      openingRank,
      closingRank,
      eligibleCategoryRaw,
      allottedCategoryRaw,
      domicileRaw,
      totalAllotted,
    });
  }

  return { rows: parsedRows, skipped };
}

export interface ProgrammeMetaOverride {
  annualFee?: number | null;
  averagePackage?: number | null;
  highestPackage?: number | null;
  placementYear?: string | null;
  feeSourceUrl?: string | null;
  placementSourceUrl?: string | null;
  notes?: string;
}

export interface CollegeMetaSpec {
  default?: ProgrammeMetaOverride;
  branches?: Partial<Record<BranchCode, ProgrammeMetaOverride>>;
}

function resolveProgrammeMeta(
  collegeSlug: string,
  branchCode: BranchCode,
  metadataBySlug?: Record<string, CollegeMetaSpec>
): ProgrammeMetaOverride | null {
  if (!metadataBySlug) return null;
  const spec = metadataBySlug[collegeSlug];
  if (!spec) return null;
  return {
    ...(spec.default ?? {}),
    ...(spec.branches?.[branchCode] ?? {}),
  };
}

export function aggregateAndBuildCsvRecords(
  candidates: NormalizedCutoffCandidate[],
  metadataBySlug?: Record<string, CollegeMetaSpec>
): AggregatedCsvRecord[] {
  const grouped = new Map<
    string,
    {
      sample: NormalizedCutoffCandidate;
      openingRank: number;
      closingRank: number;
      mergedSubRows: number;
      hasPrivateBlankDomicile: boolean;
    }
  >();

  for (const row of candidates) {
    const key = [
      row.collegeSlug,
      row.branchCode,
      "JEE_MAIN",
      row.year,
      row.round,
      row.category,
      row.quota,
      row.seatPool,
    ].join("|");

    const existing = grouped.get(key);
    if (!existing) {
      grouped.set(key, {
        sample: row,
        openingRank: row.openingRank,
        closingRank: row.closingRank,
        mergedSubRows: 1,
        hasPrivateBlankDomicile: row.officialDomicile === "",
      });
    } else {
      existing.openingRank = Math.min(existing.openingRank, row.openingRank);
      existing.closingRank = Math.max(existing.closingRank, row.closingRank);
      existing.mergedSubRows += 1;
      if (row.officialDomicile === "") {
        existing.hasPrivateBlankDomicile = true;
      }
    }
  }

  const records: AggregatedCsvRecord[] = [];
  for (const entry of grouped.values()) {
    const s = entry.sample;
    const notesParts = [
      `Official institute: ${s.officialInstituteName}`,
      `PDF branch: ${s.officialBranchRaw}`,
      `Allotted: ${s.officialAllottedCategory}`,
    ];
    if (entry.hasPrivateBlankDomicile) {
      notesParts.push(
        "Private-college table omits Domicile column; mapped to MP_DOMICILE"
      );
    } else {
      notesParts.push(`Domicile: ${s.officialDomicile}`);
    }
    if (entry.mergedSubRows > 1) {
      notesParts.push(
        `Aggregated across ${entry.mergedSubRows} R2 eligible-category sub-rows (min opening, max closing)`
      );
    }

    const meta = resolveProgrammeMeta(
      s.collegeSlug,
      s.branchCode,
      metadataBySlug
    );
    if (meta?.notes) {
      notesParts.push(meta.notes);
    }

    records.push({
      college_name: s.collegeName,
      college_slug: s.collegeSlug,
      city: s.city,
      state: s.state,
      college_type: s.collegeType,
      branch_code: s.branchCode,
      branch_name: s.branchName,
      degree: "B.Tech",
      duration_years: 4,
      exam_accepted: "JEE_MAIN",
      annual_fee: meta?.annualFee ?? "",
      average_package: meta?.averagePackage ?? "",
      highest_package: meta?.highestPackage ?? "",
      placement_year: meta?.placementYear ?? "",
      counselling_authority: "DTE MP",
      year: s.year,
      round: s.round,
      category: s.category,
      quota: s.quota,
      seat_pool: s.seatPool,
      rank_type: "CRL",
      opening_rank: entry.openingRank,
      closing_rank: entry.closingRank,
      source_title: s.sourceTitle,
      source_url: s.sourceUrl,
      source_type: "OFFICIAL_COUNSELLING",
      confidence: "VERIFIED",
      source_sha256: s.sourceSha256,
      source_downloaded_at: s.sourceDownloadedAt,
      source_notes: notesParts.join(" | "),
    });
  }

  records.sort((a, b) =>
    `${a.college_slug}|${a.branch_code}|${a.year}|${a.round}|${a.quota}|${a.seat_pool}|${a.category}`.localeCompare(
      `${b.college_slug}|${b.branch_code}|${b.year}|${b.round}|${b.quota}|${b.seat_pool}|${b.category}`
    )
  );

  return records;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function serializeCutoffsToCsv(records: AggregatedCsvRecord[]): string {
  const lines = [CSV_HEADER_COLUMNS.join(",")];
  for (const record of records) {
    const row = CSV_HEADER_COLUMNS.map((col) => escapeCsvCell(record[col]));
    lines.push(row.join(","));
  }
  return `${lines.join("\n")}\n`;
}
