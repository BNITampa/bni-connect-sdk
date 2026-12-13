import { load } from 'cheerio/slim';
import type { CheerioAPI } from 'cheerio/slim';
import type { AnyNode } from 'domhandler';
import { z } from 'zod';
import { BniReportIntegrityError, BniSchemaValidationError } from '../core/errors.js';
import type { BniReportIntegrityIssue } from '../core/errors.js';
import type { LegacyTransport } from '../core/legacy-transport.js';
import { endpoint as resolveEndpoint } from '../core/request.js';
import type { RequestParams } from '../core/request.js';
import { nonEmptyString, strictReportCurrency, strictReportInt, validateWithSchema } from '../core/validation.js';

const secure = '/web/secure/';
const viewerPath = secure + 'secureWebReport';
const webReportPath = secure + 'WebReport';
const memberDetailsPath = secure + 'reportsChapterMemberDetailsForm';

export const ActionMenuHelpLinkSchema = z.object({
  origin: z.string(),
  path: z.string(),
  queryKeys: z.array(z.string()),
  hash: z.string(),
});

export const ActionMenuNodeSchema = z.object({
  text: z.string(),
  name: z.string().nullable(),
  link: z.string(),
  altLink: z.string().nullable(),
  // The capture records a URL projection, while the browser receives the URL string.
  helpLink: z.union([z.string(), ActionMenuHelpLinkSchema]).nullable(),
  cssClass: z.string(),
  tab: z.boolean(),
  hide: z.boolean(),
  displayOrder: z.number().nullable(),
  get sub(): z.ZodArray<typeof ActionMenuNodeSchema> {
    return z.array(ActionMenuNodeSchema);
  },
});

export const ActionMenuResponseSchema = z.object({ menuJsonVO: z.array(ActionMenuNodeSchema) });
export type ActionMenuResponse = z.infer<typeof ActionMenuResponseSchema>;
export type ActionMenuNode = z.infer<typeof ActionMenuNodeSchema>;

const reportDecimal = strictReportInt.or(z.string()
  .regex(/^[+-]?(?:\d+|\d{1,3}(?:,\d{3})+)\.\d+$/)
  .transform(value => Number(value.replaceAll(',', '')))
  .pipe(z.number()));
const sortFields = { sortFirst: z.string(), sortLast: z.string() };
const palmsMetrics = {
  rgi: strictReportInt, rgo: strictReportInt, rri: strictReportInt, rro: strictReportInt,
  v: strictReportInt, oneToOne: strictReportInt, tyfcb: strictReportCurrency, ceu: reportDecimal,
};

export const ChapterRosterRowSchema = z.strictObject({
  memberName: nonEmptyString,
  classification: z.string(),
  companyName: z.string(),
  phone: z.string(),
  dataLast90Days: z.string(),
  ...sortFields,
  g: strictReportInt,
  r: strictReportInt,
  v: strictReportInt,
  col121: strictReportInt,
  l: strictReportInt,
  abs: strictReportInt,
});
export const RosterLeadershipRowSchema = z.strictObject({
  officers: z.string(),
  regionalLeadership: z.string(),
});
export const SummaryPalmsRowSchema = z.strictObject({
  memberName: nonEmptyString,
  p: strictReportInt, a: strictReportInt, l: strictReportInt, m: strictReportInt, s: strictReportInt,
  ...palmsMetrics,
  ...sortFields,
});
export const SummaryPalmsTotalsSchema = z.strictObject({
  p: strictReportInt, a: strictReportInt, l: strictReportInt, m: strictReportInt, s: strictReportInt,
  ...palmsMetrics,
});
const attendanceCode = z.enum(['', 'P', 'A', 'L', 'M', 'S']);

export const PersonalPalmsRowSchema = z.strictObject({
  meetingDate: nonEmptyString,
  a: strictReportInt.or(attendanceCode),
  ...palmsMetrics,
});
export const PersonalPalmsSponsoredRowSchema = z.strictObject({
  sponsoredName: nonEmptyString,
  sponsoredRegion: nonEmptyString,
  sponsoredChapter: nonEmptyString,
  sponsoredApplicationDate: nonEmptyString,
});
export const PersonalPalmsTrainingRowSchema = z.strictObject({
  trainingDate: nonEmptyString,
  trainingEventName: nonEmptyString,
  trainingEventType: nonEmptyString,
});
export const AbsenceRowSchema = z.strictObject({
  memberName: nonEmptyString,
  a: strictReportInt, m: strictReportInt, l: strictReportInt, s: strictReportInt,
  ...sortFields,
});
export const ClassificationNotInChapterRowSchema = z.strictObject({
  classification: nonEmptyString,
  chapterCount: strictReportInt,
});

const monthLabel = z.enum(['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']);
const meetingDay = z.string().regex(/^(?:0[1-9]|[12]\d|3[01])$/);

export const PalmsAttendanceMonthSchema = z.strictObject({ month: monthLabel, days: z.array(meetingDay).min(1) });
export const PalmsAttendanceMemberSchema = z.strictObject({
  memberName: nonEmptyString,
  ...sortFields,
  attendance: z.array(z.array(attendanceCode)),
});

export const PersonalReferralGivenRowSchema = z.strictObject({
  date: z.string(),
  to: z.string(),
  referral: z.string(),
  insideOutside: z.string(),
  status: z.string(),
  phoneNumber: z.string(),
  email: z.string(),
  comments: z.string(),
  referralTemp: z.string(),
  trackingSheetStatus: z.string(),
  palmsStatus: z.string(),
});
export const PersonalTyfcbGivenRowSchema = z.strictObject({
  date: z.string(),
  thankYouTo: z.string(),
  amount: z.string(),
  businessType: z.string(),
  referralTier: z.string(),
  comments: z.string(),
  palmsStatus: z.string(),
});
export const PersonalOneToOneRowSchema = z.strictObject({
  date: z.string(),
  metWith: z.string(),
  initiatedBy: z.string(),
  location: z.string(),
  topics: z.string(),
  palmsStatus: z.string(),
});
export const PersonalCeuRowSchema = z.strictObject({
  date: z.string(),
  courseTitle: z.string(),
  creditsPerCourse: z.string(),
  qtyEarned: z.string(),
  totalCreditsEarned: z.string(),
  palmsStatus: z.string(),
});
export const PersonalReferralTrackingSheetRowSchema = z.strictObject({
  date: z.string(),
  referralName: z.string(),
  referralPhone: z.string(),
  referralEmail: z.string(),
  referredBy: z.string(),
  referrerNotes: z.string(),
  lastUpdated: z.string(),
  status: z.string(),
  tyfcb: z.string(),
  comments: z.string(),
});

export type ChapterRosterRow = z.infer<typeof ChapterRosterRowSchema>;
export type RosterLeadershipRow = z.infer<typeof RosterLeadershipRowSchema>;
export type SummaryPalmsRow = z.infer<typeof SummaryPalmsRowSchema>;
export type SummaryPalmsTotals = z.infer<typeof SummaryPalmsTotalsSchema>;
export interface SummaryPalmsDateRange {
  startDate: string;
  endDate: string;
}
export type PersonalPalmsRow = z.infer<typeof PersonalPalmsRowSchema>;
export type PersonalPalmsSponsoredRow = z.infer<typeof PersonalPalmsSponsoredRowSchema>;
export type PersonalPalmsTrainingRow = z.infer<typeof PersonalPalmsTrainingRowSchema>;
export type AbsenceRow = z.infer<typeof AbsenceRowSchema>;
export type ClassificationNotInChapterRow = z.infer<typeof ClassificationNotInChapterRowSchema>;
export type PalmsAttendanceMonth = z.infer<typeof PalmsAttendanceMonthSchema>;
export type PalmsAttendanceMember = z.infer<typeof PalmsAttendanceMemberSchema>;
export type PersonalReferralGivenRow = z.infer<typeof PersonalReferralGivenRowSchema>;
export type PersonalTyfcbGivenRow = z.infer<typeof PersonalTyfcbGivenRowSchema>;
export type PersonalOneToOneRow = z.infer<typeof PersonalOneToOneRowSchema>;
export type PersonalCeuRow = z.infer<typeof PersonalCeuRowSchema>;
export type PersonalReferralTrackingSheetRow = z.infer<typeof PersonalReferralTrackingSheetRowSchema>;

type ReportId = string | number;

export interface ChapterReportParams { chapterId: ReportId }
export interface DatedChapterReportParams extends ChapterReportParams {
  /** Inclusive dates in MM/DD/YYYY format. */
  startDate: string;
  endDate: string;
}
export interface ChapterRegionReportParams extends ChapterReportParams { regionId: ReportId }
export interface ActionMenuParams extends ChapterRegionReportParams { countryId: ReportId }
export interface SummaryPalmsParams extends DatedChapterReportParams {
  showDroppedMembers?: boolean;
  /** When set, fail closed if the rendered report chapter label is missing or does not match. */
  expectedChapterName?: string;
  /** When set, fail closed if any active roster member name is missing from the report. */
  expectedMembers?: readonly string[];
  /** When set, fail closed if row count does not equal expectedRowCount. */
  expectedRowCount?: number;
  /** Verify rendered Totals row sum when present (default: true). */
  validateTotals?: boolean;
  /** Reject duplicate member names or IDs (default: true). */
  rejectDuplicates?: boolean;
}
/**
 * `chapterId` and `membershipId` are the URL-decoded encrypted tokens from
 * `/web/secure/reportsChapterPersonalVPForm` (`#encryptChapterIdParam` and `#membershipIdMemberPersonalVP`).
 */
