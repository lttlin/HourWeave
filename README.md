# HourWeave

[简体中文](README.zh-CN.md)  ·  [Check the clocks in March ↗](https://lttlin.github.io/HourWeave/)

Find an hour that fits three workdays, even when one city has already crossed midnight.

![Meeting times across three cities](docs/preview.png)

## Check the clocks in March

1. Keep New York, London and Berlin selected.
2. Compare March 1 with March 16, 2026 at 14:00 UTC.
3. Read the New York time. The two sides of the Atlantic change clocks on different dates.

## Compare a half-hour zone

Select Mumbai. The clock beside the strip includes minutes even though columns start on UTC hours.

The time strip is anchored to a UTC date. Browser time-zone data converts each column into a local date and time before the work-hour check.

### Does saving send invitations?

It downloads a one-hour ICS file without attendees. Nothing is sent. The window checks working hours only. It does not read calendars, holidays or weekends.

## Run and test

Open \`index.html\` directly in a browser. With Node.js 22 or newer, run \`npm test\` for the core logic and \`npm run build\` for a static copy in \`dist/\`. No package installation is needed.

Inspiration · [super-productivity/super-productivity](https://github.com/super-productivity/super-productivity). The implementation and sample data here are independent.

[Walkthrough](https://lttlin.github.io/tools/hourweave/) · [MIT](LICENSE)
