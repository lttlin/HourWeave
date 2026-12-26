# HourWeave

[简体中文](README.zh-CN.md)  ·  [Check the clocks in March ↗](https://lttlin.github.io/HourWeave/)

Find a meeting of 30, 60 or 90 minutes that fits three local workdays. Compare full start and end dates and times, including when a meeting crosses midnight.

![Meeting times across three cities](docs/preview.png)

<details>
<summary>View the worked example</summary>

![A night shift in Mumbai with two meeting times shared by London and New York](docs/practice.png)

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

Keep New York, London and Berlin. Compare 14:00 UTC on March 1 and March 16, 2026. New York moves from 09:00 to 10:00 while London and Berlin stay at 14:00 and 15:00. The two sides of the Atlantic change clocks on different dates.

## Compare a half-hour zone

Select Mumbai, set work hours to 00:00–24:00 and choose 18:00 UTC for 90 minutes. Mumbai starts at 23:30 and finishes at 01:00 the following day. For a year boundary, try 23:30 UTC on December 31.

Shifts repeat daily in local time. An end earlier than the start means the shift crosses midnight. Use 24:00 for midnight or 00:00–24:00 for a full day. Equal start and end times are invalid.

HourWeave uses the browser’s time-zone data to check each elapsed minute. Finishing exactly at closing time is allowed. If the UTC offset changes during a meeting, both offsets appear beside the local times.

### Does saving send invitations?

The calendar file contains the selected UTC start and end, with no attendees. Nothing is sent. HourWeave checks the chosen hours only. It does not access calendars or exclude weekends or holidays.

## Languages and privacy

Auto follows the browser’s preferred languages, including regional variants, and falls back to English. Choose English, 简体中文, 繁體中文, 日本語, 한국어 or Español without losing the meeting. Only a manual language preference is saved locally under `hourweave.language`. Switching back to Auto clears it. The planner also works when storage is blocked.

## Run and test

Double-click `index.html` to use the static app offline. All calculations and calendar file creation happen in the browser. No installation, server or external dependencies are required.

With Node.js 22 or newer, run `npm test` for scheduling, calendar and language tests. Run `npm run build` to copy the static files to `dist/`.

Inspiration · [super-productivity/super-productivity](https://github.com/super-productivity/super-productivity). The implementation and sample data here are independent.

[Walkthrough](https://lttlin.github.io/tools/hourweave/) · [MIT](LICENSE)