export interface PersonalPalmsParams extends DatedChapterReportParams {
  /** URL-decoded encrypted chapter token from `#encryptChapterIdParam`. */
  chapterId: string;
  /** URL-decoded encrypted membership token from `#membershipIdMemberPersonalVP`. */
  membershipId: ReportId;
}
export interface ReportMonth { month: string; year: string }
export interface VpReportParams extends ChapterReportParams, ReportMonth {}
export interface ChapterTrafficLightsParams extends ChapterRegionReportParams, ReportMonth {}
export interface CumulativeVpReportParams extends ChapterReportParams {
  fromMonth: string;
  fromYear: string;
  toMonth: string;
  toYear: string;
}
export interface ChapterVisitorReportParams extends DatedChapterReportParams {
  category: ReportId;
  firstName?: string;
  lastName?: string;
}
export interface MemberTrainingReportParams extends DatedChapterReportParams {
  eventTypeIds: readonly ReportId[] | string;
  showNotAttendedOnly?: boolean;
}
export interface MembershipDuesReportParams extends ChapterReportParams { endDate: string }
export interface LengthOfMembershipReportParams extends ChapterReportParams {
  chapterName: string;
  regionName: string;
  countryName: string;
}
export interface SpeakerReportParams extends DatedChapterReportParams, ChapterRegionReportParams {
  /** Supply the selected chapter IDs when chapterId is -1 (All). */
  chapterIds?: readonly ReportId[];
}
export interface MemberSubReportParams {
  membershipId: ReportId;
  /** Member Details appends the region's display name as IdOrg. */
  regionName?: string;
}
export interface PersonalMemberReportParams {
  membershipId: ReportId;
  /** Inclusive dates in MM/DD/YYYY format. */
  startDate: string;
  endDate: string;
  chapterId?: ReportId;
}
export interface PersonalReferralsGivenReportParams extends PersonalMemberReportParams {
  ignoreReportHeadingLocation?: boolean;
}
export interface PersonalReferralTrackingSheetReportParams extends PersonalMemberReportParams {
  countryId?: ReportId;
  regionId?: ReportId;
}
export interface PersonalMeetingActivitySheetReportParams {
  membershipId: ReportId;
  /** Inclusive dates in MM/DD/YYYY format. */
  startDate: string;
  endDate: string;
  layoutType?: 'table' | 'slip';
  showExport?: 'Y' | 'N';
}

export interface ReportXls {
  bytes: Uint8Array;
  contentType: string;
  contentDisposition: string | null;
}

export interface ReportExportLinks {
  export?: string;
  exportWithoutHeaders?: string;
}

export interface ReportSortLink {
  url: string;
  label: string;
  orderby: string | null;
  direction: string | null;
}

export interface ReportTable {
  id: string | null;
  headers: string[];
  rows: string[][];
}

export interface ReportExports {
  exportLinks: ReportExportLinks;
  exportXls(options?: { withoutHeaders?: boolean }): Promise<ReportXls>;
}

export interface ReportSortTarget {
  orderby?: string;
  direction?: string;
  label?: string;
  url?: string;
}

export interface ReportSortControls {
  sortLinks: ReportSortLink[];
  sortBy(target: string | ReportSortTarget): Promise<string>;
}

export interface RawReport extends ReportExports, ReportSortControls {
  html: string;
  tables: ReportTable[];
}

export interface PersonalTypedReport<T> extends ReportExports, ReportSortControls {
  rows: T[];
}
export type PersonalReferralsGivenReport = PersonalTypedReport<PersonalReferralGivenRow>;
export type PersonalTyfcbGivenReport = PersonalTypedReport<PersonalTyfcbGivenRow>;
export type PersonalOneToOneReport = PersonalTypedReport<PersonalOneToOneRow>;
export type PersonalCeuReport = PersonalTypedReport<PersonalCeuRow>;
export type PersonalReferralTrackingSheetReport = PersonalTypedReport<PersonalReferralTrackingSheetRow>;

export interface ChapterRosterReport extends ReportExports {
  headers: string[];
  chapterName: string | null;
  officers: string[];
  regionalLeadership: string[];
  members: ChapterRosterRow[];
}
export interface ParsedSummaryPalmsReport {
  headers: string[];
  chapterName: string | null;
  dateRange: SummaryPalmsDateRange | null;
  rows: SummaryPalmsRow[];
  totals: SummaryPalmsTotals | null;
}
export interface SummaryPalmsReport extends ReportExports, ParsedSummaryPalmsReport {}
export interface PersonalPalmsReport extends ReportExports {
  rows: PersonalPalmsRow[];
  sponsoredMembers: PersonalPalmsSponsoredRow[];
  trainings: PersonalPalmsTrainingRow[];
}
export interface PalmsAttendanceReport extends ReportExports {
  months: PalmsAttendanceMonth[];
  members: PalmsAttendanceMember[];
}
export interface AbsenceReport extends ReportExports { rows: AbsenceRow[] }
export interface ClassificationsNotInChapterReport extends ReportExports { rows: ClassificationNotInChapterRow[] }

const rosterHeaders = {
  memberName: 'Member Name', classification: 'Classification', companyName: 'Company Name', phone: 'Phone',
  dataLast90Days: 'Data shows last 90 days', sortFirst: 'Sort First', sortLast: 'Sort Last',
  g: 'G', r: 'R', v: 'V', col121: '121', l: 'L', abs: 'Abs',
};
const leadershipHeaders = { officers: 'Officers', regionalLeadership: 'Regional Leadership' };
const palmsMetricHeaders = {
  rgi: 'RGI', rgo: 'RGO', rri: 'RRI', rro: 'RRO', v: 'V', oneToOne: '1-2-1', tyfcb: 'TYFCB', ceu: 'CEU',
};
const summaryHeaders = {
  memberName: 'Member Name', p: 'P', a: 'A', l: 'L', m: 'M', s: 'S',
  ...palmsMetricHeaders, sortFirst: 'Sort First', sortLast: 'Sort Last',
};
export const CHAPTER_ROSTER_HEADERS: readonly string[] = Object.values(rosterHeaders);
export const SUMMARY_PALMS_HEADERS: readonly string[] = Object.values(summaryHeaders);
const personalHeaders = { meetingDate: 'Meeting Date', a: 'A', ...palmsMetricHeaders };
const sponsoredHeaders = {
  sponsoredName: 'Name of Sponsored Member', sponsoredRegion: 'Region of Sponsored Member',
  sponsoredChapter: 'Chapter of Sponsored Member', sponsoredApplicationDate: 'Application Date of Sponsored Member',
};
const trainingHeaders = {
  trainingDate: 'Date of Event Attended', trainingEventName: 'Event Name', trainingEventType: 'Event Type',
};
const attendanceHeaders = { memberName: 'Member Name', sortFirst: 'Sort First', sortLast: 'Sort Last' };
const absenceHeaders = {
  memberName: 'Member Name', a: 'A', m: 'M', l: 'L', s: 'S', sortFirst: 'Sort First', sortLast: 'Sort Last',
};
const classificationHeaders = {
  classification: "Classifications your chapter doesn't have",
  chapterCount: 'Number of chapters that have this classification',
};
const personalReferralsGivenHeaders = {
  date: 'Date',
  to: 'To',
  referral: 'Referral',
  insideOutside: 'Inside/Outside',
  status: 'Status',
  phoneNumber: 'Phone Number',
  email: 'Email',
  comments: 'Comments',
  referralTemp: 'Referral Temp',
  trackingSheetStatus: 'Tracking Sheet Status',
  palmsStatus: 'PALMS Status',
};
const personalTyfcbGivenHeaders = {
  date: 'Date',
  thankYouTo: 'Thank you to',
  amount: 'Amount',
  businessType: 'New/Repeat Business',
  referralTier: 'Tier 1 (inside) referral, Tier 2 (outside) referral, Tier 3+ referral',
  comments: 'Comments',
  palmsStatus: 'PALMS Status',
};
const personalOneToOneHeaders = {
  date: 'Date',
  metWith: 'Met with',
  initiatedBy: 'Initiated by',
  location: 'Location',
  topics: 'Topics',
  palmsStatus: 'PALMS Status',
};
const personalCeuHeaders = {
  date: 'Date',
  courseTitle: 'Course Title',
  creditsPerCourse: 'Credits per Course',
  qtyEarned: 'Qty Earned',
  totalCreditsEarned: 'Total Credits Earned',
  palmsStatus: 'PALMS Status',
};
const personalReferralTrackingSheetHeaders = {
  date: 'Date',
  referralName: 'Referral Name',
  referralPhone: 'Referral Phone',
  referralEmail: 'Referral Email',
  referredBy: 'Referred By',
  referrerNotes: 'Referrer Notes',
  lastUpdated: 'Last Updated',
  status: 'Status',
  tyfcb: 'TYFCB',
  comments: 'Comments',
};

