# Reports

Reports run on the legacy session that password sign-in sets up. Dates are inclusive and use `MM/DD/YYYY`.

| Kind | Methods |
| --- | --- |
| Typed tables | `getChapterRoster`, `getSummaryPalms`, `getPersonalPalms`, `getPalmsAttendance`, `getAbsenceReport`, `getClassificationsNotInChapter` |
| Performance and membership | `getVpReport`, `getCumulativeVpReport`, `getChapterTrafficLights`, `getMembershipDuesReport`, `getLengthOfMembershipReport`, `getSponsorReport`, `getRegionalLeadershipReport` |
| Visitors and meetings | `getChapterVisitorReport`, `getVisitorRegistrationReport`, `getVisitorNotAttendedReport`, `getMeetingNotesReport`, `getMemberTrainingReport`, `getSpeakerReport` |
| Member details | `getMemberDetailsReport`, `getMemberBioReport`, `getMemberCommercialReport`, `getMemberGainsReport`, `getMemberTopsReport` |
| Personal | `getReferralsGivenReport`, `getTyfcbGivenReport`, `getOneToOneReport`, `getCeuReport`, `getReferralTrackingSheetReport`, `getPersonalMeetingActivitySheetReport` |

`getSpeakerReport` covers one Chapter or every Chapter in a region.

## Typed and raw reports

Typed reports check the table headers and return parsed rows. If BNI Connect renames a column, you get a `BniSchemaValidationError`.

The other reports return the HTML and every table in it as `headers` and `rows`. `runRawReport(path, query)` does the same for a report the SDK has no method for. To see which reports an account can open, call `getReportsActionMenu` or `getOperationsActionMenu`.

## Checking a PALMS summary

`getSummaryPalms` can refuse a report that looks incomplete. These checks raise a `BniReportIntegrityError`:

```ts
const palms = await client.reports.getSummaryPalms({
  chapterId,
  startDate: '01/01/2026',
  endDate: '06/30/2026',
  expectedChapterName: roster.chapterName ?? undefined,
  expectedMembers: roster.members.map((member) => member.memberName),
});
```

The totals row and duplicate Members are checked unless you pass `validateTotals: false` or `rejectDuplicates: false`.

## XLS export

```ts
import { writeFile } from 'node:fs/promises';

const roster = await client.reports.getChapterRoster({ chapterId });
if (roster.exportLinks.export) {
  const { bytes } = await roster.exportXls();
  await writeFile('./roster.xls', bytes);
}
```

Exported files contain Member data. Store them with care and delete them when you are done.
