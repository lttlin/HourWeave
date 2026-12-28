# HourWeave

[简体中文](README.zh-CN.md)  ·  [Check the clocks in March ↗](https://lttlin.github.io/HourWeave/)

Find a meeting of 30, 60 or 90 minutes that fits three local workdays. Compare full start and end dates and times, including when a meeting crosses midnight.

![Meeting times across three cities](docs/preview.png)

<details>
<summary>View the worked example</summary>

![Six weeks at 15:00 UTC with the last two meetings outside Berlin working hours](docs/practice.png)

Expand the weekly comparison and select Try the March clock changes. At 15:00 UTC the last two meetings run past closing time in Berlin. Apply 14:00 UTC and check all six weeks. The calendar file covers the selected date only.

</details>

## Pick a meeting

1. Choose a UTC date from 1970 through 2099, a duration and three cities. Under **Local work hours**, keep **Shared** for one schedule or select **By city** to set a different shift under each city. Starts and work hours use 30-minute steps.
2. Pick a **shared start** in UTC. You can also choose any start from 00:00 to 23:30 with the start menu or the time strip. Each column represents one instant. The UTC row highlights shared starts and each city highlights its own availability.
3. Check the dates and times for each city. A × marks a conflict. The result lists each affected city and its first local minute outside work hours. Save `hourweave.ics` when all three shifts cover the entire meeting.

If no start fits, HourWeave offers a shorter meeting only if all three shifts can accommodate it. The button applies the longest possible shorter duration and picks the start nearest your selection. If even 30 minutes won't fit, use the edit button to go to the conflicting hours.

Use Tab to reach the suggestions or the time strip. Use the arrow keys to move, Home and End for the first and last times, and Enter or Space to select a focused button. On a phone, scroll the suggestions vertically and the strip horizontally.

## Try a night shift

Select **Try a night shift** to load March 16, 2026. New York works 09:00–17:00, London 12:00–20:00 and Mumbai 23:00–01:00 the next day. For a 90-minute meeting, the two shared starts are **17:30 and 18:00 UTC**.

- At 18:00 UTC, Mumbai meets from 23:30 to 01:00 on March 17. The calendar file uses 18:00–19:30 UTC on March 16.
- Change Mumbai’s end to 00:30. The selected meeting now conflicts, and 17:30 UTC still works. Set the end to 24:00 instead to try the suggested 60-minute meeting at 17:30 UTC.
- **Restore my meeting** brings back your previous settings. The example and edits stay in memory until you reload the page.

The first time you select **By city**, each city inherits the shared hours. Switching back to **Shared** preserves the individual settings. Use **Copy to all cities** under UTC to replace all three shifts with the shared hours. **Undo copy** restores them until you edit an individual shift. Changing a city keeps the hours in that position.

## Check the clocks in March

Expand **Compare 4 or 6 weeks at this UTC time** below the save button. Select **Try the March clock changes** to compare six Mondays starting March 2, 2026. All three cities work 09:00–17:00. The meeting starts at 15:00 UTC and lasts 60 minutes.

| UTC dates | New York | London | Berlin | Result |
| --- | --- | --- | --- | --- |
| March 2 | 10:00–11:00 | 15:00–16:00 | 16:00–17:00 | Fits |
| March 9, 16 and 23 | 11:00–12:00 | 15:00–16:00 | 16:00–17:00 | Fits |
| March 30 and April 6 | 11:00–12:00 | 16:00–17:00 | 17:00–18:00 | Berlin is off work |

New York changes clocks earlier than London and Berlin. Signed minutes show how each local time differs from week 1. A meeting that spans a clock change can have different shifts at the start and end. Local dates are shown when they differ from the UTC date.

1. Choose **4 weeks** to see all four meetings fit. Switch back to **6 weeks** and select March 30. The single meeting above now shows Berlin’s conflict and saving is disabled.
2. Choose **Use 14:00 UTC for all weeks**. All six dates fit. Saving now downloads just the March 30 meeting, 14:00–15:00 UTC. You can undo the time change or use **Restore my meeting** to leave the example.
3. To try a schedule with no common start, keep six weeks and change the duration to 90 minutes. Each date has options, but no fixed UTC start fits all six.

The chosen UTC date counts as week 1. Selecting a row keeps that first week fixed. Editing the date field starts a new comparison. If you shorten the preview past the selected date, selection returns to week 1. All dates must start by December 31, 2099. The comparison runs only when expanded and reuses the daily checks when you change the start time.

## Compare a half-hour zone

Select Mumbai, set work hours to 00:00–24:00 and choose 18:00 UTC for 90 minutes. Mumbai starts at 23:30 and finishes at 01:00 the following day. For a year boundary, try 23:30 UTC on December 31.

Shifts repeat daily in local time. An end earlier than the start means the shift crosses midnight. Use 24:00 for midnight or 00:00–24:00 for a full day. Equal start and end times are invalid.

HourWeave uses the browser’s time-zone data to check each elapsed minute. Finishing exactly at closing time is allowed. If the UTC offset changes during a meeting, both offsets appear beside the local times.

### Does saving send invitations?

The weekly comparison is a preview. The ICS file contains one event for the selected date and UTC time, with no recurrence or attendees. A conflict on that date blocks export. Nothing is sent. HourWeave checks the chosen hours only. It does not access calendars or exclude weekends or holidays.

## Languages and privacy

Auto follows the browser’s preferred languages, including regional variants, and falls back to English. Choose English, 简体中文, 繁體中文, 日本語, 한국어 or Español without losing the meeting. Only a manual language preference is saved locally under `hourweave.language`. Switching back to Auto clears it. The planner also works when storage is blocked.

## Run and test

Double-click `index.html` to use the static app offline. All calculations and calendar file creation happen in the browser. No installation, server or external dependencies are required.

With Node.js 22 or newer, run `npm test` for scheduling, calendar and language tests. Run `npm run build` to copy the static files to `dist/`.

Inspiration · [super-productivity/super-productivity](https://github.com/super-productivity/super-productivity). The implementation and sample data here are independent.

[Walkthrough](https://lttlin.github.io/tools/hourweave/) · [MIT](LICENSE)