const safeHeaders = new Set([
  ...[rosterHeaders, leadershipHeaders, summaryHeaders, personalHeaders, sponsoredHeaders, trainingHeaders,
    attendanceHeaders, absenceHeaders, classificationHeaders, personalReferralsGivenHeaders,
    personalTyfcbGivenHeaders, personalOneToOneHeaders, personalCeuHeaders,
    personalReferralTrackingSheetHeaders].flatMap(headers => Object.values(headers)),
  ...monthLabel.options, 'Training Information',
]);

function normalizeText(value: string): string {
  return value.replace(/\s+/gu, ' ').trim();
}

function tableRows($: CheerioAPI, table: AnyNode): AnyNode[] {
  return $(table).find('tr').filter((_, row) => $(row).closest('table').get(0) === table).toArray();
}

function readHeaders($: CheerioAPI, table: AnyNode): string[] {
  return tableRows($, table).flatMap(row =>
    $(row).children('th').toArray().map(cell => normalizeText($(cell).text())).filter(Boolean));
}

function tableError(endpoint: string, table: string, path: string, message: string): never {
  throw new BniSchemaValidationError(endpoint, [
    { path, message, code: 'custom' },
    { path: 'table', message: table, code: 'custom' },
  ], 'html');
}

function safeHeader(header: string): string {
  if (safeHeaders.has(header) || meetingDay.safeParse(header).success ||
      /^Number of Members Sponsored: \d+$/u.test(header)) return header;
  return '<unrecognized header>';
}

function requireHeaders(
  actual: readonly string[], expected: readonly string[], endpoint: string, table: string, strict: boolean,
): void {
  if (strict && (actual.length !== expected.length || expected.some((header, index) => actual[index] !== header))) {
    tableError(endpoint, table, 'table.headers',
      `Expected headers ${JSON.stringify(expected)} but got ${JSON.stringify(actual.map(safeHeader))}`);
  }
}

/** Check normalized, table-local th labels in wire order, including the sort helpers. */
export function assertTableHeaders(
  $: CheerioAPI, tableSelector: string, expectedHeaders: readonly string[], endpoint: string, strict: boolean,
): string[] {
  const table = $(tableSelector).first().get(0);
  const actual = table ? readHeaders($, table) : [];
  if (!table && strict && !expectedHeaders.length) {
    tableError(endpoint, tableSelector, 'table.headers', 'Expected table with headers [] but got no table');
  }
  requireHeaders(actual, expectedHeaders, endpoint, tableSelector, strict);
  return actual;
}

interface DataRow {
  cells: string[];
  spansColumns: boolean;
}

function dataRows($: CheerioAPI, table: AnyNode, firstColspan = 1): DataRow[] {
  return tableRows($, table).flatMap(row => {
    const rowElement = $(row);
    if (rowElement.children('th').toArray().some(cell => normalizeText($(cell).text()))) return [];
    if (!rowElement.children('td').length) return [];
    const cells = rowElement.children('td, th').toArray();
    const values = cells.map(cell => normalizeText($(cell).text()));
    if (cells.some(cell => $(cell).find('table').length) &&
        cells.every((cell, index) => $(cell).find('table').length || !values[index])) return [];
    const colspans = cells.map(cell => Number($(cell).attr('colspan') ?? 1));
    const hasRowspan = cells.some(cell => Number($(cell).attr('rowspan') ?? 1) !== 1);
    if (values.every(value => value === '') && (hasRowspan || colspans.some(span => span !== 1))) return [];
    return [{
      cells: values,
      spansColumns: hasRowspan || colspans.some((span, index) => span !== (index === 0 ? firstColspan : 1)),
    }];
  });
}

function projectRows<T>(
  data: DataRow[], headers: readonly string[], mapping: Record<string, string>, schema: z.ZodType<T>,
  endpoint: string, table: string, defaults: Record<string, string> = {},
): T[] {
  const columns = Object.entries(mapping).map(([field, label]) => [field, headers.indexOf(label)] as const);
  const rows = data.map(({ cells, spansColumns }, index) => {
    if (cells.length !== headers.length) {
      tableError(endpoint, table, `table.rows.${index}`, `Expected ${headers.length} cells but got ${cells.length}`);
    }
    if (spansColumns) {
      tableError(endpoint, table, `table.rows.${index}`, 'Unexpected row or column span');
    }
    return { ...defaults, ...Object.fromEntries(columns.map(([field, column]) => [field, cells[column]])) };
  });
  return validateRows(schema, rows, endpoint, table);
}

function validateRows<T>(schema: z.ZodType<T>, rows: unknown[], endpoint: string, table: string): T[] {
  try {
    return validateWithSchema(z.array(schema), rows, endpoint);
  } catch (error) {
    if (!(error instanceof BniSchemaValidationError)) throw error;
    throw new BniSchemaValidationError(endpoint, [
      ...error.issues.map(issue => ({ ...issue, path: `table.rows.${issue.path}` })),
      { path: 'table', message: table, code: 'custom' },
    ], error.receivedType);
  }
}

function readRows<T>(
  $: CheerioAPI, selector: string, mapping: Record<string, string>, schema: z.ZodType<T>,
  endpoint: string, strict: boolean,
): T[] {
  const headers = assertTableHeaders($, selector, Object.values(mapping), endpoint, strict);
  const table = $(selector).first().get(0);
  return table ? projectRows(dataRows($, table), headers, mapping, schema, endpoint, selector) : [];
}

function findTableByHeaders($: CheerioAPI, expected: readonly string[]): { table?: AnyNode; label: string } {
  const tables = $('table').toArray();
  const exact = tables.find(table => {
    const headers = readHeaders($, table);
    return headers.length === expected.length && expected.every((header, index) => headers[index] === header);
  });
  if (exact) {
    const id = $(exact).attr('id');
    return { table: exact, label: id ? `#${id}` : 'table' };
  }
  const expectedSet = new Set(expected);
  const partial = tables.find(table => readHeaders($, table).some(header => expectedSet.has(header)));
  const fallback = partial ?? tables.find(table => readHeaders($, table).length > 0);
  const id = fallback ? $(fallback).attr('id') : undefined;
  return { table: fallback, label: id ? `#${id}` : 'table' };
}

function personalDataRows($: CheerioAPI, table: AnyNode, expectedColumns: number): DataRow[] {
  return tableRows($, table).flatMap(row => {
    const rowElement = $(row);
    if (rowElement.closest('tfoot').closest('table').get(0) === table) return [];
    if (rowElement.children('th').toArray().some(cell => normalizeText($(cell).text()))) return [];
    if (!rowElement.children('td').length) return [];
    const cells = rowElement.children('td, th').toArray();
    const values = cells.map(cell => normalizeText($(cell).text()));
    if (cells.some(cell => $(cell).find('table').length) &&
        cells.every((cell, index) => $(cell).find('table').length || !values[index])) return [];
    if (values.every(value => value === '')) return [];
    const colspans = cells.map(cell => Number($(cell).attr('colspan') ?? 1));
    const hasRowspan = cells.some(cell => Number($(cell).attr('rowspan') ?? 1) !== 1);
    const totalColspan = colspans.reduce((sum, span) => sum + span, 0);
    if (cells.length === 1 && totalColspan >= expectedColumns) return [];
    const hasColspan = colspans.some(span => span !== 1);
    if (hasColspan && !hasRowspan && totalColspan === expectedColumns) {
      const firstNonEmpty = values.find(Boolean) ?? '';
      if (/^(?:total|grand\s+total|subtotal)\b/iu.test(firstNonEmpty)) return [];
    }
    return [{ cells: values, spansColumns: hasRowspan || hasColspan }];
  });
}

function readPersonalModuleRows<T>(
  $: CheerioAPI, mapping: Record<string, string>, schema: z.ZodType<T>,
  endpoint: string, strict: boolean,
): T[] {
  const expected = Object.values(mapping);
  const { table, label } = findTableByHeaders($, expected);
  const headers = table ? readHeaders($, table) : [];
  requireHeaders(headers, expected, endpoint, label, strict);
  if (!table) return [];
  return projectRows(personalDataRows($, table, headers.length), headers, mapping, schema, endpoint, label);
}

