import { describe, expect, it, vi } from "vitest";
import { BniReportIntegrityError, BniSchemaValidationError } from "../../src/core/errors.js";
import { LegacyTransport } from "../../src/core/legacy-transport.js";
import {
  ReportsModule,
  SUMMARY_PALMS_HEADERS,
  parseSummaryPalmsHtml,
  validateSummaryPalms,
} from "../../src/modules/reports.js";

const base = "https://bni.example.test";
const secure = "/web/secure/";
const viewer = secure + "secureWebReport?crypt=example-report";
const wrapper = `<iframe id="reportsIFrame" src="${viewer}"></iframe>`;

function tr(tag: "th" | "td", cells: readonly string[]) {
  return `<tr>${cells.map((cell) => `<${tag}>${cell}</${tag}>`).join("")}</tr>`;
}

function buildPalmsHtml(options: {
  chapterLabel?: string | null;
  dateRangeText?: string | null;
  headers?: readonly string[];
  rows: readonly (readonly string[])[];
  totalsRow?: readonly string[] | null;
  grouped?: boolean;
}): string {
  const headers = options.headers ?? SUMMARY_PALMS_HEADERS;
  const metaRows: string[] = [];
  if (options.chapterLabel) {
    metaRows.push(`<tr><td>Chapter:</td><td>${options.chapterLabel}</td></tr>`);
  }
  if (options.dateRangeText) {
    metaRows.push(`<tr><td>Date Range:</td><td>${options.dateRangeText}</td></tr>`);
  }
  const metaTable = metaRows.length > 0 ? `<table id="report_meta">${metaRows.join("")}</table>` : "";

  if (options.grouped) {
    const metricHeaders = headers.slice(1, -2);
    const bodyRows = options.rows.map(
      (row) => `<tr><td colspan="2">${row[0]}</td>${row.slice(1, -2).map((c) => `<td>${c}</td>`).join("")}</tr>`,
    );
    const totalMarkup = options.totalsRow
      ? `<tfoot><tr><td colspan="2">${options.totalsRow[0]}</td>${options.totalsRow.slice(1, 14).map((c) => `<td>${c}</td>`).join("")}</tr></tfoot>`
      : "";
    return `${metaTable}<table id="report_main1">
      <thead>
        <tr><th colspan="2">${headers[0]}</th>${metricHeaders.map((h) => `<th rowspan="2">${h}</th>`).join("")}</tr>
        ${tr("th", [headers[headers.length - 2]!, headers[headers.length - 1]!])}
      </thead>
      <tbody>${bodyRows.join("")}</tbody>
      ${totalMarkup}
    </table>`;
  }

  const totalMarkup = options.totalsRow ? `<tfoot>${tr("td", options.totalsRow)}</tfoot>` : "";
  return `${metaTable}<table id="report_main1">
    <thead>${tr("th", headers)}</thead>
    <tbody>${options.rows.map((row) => tr("td", row)).join("")}</tbody>
    ${totalMarkup}
  </table>`;
}

