import assert from 'node:assert/strict'
import test from 'node:test'
import core from '../core.js'
import i18n from '../i18n.js'

const {
  calendar, cities, clock, compareWeeks, createPlanner, localMinutes,
  marchExample, nightExample, starts, utcDay, weekDates,
} = core

function shiftsFor(plan) {
  return plan.places.map(({ city, lo, hi }) => ({
    zone: cities[city], ...(plan.separate ? { lo, hi } : plan.common),
  }))
}
const shifts = shiftsFor(marchExample)
const planner = createPlanner()
function series(first, duration, team, count = 6) {
  return weekDates(utcDay(first), count).map((day) => planner.dayFor(day, duration, team))
}

test('week one is inclusive, with exact UTC weeks through leap years and year changes', () => {
  const dates = (date, n) => weekDates(utcDay(date), n)
    .map((time) => new Date(time).toISOString().slice(0, 10))
  assert.deepEqual(dates('2024-02-22', 4), ['2024-02-22', '2024-02-29', '2024-03-07', '2024-03-14'])
  assert.equal(dates('2026-12-11', 6).at(-1), '2027-01-15')
  assert.equal(dates('1970-01-01', 4)[0], '1970-01-01')
  assert.equal(dates('2099-11-26', 6).at(-1), '2099-12-31')
  assert.equal(dates('2099-12-10', 4).at(-1), '2099-12-31')
  assert.deepEqual(dates('2099-12-11', 4), [])
  assert.deepEqual(dates('2099-11-27', 6), [])
  assert.deepEqual(dates('2026-02-29', 6), [])
  for (const first of [null, NaN, -86400000, 1]) assert.deepEqual(weekDates(first, 4), [])
  for (const count of [0, 1, 3, 5, 7, '6']) assert.deepEqual(weekDates(0, count), [])
})

test('March example identifies the two different clock changes and the common UTC start', () => {
  const { date, duration, start, weeks: count } = marchExample
  const days = series(date, duration, shifts, count)
  const index = starts.findIndex((n) => clock(n) === start)
  const short = compareWeeks(days.slice(0, 4), index)
  assert.equal(short.fits, 4)
  assert.equal(short.nearest, index)
  assert.deepEqual(short.common, [28, 29, 30])
  const { weeks, common, fits, nearest } = compareWeeks(days, index)
  assert.deepEqual(weeks.map(({ meeting }) => meeting.local[0].start.date), [
    '2026-03-02', '2026-03-09', '2026-03-16', '2026-03-23', '2026-03-30', '2026-04-06',
  ])
  assert.deepEqual(weeks.map(({ meeting }) => meeting.local[1].start.time),
    ['10:00', '11:00', '11:00', '11:00', '11:00', '11:00'])
  assert.deepEqual(weeks.map(({ changes }) => changes[2].start), [0, 0, 0, 0, 60, 60])
  assert.deepEqual(weeks[1].changes[1], { start: 60, end: 60 })
  assert.deepEqual(weeks[4].changes[3], { start: 60, end: 60 })
  assert.equal(weeks[4].meeting.local[3].outside.time, '17:00')
  assert.equal(fits, 4)
  assert.deepEqual(common, [28])
  assert.equal(nearest, 28)
  assert.equal(compareWeeks(days, nearest).fits, 6)
})

test('only the inspected, eligible occurrence can become a single UTC event', () => {
  const days = series(marchExample.date, 60, shifts)
  const selected = compareWeeks(days, 30)
  assert.equal(calendar(selected.weeks[4].meeting), null)
  const adjusted = compareWeeks(days, selected.nearest)
  for (const words of Object.values(i18n.languages)) {
    const names = marchExample.places.map(({ city }) =>
      words.names[Object.keys(cities).indexOf(city)])
    const file = calendar(adjusted.weeks[4].meeting, words.summary, names, 0)
    assert.match(file, /DTSTART:20260330T140000Z\r\nDTEND:20260330T150000Z/)
    assert.equal(file.match(/BEGIN:VEVENT/g).length, 1)
    assert.doesNotMatch(file, /RRULE|RDATE|ATTENDEE|ORGANIZER|METHOD:REQUEST/)
  }
  assert.equal(selected.weeks[4].meeting.shared, false)
  assert.equal(selected.weeks[0].meeting.shared, true)
})