function readMemberRows<T>(
  $: CheerioAPI, selector: string,
  mapping: Record<string, string> & { memberName: string; sortFirst: string; sortLast: string },
  schema: z.ZodType<T>,
  endpoint: string, strict: boolean,
): T[] {
  const headers = assertTableHeaders($, selector, Object.values(mapping), endpoint, strict);
  const table = $(selector).first().get(0);
  if (!table) return [];

  const rows = tableRows($, table);
  const headerRows = rows.map(row => $(row).children('th')).filter(cells => cells.length);
  const memberHeader = headerRows[0]?.first();
  const sortHeaders = headerRows[1]?.slice(0, 2);
  const groupedName = memberHeader?.attr('colspan') === '2' &&
    normalizeText(memberHeader.text()) === mapping.memberName &&
    normalizeText(sortHeaders?.eq(0).text() ?? '') === mapping.sortFirst &&
    normalizeText(sortHeaders?.eq(1).text() ?? '') === mapping.sortLast;
  const headingOnly = new Set<string>();
  // In the two-row layout the sort controls sit under the member heading.
  // Each body row has a single name cell spanning both sort columns.
  if (groupedName) {
    headingOnly.add(mapping.sortFirst);
    headingOnly.add(mapping.sortLast);
  }
  if (mapping.dataLast90Days && headerRows.some(cells => cells.toArray().some(cell =>
    normalizeText($(cell).text()) === mapping.dataLast90Days && Number($(cell).attr('colspan')) > 1))) {
    headingOnly.add(mapping.dataLast90Days);
  }
  const columns = Object.fromEntries(Object.entries(mapping).filter(([, header]) => !headingOnly.has(header)));
  const defaults = Object.fromEntries(
    Object.entries(mapping).filter(([, header]) => headingOnly.has(header)).map(([field]) => [field, '']),
  );
  return projectRows(dataRows($, table, groupedName ? 2 : 1), headers.filter(header => !headingOnly.has(header)),
    columns, schema, endpoint, selector, defaults);
}

function readPersonalSection<T>(
  $: CheerioAPI, selector: string, title: string | RegExp, mapping: Record<string, string>,
  schema: z.ZodType<T>, endpoint: string, strict: boolean,
): T[] {
  const table = $(selector).first().get(0);
  const [heading, ...headers] = table ? readHeaders($, table) : [];
  const titleMatches = typeof title === 'string' ? heading === title : title.test(heading ?? '');
  const expected = Object.values(mapping);
  if (table && titleMatches) {
    requireHeaders(headers, expected, endpoint, selector, strict);
    return projectRows(dataRows($, table), headers, mapping, schema, endpoint, selector);
  }
  requireHeaders(heading === undefined ? [] : [heading, ...headers],
    [typeof title === 'string' ? title : 'Number of Members Sponsored: <count>', ...expected], endpoint, selector, strict);
  return table ? projectRows(dataRows($, table), headers, mapping, schema, endpoint, selector) : [];
}

function readAttendanceMonth(headers: string[], endpoint: string, table: string): PalmsAttendanceMonth {
  const [month, ...days] = headers;
  if (!PalmsAttendanceMonthSchema.safeParse({ month, days }).success) {
    tableError(endpoint, table, 'table.headers',
      `Expected headers ["Mon","dd",...] but got ${JSON.stringify(headers.map(safeHeader))}`);
  }
  return validateWithSchema(PalmsAttendanceMonthSchema, { month, days }, endpoint);
}

function attendanceCells(data: DataRow, count: number, endpoint: string, table: string, index: number): string[] {
  if (data.spansColumns || data.cells.length !== count) {
    tableError(endpoint, table, `table.rows.${index}`, `Expected ${count} cells but got ${data.cells.length}`);
  }
  return data.cells;
}

function readAttendance($: CheerioAPI, endpoint: string, strict: boolean) {
  const grid = $('#grid_1');
  const selector = '#report_main1';
  if (!grid.length && strict) {
    tableError(endpoint, '#grid_1', 'table.headers', 'Expected attendance grid');
  }
  const table = $(selector).first().get(0);
  const expected = Object.values(attendanceHeaders);
  const headers = table ? readHeaders($, table) : [];
  const memberHeaders = headers.slice(0, expected.length);
  requireHeaders(memberHeaders, expected, endpoint, selector, strict);
  if (!table) return { months: [], members: [] };

  const months: PalmsAttendanceMonth[] = [];
  const columns: string[][][] = [];
  const names = dataRows($, table);
  const daysInline = headers.slice(expected.length);
  let start = 0;
  let offset = expected.length;
  while (start < daysInline.length) {
    let end = start + 1;
    while (end < daysInline.length && !monthLabel.safeParse(daysInline[end]).success) end++;
    const month = readAttendanceMonth(daysInline.slice(start, end), endpoint, selector);
    months.push(month);
    columns.push(names.map(row => row.cells.slice(offset, offset + month.days.length)));
    offset += month.days.length;
    start = end;
  }

  const chunks = $('table[id]').toArray()
    .map(node => ({ node, id: $(node).attr('id') ?? '' }))
    .filter(({ id }) => /^report_main(?:[2-9]|[1-9]\d+)$/u.test(id));
  for (const { node, id } of chunks) {
    const chunkSelector = `#${id}`;
    const month = readAttendanceMonth(readHeaders($, node), endpoint, chunkSelector);
    const rows = dataRows($, node);
    if (rows.length !== names.length) {
      tableError(endpoint, chunkSelector, 'table.rows', `Expected ${names.length} rows but got ${rows.length}`);
    }
    months.push(month);
    columns.push(rows.map((row, index) => attendanceCells(row, month.days.length, endpoint, chunkSelector, index)));
  }

  const memberColumns = Object.entries(attendanceHeaders)
    .map(([field, label]) => [field, memberHeaders.indexOf(label)] as const);
  const rows = names.map((row, index) => {
    const cells = attendanceCells(row, offset, endpoint, selector, index);
    return {
      ...Object.fromEntries(memberColumns.map(([field, column]) => [field, cells[column]])),
      attendance: columns.map(chunk => chunk[index]),
    };
  });
  const members = validateRows(PalmsAttendanceMemberSchema, rows, endpoint, selector);
  return { months, members };
}

function rawTables($: CheerioAPI): ReportTable[] {
  return $('table').toArray().flatMap(table => {
    const id = $(table).attr('id') ?? null;
    const headers = readHeaders($, table);
    const rows = dataRows($, table).map(row => row.cells);
    return id || headers.length || rows.length ? [{ id, headers, rows }] : [];
  });
}

function parseLink(href: string | undefined, base: string): URL | undefined {
  if (!href || !URL.canParse(href, base)) return undefined;
  const url = new URL(href, base);
  return url.username || url.password ? undefined : url;
}

function menuForm({ countryId, regionId, chapterId }: ActionMenuParams) {
  if (String(countryId) === '0') return { countryId: '', regionId: '', chapterId: '' };
  if (String(regionId) === '0') return { countryId, regionId: '', chapterId: '' };
  return { countryId, regionId, chapterId: String(chapterId) === '0' ? '' : chapterId };
}


const TOTAL_ROW_LABEL = /^(?:total|totals|grand\s+total|chapter\s+total)s?:?$/iu;
const DATE_PATTERN = /(?:\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{2}-\d{2})/u;
const DATE_RANGE_INLINE = new RegExp(
  `(?:from\\s+)?(${DATE_PATTERN.source})\\s*(?:to|-|–|—|through)\\s*(${DATE_PATTERN.source})`,
  'iu',
);

function formatCanonicalMemberName(raw: string): string {
  const trimmed = normalizeText(raw);
  const comma = /^([^,]+),\s*(.+)$/u.exec(trimmed);
  if (!comma) return trimmed;
  return `${comma[2]!.trim()} ${comma[1]!.trim()}`.trim();
}

function normalizeMemberNameKey(raw: string): string {
  return formatCanonicalMemberName(raw).normalize('NFKC').replace(/\s+/gu, ' ').trim().toLowerCase();
}

function normalizeChapterLabel(raw: string): string {
  return normalizeText(raw).normalize('NFKC').toLowerCase().replace(/^bni[\s-]+/iu, '').trim();
}

function extractReportMetadata($: CheerioAPI, excludeSelectors: readonly string[]): {
  chapterName: string | null;
  dateRange: SummaryPalmsDateRange | null;
} {
  let chapterName: string | null = null;
  let startDate: string | null = null;
  let endDate: string | null = null;
  const excluded = new Set(excludeSelectors.flatMap((sel) => $(sel).toArray()));

  const isExcluded = (node: AnyNode): boolean => {
    const ancestorTable = $(node).closest('table').get(0);
    return ancestorTable !== undefined && excluded.has(ancestorTable);
  };

  const inspectText = (text: string) => {
    if (!chapterName) {
      const m = /^chapter(?:\s+name)?\s*:\s*(.+)$/iu.exec(text);
      if (m?.[1]?.trim()) chapterName = m[1].trim();
    }
    if (!startDate || !endDate) {
      const range = DATE_RANGE_INLINE.exec(text);
      if (range?.[1] && range[2]) {
        startDate = range[1];
        endDate = range[2];
      }
    }
    if (!startDate) {
      const s = /^start\s+date\s*:\s*(\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{2}-\d{2})$/iu.exec(text);
      if (s?.[1]) startDate = s[1];
    }
    if (!endDate) {
      const e = /^end\s+date\s*:\s*(\d{1,2}\/\d{1,2}\/\d{4}|\d{4}-\d{2}-\d{2})$/iu.exec(text);
      if (e?.[1]) endDate = e[1];
    }
  };

  $('tr').toArray().forEach((row) => {
    if (isExcluded(row)) return;
    const cells = $(row).children('td, th').toArray();
    const values = cells.map((cell) => normalizeText($(cell).text()));
    for (let i = 0; i < values.length; i++) {
      const value = values[i] ?? '';
      if (!value) continue;
      inspectText(value);
      const next = values[i + 1] ?? '';
      if (!chapterName && /^chapter(?:\s+name)?:?$/iu.test(value) && next) {
        chapterName = next;
      }
      if ((!startDate || !endDate) && /^(?:date\s+range|period|dates):?$/iu.test(value) && next) {
        inspectText(next);
      }
      if (!startDate && /^start\s+date:?$/iu.test(value) && DATE_PATTERN.test(next)) {
        startDate = DATE_PATTERN.exec(next)?.[0] ?? null;
      }
      if (!endDate && /^end\s+date:?$/iu.test(value) && DATE_PATTERN.test(next)) {
        endDate = DATE_PATTERN.exec(next)?.[0] ?? null;
      }
    }
  });

  if (!chapterName || !startDate || !endDate) {
    $('h1, h2, h3, h4, p, div, span').toArray().forEach((el) => {
      if (isExcluded(el) || $(el).children().length > 0) return;
      const value = normalizeText($(el).text());
      if (value) inspectText(value);
    });
  }

  return {
    chapterName,
    dateRange: startDate && endDate ? { startDate, endDate } : null,
  };
}

