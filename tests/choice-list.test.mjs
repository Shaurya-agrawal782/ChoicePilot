import test from "node:test";
import assert from "node:assert/strict";
import {
  buildChoiceListCsv,
  escapeCsvCell,
  moveItemInList,
  validateReorderProgramIds,
} from "../lib/choice-list.ts";

test("moveItemInList reorders items cleanly without mutating the source array", () => {
  const original = ["p1", "p2", "p3", "p4"];
  const movedDown = moveItemInList(original, 0, 2);
  assert.deepEqual(movedDown, ["p2", "p3", "p1", "p4"]);
  assert.deepEqual(original, ["p1", "p2", "p3", "p4"]);

  const movedUp = moveItemInList(movedDown, 3, 1);
  assert.deepEqual(movedUp, ["p2", "p4", "p3", "p1"]);

  // Out-of-bounds or no-op moves return a shallow copy unchanged
  assert.deepEqual(moveItemInList(original, -1, 2), original);
  assert.deepEqual(moveItemInList(original, 0, 9), original);
  assert.deepEqual(moveItemInList(original, 2, 2), original);
});

test("validateReorderProgramIds enforces an exact permutation of saved programIds", () => {
  const existing = ["prog-a", "prog-b", "prog-c"];

  assert.deepEqual(
    validateReorderProgramIds(existing, ["prog-c", "prog-a", "prog-b"]),
    { ok: true }
  );

  const duplicateResult = validateReorderProgramIds(existing, [
    "prog-a",
    "prog-a",
    "prog-b",
  ]);
  assert.equal(duplicateResult.ok, false);

  const missingResult = validateReorderProgramIds(existing, ["prog-a", "prog-b"]);
  assert.equal(missingResult.ok, false);

  const foreignResult = validateReorderProgramIds(existing, [
    "prog-a",
    "prog-b",
    "prog-unknown",
  ]);
  assert.equal(foreignResult.ok, false);
});

test("escapeCsvCell quotes commas/newlines and neutralizes formula injection prefixes", () => {
  assert.equal(escapeCsvCell(null), "");
  assert.equal(escapeCsvCell(undefined), "");
  assert.equal(escapeCsvCell(125000), "125000");
  assert.equal(escapeCsvCell('Indore, "MP"'), '"Indore, ""MP"""');
  assert.equal(escapeCsvCell("line1\nline2"), '"line1\nline2"');

  // Spreadsheet formula-injection prefixes (=, +, -, @, tab, CR)
  assert.equal(escapeCsvCell("=cmd|'/C calc'!A0"), "'=cmd|'/C calc'!A0");
  assert.equal(escapeCsvCell("+SUM(A1:A2)"), "'+SUM(A1:A2)");
  assert.equal(escapeCsvCell("-1+1"), "'-1+1");
  assert.equal(escapeCsvCell("@IMPORTXML"), "'@IMPORTXML");
  assert.equal(escapeCsvCell("\tfoo"), "'\tfoo");
});

test("buildChoiceListCsv outputs UTF-8 BOM, headers, and formatted choice rows", () => {
  const csv = buildChoiceListCsv([
    {
      priority: 1,
      collegeName: "SGSITS, Indore",
      city: "Indore",
      state: "Madhya Pradesh",
      branchName: "Computer Science & Engineering",
      branchCode: "CSE",
      degree: "B.Tech",
      examAccepted: "JEE_MAIN",
      annualFee: 98500,
      averagePackage: 11.4,
      closingRank: 24500,
      note: "=Check hostel fee",
    },
    {
      priority: 2,
      collegeName: "MITS Gwalior",
      city: "Gwalior",
      state: "Madhya Pradesh",
      branchName: "Information Technology",
      branchCode: "IT",
      degree: "B.Tech",
      examAccepted: "JEE_MAIN",
      annualFee: null,
      averagePackage: null,
      closingRank: null,
      note: null,
    },
  ]);

  assert.equal(csv.startsWith("\uFEFFPriority,College,City,State,Branch"), true);
  const lines = csv.slice(1).trimEnd().split("\r\n");
  assert.equal(lines.length, 3);
  assert.match(lines[1], /^1,"SGSITS, Indore",Indore,Madhya Pradesh,/);
  assert.match(lines[1], /,11\.4,24500,'=Check hostel fee$/);
  assert.equal(
    lines[2],
    "2,MITS Gwalior,Gwalior,Madhya Pradesh,Information Technology,IT,B.Tech,JEE_MAIN,,,,"
  );
});