test('individual starts can exist on every date without one start that works every week', () => {
  const days = series(marchExample.date, 90, shifts)
  assert.ok(days.every((day) => day.some((m) => m.shared)))
  const { fits, common, nearest } = compareWeeks(days, 28)
  assert.equal(fits, 4)
  assert.deepEqual(common, [])
  assert.equal(nearest, null)
  assert.equal(compareWeeks([], 28), null)
  assert.equal(compareWeeks([days[0], [], days[2], days[3]], 28), null)
  for (const index of [-1, 48, 1.5]) assert.equal(compareWeeks(days, index), null)
})

test('closest weekly alternative uses the same UTC date and prefers earlier on a tie', () => {
  const night = Array.from({ length: 3 }, () => ({ zone: cities.Mumbai, lo: 270, hi: 420 }))
  const days = series('2026-12-18', 30, night, 4)
  assert.equal(compareWeeks(days, 24).nearest, 2)
  assert.equal(compareWeeks(days, 25).nearest, 46)
  assert.equal(compareWeeks(days, 47).nearest, 47)
  const { meeting } = compareWeeks(days, 47).weeks[2]
  assert.equal(meeting.local[0].end.date, '2027-01-02')
  assert.equal(meeting.local[1].start.time, '05:00')
  assert.equal(meeting.local[1].start.date, '2027-01-02')
})

test('night shifts in Mumbai cross midnight, then a London change causes a conflict', () => {
  const days = series(nightExample.date, nightExample.duration, shiftsFor(nightExample), 4)
  const { weeks, fits } = compareWeeks(days, 36)
  assert.equal(fits, 2)
  assert.equal(weeks[0].meeting.local[3].start.time, '23:30')
  assert.equal(weeks[0].meeting.local[3].end.date, '2026-03-17')
  assert.equal(weeks[2].meeting.local[2].outside.time, '20:00')
  assert.equal(weeks[2].changes[3].end, 0)
})

test('local shift across midnight is +60 minutes, not a negative day', () => {
  const team = shifts.map(({ zone }) => ({ zone, lo: 0, hi: 1440 }))
  const days = series('2026-03-02', 90, team, 4)
  const { weeks, fits } = compareWeeks(days, 9)
  assert.equal(fits, 4)
  assert.equal(weeks[0].meeting.local[1].start.date, '2026-03-01')
  assert.equal(weeks[0].meeting.local[1].start.time, '23:30')
  assert.equal(weeks[1].meeting.local[1].start.time, '00:30')
  assert.deepEqual(weeks[1].changes[1], { start: 60, end: 60 })
})

test('a fall fold during the meeting shifts only its end and detects the interior conflict', () => {
  const team = shifts.map(({ zone }) => ({ zone, lo: 0, hi: 1440 }))
  team[0] = { zone: cities['New York'], lo: 90, hi: 180 }
  const days = series('2026-10-25', 60, team, 4)
  const { weeks } = compareWeeks(days, 11)
  assert.deepEqual(weeks[1].changes[1], { start: 0, end: -60 })
  const fold = weeks[1].meeting.local[1]
  assert.equal(fold.start.time, '01:30')
  assert.equal(fold.end.time, '01:30')
  assert.equal(fold.outside.time, '01:00')
  assert.equal(weeks[1].meeting.shared, false)
  assert.deepEqual(weeks[2].changes[1], { start: -60, end: -60 })
})

test('changing start, inspecting a date and extending to six weeks reuse verified columns', () => {
  let calls = 0
  const { dayFor } = createPlanner((utc, zone) => {
    calls++
    return localMinutes(utc, zone)
  })
  const dates = weekDates(utcDay(marchExample.date), 6)
  const first = dates.slice(0, 4).map((utc) => dayFor(utc, 60, shifts))
  assert.equal(calls, 16)
  const days = dates.map((utc) => dayFor(utc, 60, shifts))
  assert.equal(first[3], days[3])
  assert.equal(calls, 24)
  for (let i = 0; i < starts.length; i++) {
    const checked = compareWeeks(days, i)
    assert.equal(checked.weeks[2].meeting, dayFor(dates[2], 60, shifts)[i])
    assert.ok(checked.common.every((start) => days.every((day) => day[start].shared)))
  }
  assert.equal(calls, 24)
  const longer = dayFor(dates[2], 90, shifts)
  assert.notEqual(longer, days[2])
  const late = shifts.map((shift) => ({ ...shift, hi: 1440 }))
  assert.notEqual(dayFor(dates[2], 90, late), longer)
  assert.equal(calls, 24)
})