const summaryTotalsColumns = {
  p: summaryHeaders.p,
  a: summaryHeaders.a,
  l: summaryHeaders.l,
  m: summaryHeaders.m,
  s: summaryHeaders.s,
  ...palmsMetricHeaders,
};

function readSummaryPalmsFromCheerio(
  $: CheerioAPI,
  endpoint: string,
  strict: boolean,
): ParsedSummaryPalmsReport {
  const selector = '#report_main1';
  const headers = assertTableHeaders($, selector, SUMMARY_PALMS_HEADERS, endpoint, strict);
  const metadata = extractReportMetadata($, [selector]);
  const table = $(selector).first().get(0);
  if (!table) {
    return { headers, chapterName: metadata.chapterName, dateRange: metadata.dateRange, rows: [], totals: null };
  }

  const rows = tableRows($, table);
  const headerRows = rows.map(row => $(row).children('th')).filter(cells => cells.length);
  const memberHeader = headerRows[0]?.first();
  const sortHeaders = headerRows[1]?.slice(0, 2);
  const groupedName = memberHeader?.attr('colspan') === '2' &&
    normalizeText(memberHeader.text()) === summaryHeaders.memberName &&
    normalizeText(sortHeaders?.eq(0).text() ?? '') === summaryHeaders.sortFirst &&
    normalizeText(sortHeaders?.eq(1).text() ?? '') === summaryHeaders.sortLast;
  const headingOnly = new Set<string>();
  if (groupedName) {
    headingOnly.add(summaryHeaders.sortFirst);
    headingOnly.add(summaryHeaders.sortLast);
  }
  const activeHeaders = headers.filter(header => !headingOnly.has(header));
  const columns = Object.fromEntries(Object.entries(summaryHeaders).filter(([, header]) => !headingOnly.has(header)));
  const missingColumn = Object.values(columns).some(label => activeHeaders.indexOf(label) === -1);
  if (missingColumn) {
    return { headers, chapterName: metadata.chapterName, dateRange: metadata.dateRange, rows: [], totals: null };
  }

  const defaults = Object.fromEntries(
    Object.entries(summaryHeaders).filter(([, header]) => headingOnly.has(header)).map(([field]) => [field, '']),
  );
  const allData = dataRows($, table, groupedName ? 2 : 1);
  const memberNameIdx = activeHeaders.indexOf(summaryHeaders.memberName);
  const memberData: DataRow[] = [];
  let totalsData: DataRow | null = null;

  for (const row of allData) {
    const label = row.cells[memberNameIdx] ?? '';
    if (TOTAL_ROW_LABEL.test(label)) {
      totalsData = row;
    } else {
      memberData.push(row);
    }
  }

  const parsedRows = projectRows(memberData, activeHeaders, columns, SummaryPalmsRowSchema, endpoint, selector, defaults);
  let totals: SummaryPalmsTotals | null = null;
  if (totalsData) {
    const totalColumnEntries = Object.entries(summaryTotalsColumns).map(
      ([field, label]) => [field, activeHeaders.indexOf(label)] as const,
    );
    const totalObj = Object.fromEntries(
      totalColumnEntries.map(([field, col]) => [field, totalsData!.cells[col] ?? '']),
    );
    totals = validateWithSchema(SummaryPalmsTotalsSchema, totalObj, endpoint);
  }

  return {
    headers,
    chapterName: metadata.chapterName,
    dateRange: metadata.dateRange,
    rows: parsedRows,
    totals,
  };
}

/** Parse Summary PALMS BIRT HTML directly without an HTTP session. */
export function parseSummaryPalmsHtml(
  html: string,
  options: { strict?: boolean; endpoint?: string } = {},
): ParsedSummaryPalmsReport {
  const $ = load(html);
  return readSummaryPalmsFromCheerio(
    $,
    options.endpoint ?? secure + 'reportsChapterPALMS',
    options.strict ?? true,
  );
}

export type SummaryPalmsIntegrityIssueCode =
  | 'COLUMN_MISMATCH'
  | 'MISSING_CHAPTER_LABEL'
  | 'CHAPTER_MISMATCH'
  | 'DUPLICATE_MEMBER_ID'
  | 'DUPLICATE_MEMBER_NAME'
  | 'TOTALS_MISMATCH'
  | 'ROW_COUNT_MISMATCH'
  | 'MISSING_ROSTER_MEMBER';

export interface SummaryPalmsValidationRow {
  readonly memberName: string;
  readonly memberId?: string | number | null;
  readonly p?: number;
  readonly a?: number;
  readonly l?: number;
  readonly m?: number;
  readonly s?: number;
  readonly rgi: number;
  readonly rgo: number;
  readonly rri: number;
  readonly rro: number;
  readonly v: number;
  readonly oneToOne: number;
  readonly tyfcb: number;
  readonly ceu: number;
}

export interface SummaryPalmsValidationInput {
  readonly headers?: readonly string[];
  readonly chapterName?: string | null;
  readonly rows: readonly SummaryPalmsValidationRow[];
  readonly totals?: Partial<SummaryPalmsTotals> | null;
}

export interface SummaryPalmsValidationOptions {
  readonly expectedChapterName?: string;
  readonly expectedMembers?: readonly string[];
  readonly expectedMemberIds?: readonly (string | number)[];
  readonly expectedRowCount?: number;
  readonly strictHeaders?: boolean;
  readonly rejectDuplicates?: boolean;
  readonly validateTotals?: boolean;
  readonly floatTolerance?: number;
}

export interface SummaryPalmsValidationResult {
  readonly valid: boolean;
  readonly issues: readonly BniReportIntegrityIssue[];
  readonly computedTotals: SummaryPalmsTotals;
}

const PALMS_TOTAL_METRIC_KEYS = [
  'p', 'a', 'l', 'm', 's', 'rgi', 'rgo', 'rri', 'rro', 'v', 'oneToOne', 'tyfcb', 'ceu',
] as const;

function round4(value: number): number {
  return Math.round(value * 10_000) / 10_000;
}

/**
 * Pure, standalone Summary PALMS integrity gate covering strict column order,
 * chapter label matching, duplicate member/ID rejection, totals reconciliation
 * (preserving fractional CEUs), row count, and missing active roster checks.
 */