describe("Summary PALMS parsing and integrity gates", () => {
  const janeRow = ["Jane Example", "4", "1", "0", "0", "0", "2", "3", "1", "2", "1", "5", "$1,234.50", "2.5", "Jane", "Example"];
  const patRow = ["Pat Sample", "3", "0", "1", "0", "0", "1", "2", "4", "1", "0", "3", "$100.25", "1.5", "Pat", "Sample"];
  const matchingTotals = ["Total", "7", "1", "1", "0", "0", "3", "5", "5", "3", "1", "8", "$1,334.75", "4.0", "", ""];

  it("extracts headers, chapter label, date range, decimal CEUs, and rendered totals from BIRT HTML", () => {
    const html = buildPalmsHtml({
      chapterLabel: "BNI Example Chapter",
      dateRangeText: "From 01/01/2026 to 06/30/2026",
      rows: [janeRow, patRow],
      totalsRow: matchingTotals,
      grouped: true,
    });

    const parsed = parseSummaryPalmsHtml(html);
    expect(parsed.headers).toEqual([...SUMMARY_PALMS_HEADERS]);
    expect(parsed.chapterName).toBe("BNI Example Chapter");
    expect(parsed.dateRange).toEqual({ startDate: "01/01/2026", endDate: "06/30/2026" });
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[0]?.ceu).toBe(2.5);
    expect(parsed.rows[1]?.ceu).toBe(1.5);
    expect(parsed.totals).toEqual({
      p: 7, a: 1, l: 1, m: 0, s: 0,
      rgi: 3, rgo: 5, rri: 5, rro: 3, v: 1, oneToOne: 8, tyfcb: 1334.75, ceu: 4,
    });

    const result = validateSummaryPalms(parsed, {
      expectedChapterName: "Example Chapter",
      expectedMembers: ["Example, Jane", "Pat Sample"],
      expectedRowCount: 2,
    });
    expect(result.valid).toBe(true);
    expect(result.issues).toEqual([]);
    expect(result.computedTotals.ceu).toBe(4);
  });

  it("rejects renamed or reordered columns strictly", () => {
    const renamed = [...SUMMARY_PALMS_HEADERS];
    renamed[13] = "Education Units";
    const parsed = parseSummaryPalmsHtml(
      buildPalmsHtml({ headers: renamed, rows: [janeRow] }),
      { strict: false },
    );
    const validation = validateSummaryPalms(parsed);
    expect(validation.valid).toBe(false);
    expect(validation.issues).toContainEqual(
      expect.objectContaining({ code: "COLUMN_MISMATCH" }),
    );
  });

  it("rejects wrong chapter label and missing chapter label without substring false positives", () => {
    const parsed = parseSummaryPalmsHtml(buildPalmsHtml({
      chapterLabel: "BNI Tampa Bay Pioneers",
      rows: [janeRow],
    }));

    const wrongChapter = validateSummaryPalms(parsed, { expectedChapterName: "BNI Tampa" });
    expect(wrongChapter.valid).toBe(false);
    expect(wrongChapter.issues).toContainEqual(
      expect.objectContaining({ code: "CHAPTER_MISMATCH" }),
    );

    const noChapter = parseSummaryPalmsHtml(buildPalmsHtml({ chapterLabel: null, rows: [janeRow] }));
    const missingLabel = validateSummaryPalms(noChapter, { expectedChapterName: "BNI Example Chapter" });
    expect(missingLabel.valid).toBe(false);
    expect(missingLabel.issues).toContainEqual(
      expect.objectContaining({ code: "MISSING_CHAPTER_LABEL" }),
    );
  });

  it("rejects duplicate normalized member names and duplicate member IDs", () => {
    const parsed = parseSummaryPalmsHtml(buildPalmsHtml({
      chapterLabel: "BNI Example Chapter",
      rows: [
        janeRow,
        ["Example, Jane", "1", "0", "0", "0", "0", "0", "0", "0", "0", "0", "1", "$0.00", "0", "Jane", "Example"],
      ],
    }));
    const dupName = validateSummaryPalms(parsed);
    expect(dupName.valid).toBe(false);
    expect(dupName.issues).toContainEqual(
      expect.objectContaining({ code: "DUPLICATE_MEMBER_NAME" }),
    );

    const dupId = validateSummaryPalms({
      headers: [...SUMMARY_PALMS_HEADERS],
      chapterName: "BNI Example Chapter",
      totals: null,
      rows: [
        { ...parsed.rows[0]!, memberName: "Jane Example", memberId: 1001 },
        { ...parsed.rows[1]!, memberName: "Pat Sample", memberId: 1001 },
      ],
    });
    expect(dupId.valid).toBe(false);
    expect(dupId.issues).toContainEqual(
      expect.objectContaining({ code: "DUPLICATE_MEMBER_ID" }),
    );
  });

  it("rejects totals mismatches, missing roster members, and row count mismatches", () => {
    const badTotals = [...matchingTotals];
    badTotals[13] = "3.0"; // sum is 4.0
    const parsed = parseSummaryPalmsHtml(buildPalmsHtml({
      chapterLabel: "BNI Example Chapter",
      rows: [janeRow, patRow],
      totalsRow: badTotals,
    }));

    const validation = validateSummaryPalms(parsed, {
      expectedChapterName: "BNI Example Chapter",
      expectedMembers: ["Jane Example", "Pat Sample", "Alex Missing"],
      expectedRowCount: 3,
    });
    expect(validation.valid).toBe(false);
    expect(validation.issues.map((i) => i.code)).toEqual(
      expect.arrayContaining(["TOTALS_MISMATCH", "MISSING_ROSTER_MEMBER", "ROW_COUNT_MISMATCH"]),
    );
  });

  it("fails closed in getSummaryPalms with BniReportIntegrityError when integrity checks fail", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    const legacy = new LegacyTransport({ fetch, webBaseUrl: base });
    const reports = new ReportsModule(legacy);
    const html = buildPalmsHtml({
      chapterLabel: "BNI Wrong Chapter",
      rows: [janeRow, patRow],
      totalsRow: matchingTotals,
    });
    fetch
      .mockResolvedValueOnce(new Response(wrapper))
      .mockResolvedValueOnce(new Response(html));

    const promise = reports.getSummaryPalms({
      chapterId: "example-chapter",
      startDate: "01/01/2026",
      endDate: "06/30/2026",
      expectedChapterName: "BNI Example Chapter",
    });

    await expect(promise).rejects.toBeInstanceOf(BniReportIntegrityError);
    await expect(promise).rejects.toBeInstanceOf(BniSchemaValidationError);
  });

  it("returns headers and chapterName from getChapterRoster", async () => {
    const fetch = vi.fn<typeof globalThis.fetch>();
    const legacy = new LegacyTransport({ fetch, webBaseUrl: base });
    const reports = new ReportsModule(legacy);
    const rosterHtml = `<table id="report_meta"><tr><td>Chapter:</td><td>BNI Example Chapter</td></tr></table>
      <table id="__bookmark_1">
        <tr><th rowspan="2">Member Name</th><th rowspan="2">Classification</th><th rowspan="2">Company Name</th><th rowspan="2">Phone</th><th colspan="8">Data shows last 90 days</th></tr>
        ${tr("th", ["Sort First", "Sort Last", "G", "R", "V", "121", "L", "Abs"])}
        ${tr("td", ["Jane Example", "Accounting", "Example Co", "555-0100", "Jane", "Example", "1", "2", "3", "4", "0", "0"])}
      </table>`;
    fetch
      .mockResolvedValueOnce(new Response(wrapper))
      .mockResolvedValueOnce(new Response(rosterHtml));

    const roster = await reports.getChapterRoster({ chapterId: "example-chapter" });
    expect(roster.chapterName).toBe("BNI Example Chapter");
    expect(roster.headers).toHaveLength(13);
  });
});