export function validateSummaryPalms(
  report: SummaryPalmsValidationInput,
  options: SummaryPalmsValidationOptions = {},
): SummaryPalmsValidationResult {
  const issues: BniReportIntegrityIssue[] = [];
  const strictHeaders = options.strictHeaders ?? true;
  const rejectDuplicates = options.rejectDuplicates ?? true;
  const validateTotals = options.validateTotals ?? true;
  const floatTolerance = options.floatTolerance ?? 0.01;

  // 1. Strict column names and order
  if (strictHeaders && report.headers !== undefined) {
    const mismatch =
      report.headers.length !== SUMMARY_PALMS_HEADERS.length ||
      SUMMARY_PALMS_HEADERS.some((header, index) => report.headers![index] !== header);
    if (mismatch) {
      issues.push({
        code: 'COLUMN_MISMATCH',
        path: 'table.headers',
        message: `PALMS headers do not match canonical BNI wire order.`,
        expected: [...SUMMARY_PALMS_HEADERS],
        actual: report.headers.map(safeHeader),
      });
    }
  }

  // 2. Chapter label match (exact after optional leading "BNI " normalization)
  if (options.expectedChapterName?.trim()) {
    const expectedNorm = normalizeChapterLabel(options.expectedChapterName);
    const actualRaw = report.chapterName?.trim() ?? '';
    if (!actualRaw) {
      issues.push({
        code: 'MISSING_CHAPTER_LABEL',
        path: 'report.chapterName',
        message: `PALMS report is missing a chapter label; expected "${options.expectedChapterName.trim()}".`,
        expected: options.expectedChapterName.trim(),
        actual: '',
      });
    } else if (normalizeChapterLabel(actualRaw) !== expectedNorm) {
      issues.push({
        code: 'CHAPTER_MISMATCH',
        path: 'report.chapterName',
        message: `PALMS report chapter "${actualRaw}" does not match expected chapter "${options.expectedChapterName.trim()}".`,
        expected: options.expectedChapterName.trim(),
        actual: actualRaw,
      });
    }
  }

  // 3. Duplicate member ID / normalized member name + totals sum
  const seenNames = new Map<string, number>();
  const seenIds = new Map<string, number>();
  const totalsAcc = {
    p: 0, a: 0, l: 0, m: 0, s: 0, rgi: 0, rgo: 0, rri: 0, rro: 0, v: 0, oneToOne: 0, tyfcb: 0, ceu: 0,
  };

  report.rows.forEach((row, index) => {
    totalsAcc.p += row.p ?? 0;
    totalsAcc.a += row.a ?? 0;
    totalsAcc.l += row.l ?? 0;
    totalsAcc.m += row.m ?? 0;
    totalsAcc.s += row.s ?? 0;
    totalsAcc.rgi += row.rgi;
    totalsAcc.rgo += row.rgo;
    totalsAcc.rri += row.rri;
    totalsAcc.rro += row.rro;
    totalsAcc.v += row.v;
    totalsAcc.oneToOne += row.oneToOne;
    totalsAcc.tyfcb += row.tyfcb;
    totalsAcc.ceu += row.ceu;

    const nameKey = normalizeMemberNameKey(row.memberName);
    if (nameKey) {
      const firstIndex = seenNames.get(nameKey);
      if (rejectDuplicates && firstIndex !== undefined) {
        issues.push({
          code: 'DUPLICATE_MEMBER_NAME',
          path: `table.rows.${index}.memberName`,
          field: 'memberName',
          message: `Duplicate PALMS member row at index ${index} (first seen at row ${firstIndex}).`,
        });
      } else {
        seenNames.set(nameKey, index);
      }
    }

    if (row.memberId !== undefined && row.memberId !== null && String(row.memberId).trim() !== '') {
      const idKey = String(row.memberId).trim();
      const firstIdIndex = seenIds.get(idKey);
      if (rejectDuplicates && firstIdIndex !== undefined) {
        issues.push({
          code: 'DUPLICATE_MEMBER_ID',
          path: `table.rows.${index}.memberId`,
          field: 'memberId',
          message: `Duplicate PALMS member ID "${idKey}" at row ${index} (first seen at row ${firstIdIndex}).`,
        });
      } else {
        seenIds.set(idKey, index);
      }
    }
  });

  const computedTotals: SummaryPalmsTotals = {
    p: totalsAcc.p,
    a: totalsAcc.a,
    l: totalsAcc.l,
    m: totalsAcc.m,
    s: totalsAcc.s,
    rgi: totalsAcc.rgi,
    rgo: totalsAcc.rgo,
    rri: totalsAcc.rri,
    rro: totalsAcc.rro,
    v: totalsAcc.v,
    oneToOne: totalsAcc.oneToOne,
    tyfcb: round4(totalsAcc.tyfcb),
    ceu: round4(totalsAcc.ceu),
  };

  // 4a. Totals row reconciliation
  if (validateTotals && report.totals) {
    for (const key of PALMS_TOTAL_METRIC_KEYS) {
      const reported = report.totals[key];
      if (typeof reported !== 'number' || !Number.isFinite(reported)) continue;
      const computed = computedTotals[key];
      const tolerance = key === 'tyfcb' || key === 'ceu' ? floatTolerance : 0;
      if (Math.abs(computed - reported) > tolerance) {
        issues.push({
          code: 'TOTALS_MISMATCH',
          path: `table.totals.${key}`,
          field: key,
          message: `PALMS totals mismatch for ${key}: rendered ${reported}, row sum ${computed}.`,
          expected: reported,
          actual: computed,
        });
      }
    }
  }

  // 4b. Row count check
  if (options.expectedRowCount !== undefined && report.rows.length !== options.expectedRowCount) {
    issues.push({
      code: 'ROW_COUNT_MISMATCH',
      path: 'table.rows',
      message: `Expected ${options.expectedRowCount} PALMS member rows but got ${report.rows.length}.`,
      expected: options.expectedRowCount,
      actual: report.rows.length,
    });
  }

  // 4c. Missing active roster members
  if (options.expectedMembers && options.expectedMembers.length > 0) {
    const missingNames = options.expectedMembers.filter((name) => {
      const key = normalizeMemberNameKey(name);
      return key.length > 0 && !seenNames.has(key);
    });
    if (missingNames.length > 0) {
      issues.push({
        code: 'MISSING_ROSTER_MEMBER',
        path: 'table.rows',
        field: 'memberName',
        message: `PALMS report is missing ${missingNames.length} expected active roster member(s).`,
        expected: options.expectedMembers.length,
        actual: report.rows.length,
      });
    }
  }

  if (options.expectedMemberIds && options.expectedMemberIds.length > 0) {
    const missingIds = options.expectedMemberIds
      .map((id) => String(id).trim())
      .filter((id) => id.length > 0 && !seenIds.has(id));
    if (missingIds.length > 0) {
      issues.push({
        code: 'MISSING_ROSTER_MEMBER',
        path: 'table.rows',
        field: 'memberId',
        message: `PALMS report is missing ${missingIds.length} expected active member ID(s).`,
        expected: options.expectedMemberIds.length,
        actual: seenIds.size,
      });
    }
  }

  return {
    valid: issues.length === 0,
    issues,
    computedTotals,
  };
}

export class ReportsModule {
  constructor(
    private readonly legacy: LegacyTransport,
    private readonly strict = legacy['config'].strictValidation,
  ) {}

  /** @wire LIVE */
  getReportsActionMenu(params: ActionMenuParams): Promise<ActionMenuResponse> {
    return this.legacy.postFormJson(secure + 'reportsActionMenuJson', menuForm(params), {
      isWrite: false, schema: ActionMenuResponseSchema,
    });
  }

  /** @wire LIVE */
  getOperationsActionMenu(params: ActionMenuParams): Promise<ActionMenuResponse> {
    return this.legacy.postFormJson(secure + 'operationsActionMenuJson', menuForm(params), {
      isWrite: false, schema: ActionMenuResponseSchema,
    });
  }

  async runRawReport(reportPath: string, queryParams: RequestParams = {}): Promise<RawReport> {
    const { $, html, exports, sort } = await this.loadReport(reportPath, queryParams);
    return { html, ...exports, ...sort, tables: rawTables($) };
  }

  exportReportXls(exportUrl: string): Promise<ReportXls> {
    // getBinary drops the headers. Use the same response consumer boundary to keep the download atomic.
    return this.legacy['request']('GET', exportUrl, async response => ({
      bytes: new Uint8Array(await response.arrayBuffer()),
      contentType: response.headers.get('Content-Type') ?? 'application/octet-stream',
      contentDisposition: response.headers.get('Content-Disposition'),
    }));
  }

  sortReport(sortUrl: string): Promise<string> {
    return this.legacy.getHtml(sortUrl);
  }

  /** @wire LIVE */
  async getChapterRoster({ chapterId }: ChapterReportParams): Promise<ChapterRosterReport> {
    const endpoint = secure + 'reportsChapterRoster';
    const { $, exports } = await this.loadReport(endpoint, { IdOrg: chapterId });
    const headers = assertTableHeaders($, '#__bookmark_1', CHAPTER_ROSTER_HEADERS, endpoint, this.strict);
    const { chapterName } = extractReportMetadata($, ['#__bookmark_1']);
    const members = readMemberRows($, '#__bookmark_1', rosterHeaders, ChapterRosterRowSchema, endpoint, this.strict);
    const roleTable = $('table').toArray().find(table =>
      readHeaders($, table).some(header => Object.values(leadershipHeaders).includes(header)));
    const roles = roleTable ? this.readRosterLeadership($, roleTable, endpoint) : { officers: [], regionalLeadership: [] };
    return {
      headers,
      chapterName,
      ...roles,
      members,
      ...exports,
    };
  }

  /** @wire LIVE */
  async getSummaryPalms({
    chapterId, startDate, endDate, showDroppedMembers = false,
    expectedChapterName, expectedMembers, expectedRowCount,
    validateTotals = true, rejectDuplicates = true,
  }: SummaryPalmsParams): Promise<SummaryPalmsReport> {
    const endpoint = secure + 'reportsChapterPALMS';
    const { $, exports } = await this.loadReport(endpoint, {
      IdOrg: chapterId, startDate, endDate, ShowDetails: showDroppedMembers, __exports_details: 1,
    });
    const parsed = readSummaryPalmsFromCheerio($, endpoint, this.strict);
    const integrity = validateSummaryPalms(parsed, {
      expectedChapterName,
      expectedMembers,
      expectedRowCount,
      strictHeaders: this.strict,
      validateTotals,
      rejectDuplicates,
    });
    if (!integrity.valid) {
      throw new BniReportIntegrityError(endpoint, integrity.issues);
    }
    return { ...parsed, ...exports };
  }

  /** @wire LIVE */
  async getPersonalPalms({
    chapterId, membershipId, startDate, endDate,
  }: PersonalPalmsParams): Promise<PersonalPalmsReport> {
    const endpoint = secure + 'reportsChapterPersonalVP';
    const { $, exports } = await this.loadReport(endpoint, { IdOrg: chapterId, IdMembership: membershipId, startDate, endDate });
    const rows = readRows($, '#report_main1', personalHeaders, PersonalPalmsRowSchema, endpoint, this.strict);
    const sponsoredMembers = readPersonalSection($, '#avoid-print-page-break_1',
      /^Number of Members Sponsored: \d+$/u, sponsoredHeaders, PersonalPalmsSponsoredRowSchema, endpoint, this.strict);
    const trainings = readPersonalSection($, '#avoid-print-page-break_2',
      'Training Information', trainingHeaders, PersonalPalmsTrainingRowSchema, endpoint, this.strict);
    return { rows, sponsoredMembers, trainings, ...exports };
  }

  /** @wire LIVE */
  async getPalmsAttendance({ chapterId, startDate, endDate }: DatedChapterReportParams): Promise<PalmsAttendanceReport> {
    const endpoint = secure + 'reportsChapterPALMSAttendance';
    const { $, exports } = await this.loadReport(endpoint, { IdOrg: chapterId, startDate, endDate });
    return { ...readAttendance($, endpoint, this.strict), ...exports };
  }

  /** @wire LIVE */
  async getAbsenceReport({ chapterId, startDate, endDate }: DatedChapterReportParams): Promise<AbsenceReport> {
    const endpoint = secure + 'reportsChapterCustomAbsenceReport';
    const { $, exports } = await this.loadReport(endpoint, { IdOrg: chapterId, startDate, endDate });
    const rows = readMemberRows($, '#report_main', absenceHeaders, AbsenceRowSchema, endpoint, this.strict);
    return { rows, ...exports };
  }

  /** @wire LIVE */
  async getClassificationsNotInChapter({
    chapterId, regionId,
  }: ChapterRegionReportParams): Promise<ClassificationsNotInChapterReport> {
    const endpoint = secure + 'reportsChapterCategoriesNotInChapter';
    const { $, exports } = await this.loadReport(endpoint, { IdOrg: chapterId, IdRegion: regionId });
    const rows = readRows($, '#__bookmark_1', classificationHeaders, ClassificationNotInChapterRowSchema, endpoint, this.strict);
    return { rows, ...exports };
  }

  /** @wire LIVE */
  getVpReport({ chapterId, month, year }: VpReportParams): Promise<RawReport> {
    return this.runRawReport(secure + 'reportsChapterVP', { IdOrg: chapterId, Month: month, Year: year });
  }

  /** @wire LIVE */
  getCumulativeVpReport({ chapterId, fromMonth, fromYear, toMonth, toYear }: CumulativeVpReportParams): Promise<RawReport> {
    return this.runRawReport(secure + 'reportsChapterCumulativeVP', {
      IdOrg: chapterId, FromMonth: fromMonth, FromYear: fromYear, ToMonth: toMonth, ToYear: toYear,
    });
  }

  /** @wire LIVE */
  getChapterTrafficLights({ regionId, chapterId, month, year }: ChapterTrafficLightsParams): Promise<RawReport> {
    return this.runRawReport(secure + 'reportsChapterChapterTrafficLights', {
      IdRegion: regionId, IdOrg: chapterId, Month: month, Year: year,
    });
  }

  /** @wire LIVE */
  getChapterVisitorReport({
    chapterId, startDate, endDate, category, firstName, lastName,
  }: ChapterVisitorReportParams): Promise<RawReport> {
    return this.runRawReport(secure + 'reportsChapterChapterVisitor', {
      IdOrg: chapterId, startDate, endDate, Category: category,
      firstName: firstName?.trim() ? firstName : '%', lastName: lastName?.trim() ? lastName : '%', __exports_details: 1,
    });
  }

  /** @wire LIVE */
  getVisitorRegistrationReport({ chapterId, startDate, endDate }: DatedChapterReportParams): Promise<RawReport> {
    return this.runRawReport(secure + 'reportsChapterProspectiveVisitorRegistration', {
      IdOrg: chapterId, startDate, endDate, __exports_details: 1,
    });
  }

  /** @wire LIVE */
  getVisitorNotAttendedReport({ chapterId, startDate, endDate }: DatedChapterReportParams): Promise<RawReport> {
    return this.runRawReport(secure + 'reportsChapterProspectiveVisitorAbsence', {
      IdOrg: chapterId, startDate, endDate, __exports_details: 1,
    });
  }

  /** @wire LIVE */
  getMembershipDuesReport({ chapterId, endDate }: MembershipDuesReportParams): Promise<RawReport> {
    return this.runRawReport(secure + 'reportsChapterMembershipDues', { IdOrg: chapterId, endDate });
  }

  /** @wire LIVE */
  getMeetingNotesReport({ chapterId }: ChapterReportParams): Promise<RawReport> {
    return this.runRawReport(secure + 'reportsChapterMeetingNotesReport', { IdOrg: chapterId });
  }

  /** @wire STATIC */
  getMemberTrainingReport({
    eventTypeIds, chapterId, startDate, endDate, showNotAttendedOnly,
  }: MemberTrainingReportParams): Promise<RawReport> {
    return this.runRawReport(secure + 'reportsChapterMemberTraining', {
      MSIdEventType: typeof eventTypeIds === 'string' ? eventTypeIds : eventTypeIds.join(','),
      IdOrg: chapterId, startDate, endDate, ShowDetails: showNotAttendedOnly ? 'Yes' : 'No', __exports_details: 1,
    });
  }

  /** @wire STATIC */
  getLengthOfMembershipReport({
    chapterId, chapterName, regionName, countryName,
  }: LengthOfMembershipReportParams): Promise<RawReport> {
    return this.runRawReport(secure + 'reportsChapterLengthOfMembership', {
      IdOrg: chapterId, __heading_chapter: chapterName, __heading_region: regionName,
      __heading_country: countryName, __exports_details: 1,
    });
  }

  /** @wire LIVE */
  getSponsorReport({ chapterId, startDate, endDate }: DatedChapterReportParams): Promise<RawReport> {
    return this.runRawReport(secure + 'reportsChapterSponsorNewReport', { IdOrg: chapterId, startDate, endDate });
  }

  /** @wire LIVE */
  getRegionalLeadershipReport({ regionId, chapterId }: ChapterRegionReportParams): Promise<RawReport> {
    return this.runRawReport(secure + 'reportsChapterRegionalLeadershipReport', { IdRegion: regionId, IdOrg: chapterId });
  }

  /** @wire LIVE */
  getSpeakerReport({ regionId, startDate, endDate, chapterId, chapterIds }: SpeakerReportParams): Promise<RawReport> {
    const all = String(chapterId) === '-1';
    const path = secure + 'reportsChapterCustomSpeakerReport' + (all ? 'All' : '');
    return this.runRawReport(path, {
      IdRegion: regionId, startDate, endDate, IdOrg: chapterId,
      MSIdChapters: all ? (chapterIds ?? []).join(',') : undefined,
    });
  }

  /** @wire LIVE Member Details is a list of links to the four member subreports. */
  getMemberDetailsReport({ countryId, regionId, chapterId }: ActionMenuParams): Promise<RawReport> {
    return this.runRawReport(memberDetailsPath, { countryId, regionId, chapterId });
  }

  /** @wire LIVE */
  getMemberBioReport({ membershipId, regionName }: MemberSubReportParams): Promise<RawReport> {
    return this.runRawReport(secure + 'reportsChapterCustomViewMemberBio', { IdMembership: membershipId, IdOrg: regionName });
  }

  /** @wire LIVE */
  getMemberCommercialReport({ membershipId, regionName }: MemberSubReportParams): Promise<RawReport> {
    return this.runRawReport(secure + 'reportsChapterCustomViewMemberCommercial', { IdMembership: membershipId, IdOrg: regionName });
  }

  /** @wire LIVE */
  getMemberGainsReport({ membershipId, regionName }: MemberSubReportParams): Promise<RawReport> {
    return this.runRawReport(secure + 'reportsChapterCustomViewMemberGains', { IdMembership: membershipId, IdOrg: regionName });
  }

  /** @wire LIVE */
  getMemberTopsReport({ membershipId, regionName }: MemberSubReportParams): Promise<RawReport> {
    return this.runRawReport(secure + 'reportsChapterCustomViewMemberTops', { IdMembership: membershipId, IdOrg: regionName });
  }

  /** @wire LIVE */
  getReferralsGivenReport({
    membershipId, startDate, endDate, chapterId, ignoreReportHeadingLocation,
  }: PersonalReferralsGivenReportParams): Promise<PersonalReferralsGivenReport> {
    return this.runPersonalModuleReport(
      secure + 'reportsChapterMemberModuleReferralsGiven',
      {
        IdMembership: membershipId,
        startDate,
        endDate,
        __heading_chapter: chapterId ?? '-1',
        ...(ignoreReportHeadingLocation ? { ignoreReportHeadingLocation: 'true' } : {}),
      },
      personalReferralsGivenHeaders,
      PersonalReferralGivenRowSchema,
    );
  }

  /** @wire LIVE */
  getTyfcbGivenReport({
    membershipId, startDate, endDate, chapterId,
  }: PersonalMemberReportParams): Promise<PersonalTyfcbGivenReport> {
    return this.runPersonalModuleReport(
      secure + 'reportsChapterMemberModuleTyfcbGiven',
      {
        IdMembership: membershipId,
        startDate,
        endDate,
        __heading_country: '-1',
        __heading_region: '-1',
        __heading_chapter: chapterId ?? '-1',
      },
      personalTyfcbGivenHeaders,
      PersonalTyfcbGivenRowSchema,
    );
  }

  /** @wire LIVE */
  getOneToOneReport({
    membershipId, startDate, endDate, chapterId,
  }: PersonalMemberReportParams): Promise<PersonalOneToOneReport> {
    return this.runPersonalModuleReport(
      secure + 'reportsChapterMemberModuleOneToOne',
      {
        IdMembership: membershipId,
        startDate,
        endDate,
        __heading_country: '-1',
        __heading_region: '-1',
        __heading_chapter: chapterId ?? '-1',
      },
      personalOneToOneHeaders,
      PersonalOneToOneRowSchema,
    );
  }

  /** @wire LIVE */
  getCeuReport({
    membershipId, startDate, endDate, chapterId,
  }: PersonalMemberReportParams): Promise<PersonalCeuReport> {
    return this.runPersonalModuleReport(
      secure + 'reportsChapterMemberModuleCeu',
      {
        IdMembership: membershipId,
        startDate,
        endDate,
        __heading_country: '-1',
        __heading_region: '-1',
        __heading_chapter: chapterId ?? '-1',
      },
      personalCeuHeaders,
      PersonalCeuRowSchema,
    );
  }

  /** @wire LIVE */
  getReferralTrackingSheetReport({
    membershipId, startDate, endDate, countryId, regionId, chapterId,
  }: PersonalReferralTrackingSheetReportParams): Promise<PersonalReferralTrackingSheetReport> {
    return this.runPersonalModuleReport(
      secure + 'reportsChapterMemberModuleReferralTrackingSheet',
      {
        IdMembership: membershipId,
        startDate,
        endDate,
        __heading_country: countryId ?? '-1',
        __heading_region: regionId ?? '-1',
        __heading_chapter: chapterId ?? '-1',
      },
      personalReferralTrackingSheetHeaders,
      PersonalReferralTrackingSheetRowSchema,
    );
  }

  /** @wire LIVE */
  getPersonalMeetingActivitySheetReport({
    membershipId, startDate, endDate, layoutType = 'table', showExport = 'Y',
  }: PersonalMeetingActivitySheetReportParams): Promise<RawReport> {
    return this.runRawReport(secure + 'reportsChapterMemberModulePersonalMeetingActivitySheet', {
      IdMembership: membershipId,
      startDate,
      endDate,
      layoutType,
      __show_export: showExport,
    });
  }

  private async runPersonalModuleReport<T>(
    reportPath: string,
    query: RequestParams,
    mapping: Record<string, string>,
    schema: z.ZodType<T>,
  ): Promise<PersonalTypedReport<T>> {
    const { $, exports, sort } = await this.loadReport(reportPath, query);
    const rows = readPersonalModuleRows($, mapping, schema, reportPath, this.strict);
    return { rows, ...exports, ...sort };
  }

  private readRosterLeadership(
    $: CheerioAPI, table: AnyNode, endpoint: string,
  ): Pick<ChapterRosterReport, keyof RosterLeadershipRow> {
    const label = 'roster leadership';
    const headers = readHeaders($, table);
    requireHeaders(headers, Object.values(leadershipHeaders), endpoint, label, this.strict);
    const flat = projectRows(dataRows($, table), headers, leadershipHeaders, RosterLeadershipRowSchema, endpoint, label);
    const roles: Pick<ChapterRosterReport, keyof RosterLeadershipRow> = { officers: [], regionalLeadership: [] };
    const fields = ['officers', 'regionalLeadership'] as const;

    for (const row of tableRows($, table)) {
      const cells = $(row).children('td').toArray();
      const nested = cells.map(cell => $(cell).find('table').toArray());
      if (!nested.length || !nested.every(tables => tables.length)) continue;
      if (cells.length !== headers.length || nested.some(tables => tables.length !== 1) ||
          $(cells).is('[colspan]:not([colspan="1"]), [rowspan]:not([rowspan="1"])')) {
        tableError(endpoint, label, 'table.rows', 'Expected one table in each leadership column');
      }
      for (const field of fields) {
        const column = nested[headers.indexOf(leadershipHeaders[field])]?.[0];
        if (!column) continue;
        const entries = dataRows($, column);
        for (const [index, entry] of entries.entries()) {
          if (entry.spansColumns || entry.cells.length !== 3) {
            tableError(endpoint, label, `table.${field}.rows.${index}`, 'Expected three unspanned cells');
          }
          const text = entry.cells.filter(Boolean).join(' ');
          if (text) roles[field].push(text);
        }
      }
    }

    for (const field of fields) {
      roles[field].push(...flat.map(row => row[field]).filter(Boolean));
    }
    return roles;
  }

  private async loadReport(reportPath: string, query: RequestParams) {
    const wrapper = await this.legacy.getHtml(reportPath, { query });
    const base = resolveEndpoint(this.legacy['config'].webBaseUrl, reportPath);
    if (base.pathname === memberDetailsPath) {
      return {
        $: load(wrapper),
        html: wrapper,
        sortLinks: [],
        exports: this.reportExports({}, base.pathname),
        sort: this.reportSortControls([], base.pathname),
      };
    }
    const $wrapper = load(wrapper);
    const viewer = $wrapper('iframe[src]').toArray().map(node => parseLink($wrapper(node).attr('src'), base.href))
      .find(url => url?.origin === base.origin && url.pathname === viewerPath && Boolean(url.searchParams.get('crypt')));
    if (!viewer) {
      throw new BniSchemaValidationError(base.pathname, [
        { path: 'iframe.src', code: 'custom', message: 'Expected a secureWebReport iframe with a crypt parameter' },
      ], 'html');
    }

    const html = await this.legacy.getHtml(viewer.href);
    const $ = load(html);
    const exportLinks: ReportExportLinks = {};
    const sortLinks: ReportSortLink[] = [];
    const seenSortLinks = new Set<string>();
    $('a[href]').each((_, anchor) => {
      const link = $(anchor);
      const url = parseLink(link.attr('href'), viewer.href);
      if (!url || url.origin !== viewer.origin || url.pathname !== webReportPath) return;
      const params = url.searchParams;
      if (params.get('ReportType') === 'XLS') {
        const key = params.has('__hide_headers') || params.get('__export_details') === 'true'
          ? 'exportWithoutHeaders' : 'export';
        if (!params.get('reportId')) params.set('reportId', base.pathname.slice(secure.length));
        exportLinks[key] ??= url.href;
      } else if ((params.has('orderby') || params.has('direction')) && !seenSortLinks.has(url.href)) {
        seenSortLinks.add(url.href);
        sortLinks.push({
          url: url.href, label: normalizeText(link.text()),
          orderby: params.get('orderby'), direction: params.get('direction'),
        });
      }
    });
    return {
      $,
      html,
      sortLinks,
      exports: this.reportExports(exportLinks, base.pathname),
      sort: this.reportSortControls(sortLinks, base.pathname),
    };
  }

  private reportSortControls(sortLinks: ReportSortLink[], endpoint: string): ReportSortControls {
    return {
      sortLinks,
      sortBy: async target => {
        let url: string | undefined;
        if (typeof target === 'string') {
          const direct = sortLinks.find(link => link.url === target);
          if (direct) {
            url = direct.url;
          } else {
            const lower = target.toLowerCase();
            url = sortLinks.find(link =>
              link.orderby === target ||
              link.orderby?.toLowerCase() === lower ||
              link.label.toLowerCase() === lower,
            )?.url;
          }
        } else if (target.url) {
          url = sortLinks.find(link => link.url === target.url)?.url;
        } else {
          url = sortLinks.find(link => {
            if (target.orderby !== undefined && link.orderby?.toLowerCase() !== target.orderby.toLowerCase()) return false;
            if (target.direction !== undefined && link.direction?.toLowerCase() !== target.direction.toLowerCase()) return false;
            if (target.label !== undefined && link.label.toLowerCase() !== target.label.toLowerCase()) return false;
            return target.orderby !== undefined || target.direction !== undefined || target.label !== undefined;
          })?.url;
        }
        if (!url) {
          throw new BniSchemaValidationError(endpoint, [
            { path: 'sortLinks', code: 'custom', message: 'Expected requested report sort link' },
          ], 'html');
        }
        return this.sortReport(url);
      },
    };
  }

  private reportExports(exportLinks: ReportExportLinks, endpoint: string): ReportExports {
    return {
      exportLinks,
      exportXls: async ({ withoutHeaders = false } = {}) => {
        const url = withoutHeaders ? exportLinks.exportWithoutHeaders : exportLinks.export;
        if (!url) {
          throw new BniSchemaValidationError(endpoint, [
            { path: 'exportLinks', code: 'custom', message: 'Expected requested XLS export link' },
          ], 'html');
        }
        return this.exportReportXls(url);
      },
    };
  }
}
