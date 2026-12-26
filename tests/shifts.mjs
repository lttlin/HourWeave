import assert from 'node:assert/strict'
import test from 'node:test'
import core from '../core.js'
import i18n from '../i18n.js'

const {
  utcDay, cities, nightExample, localMinutes, schedule, scheduleByCity,
  shorterMeeting, ranges, calendar, workdayValid, starts, clock, durations,
} = core
const day = utcDay(nightExample.date)
const shifts = nightExample.places.map(({ city, lo, hi }) => ({ zone: cities[city], lo, hi }))
const zones = shifts.map(({ zone }) => zone)
const sharedTimes = (meetings) => meetings.filter((m) => m.shared).map((m) => m.local[0].start.time)

test('the example ends exactly when the Mumbai night shift closes on the next date', () => {
  const meetings = scheduleByCity(day, nightExample.duration, shifts)
  assert.equal(meetings.length, 48)
  assert.deepEqual(sharedTimes(meetings), ['17:30', '18:00'])
  const chosen = meetings.find((m) => m.local[0].start.time === nightExample.start)
  assert.equal(chosen.count, 3)
  assert.deepEqual(chosen.local.map(({ start, end }) =>
    [start.date, start.time, end.date, end.time]), [
    ['2026-03-16', '18:00', '2026-03-16', '19:30'],
    ['2026-03-16', '14:00', '2026-03-16', '15:30'],
    ['2026-03-16', '18:00', '2026-03-16', '19:30'],
    ['2026-03-16', '23:30', '2026-03-17', '01:00'],
  ])
  assert.equal(chosen.local[3].start.offset, 330)
  for (const words of Object.values(i18n.languages)) {
    const names = nightExample.places.map(({ city }) =>
      words.names[Object.keys(cities).indexOf(city)])
    const data = calendar(chosen, words.summary, names, day)
    assert.match(data, /DTSTART:20260316T180000Z\r\nDTEND:20260316T193000Z/)
    assert.ok(data.includes('SUMMARY:' + words.summary + '\r\n'))
    assert.ok(data.includes('DESCRIPTION:' + names.join(' / ') + '\r\n'))
    assert.doesNotMatch(data, /ATTENDEE|ORGANIZER|METHOD:REQUEST/)
  }
})

test('tightening one city identifies the first excluded minute and leaves the other previews intact', () => {
  const changed = shifts.map((shift, i) => i === 2 ? { ...shift, hi: 30 } : shift)
  const meetings = scheduleByCity(day, 90, changed)
  assert.deepEqual(sharedTimes(meetings), ['17:30'])
  const blocked = meetings[36]
  assert.equal(blocked.count, 2)
  assert.deepEqual(blocked.local.map((r) => r.fits), [false, true, true, false])
  assert.equal(blocked.local[3].outside.date, '2026-03-17')
  assert.equal(blocked.local[3].outside.time, '00:30')
  assert.equal(calendar(blocked), null)
  assert.equal(scheduleByCity(day, 90, shifts)[36].shared, true)
})

test('all recommended UTC columns agree with local previews and export eligibility', () => {
  for (const duration of durations) {
    const meetings = scheduleByCity(day, duration, shifts)
    for (const [i, meeting] of meetings.entries()) {
      const fits = meeting.local.slice(1).filter((range) => !range.outside).length
      assert.equal(meeting.count, fits)
      assert.equal(meeting.local[0].fits, fits === 3)
      assert.equal(meeting.shared, fits === 3)
      assert.equal(meeting.local[0].start.time, clock(starts[i]))
      assert.equal(meeting.end - meeting.start, duration * 60000)
      assert.equal(Boolean(calendar(meeting, 'Meeting', [], day)), fits === 3)
    }
  }
})

test('overnight hours include both sides of midnight and exclude the daytime gap', () => {
  const minutes = localMinutes(utcDay('2026-12-31'), 'UTC')
  assert.ok(workdayValid(1320, 360))
  const night = ranges(minutes, 90, 1320, 360)
  assert.ok(night[0].fits)
  assert.ok(night[9].fits)
  assert.equal(night[10].outside.time, '06:00')
  assert.equal(night[43].outside.time, '21:30')
  assert.ok(night[44].fits)
  assert.ok(night[47].fits)
  assert.equal(night[47].end.date, '2027-01-01')
  assert.equal(night[47].end.time, '01:00')
  const nearFull = ranges(minutes, 90, 600, 570)[18]
  assert.equal(nearFull.start.time, '09:00')
  assert.equal(nearFull.end.time, '10:30')
  assert.equal(nearFull.outside.time, '09:30')
  assert.equal(nearFull.fits, false)
})

test('shared and separate shifts agree when all city hours match, including overnight', () => {
  for (const [lo, hi] of [[540, 1020], [1380, 120], [0, 1440]]) {
    const same = schedule(day, 60, lo, hi, zones)
    const separate = scheduleByCity(day, 60, zones.map((zone) => ({ zone, lo, hi })))
    assert.deepEqual(same, separate)
  }
})

test('two participants in the same zone can keep independent hours', () => {
  const repeated = [
    { zone: cities.London, lo: 0, hi: 1440 },
    { zone: cities.London, lo: 480, hi: 810 },
    { zone: cities.London, lo: 750, hi: 1020 },
  ]
  const meetings = scheduleByCity(day, 60, repeated)
  assert.deepEqual(sharedTimes(meetings), ['12:30'])
  assert.deepEqual(meetings[26].local.map((r) => r.fits), [false, true, false, true])
  assert.deepEqual(meetings[24].local.map((r) => r.fits), [false, true, true, false])
})

test('an invalid individual shift blocks all results and valid inputs recover', () => {
  const invalid = [...shifts, { zone: cities.Tokyo, lo: 600, hi: 600 }]
  assert.deepEqual(scheduleByCity(day, 60, invalid), [])
  assert.equal(shorterMeeting(day, 90, invalid, 0), null)
  assert.deepEqual(scheduleByCity(day, 60, []), [])
  assert.deepEqual(scheduleByCity(null, 60, shifts), [])
  assert.deepEqual(scheduleByCity(day, 45, shifts), [])
  assert.equal(scheduleByCity(day, 60, shifts)[36].shared, true)
})

test('shorter meeting action selects a verified duration and time, or offers no change', () => {
  const adjusted = [...shifts.slice(0, 2), { ...shifts[2], hi: 1440 }]
  assert.deepEqual(sharedTimes(scheduleByCity(day, 90, adjusted)), [])
  const choice = shorterMeeting(day, 90, adjusted, 36)
  assert.deepEqual(choice, { duration: 60, index: 35 })
  const selected = scheduleByCity(day, choice.duration, adjusted)[choice.index]
  assert.equal(selected.shared, true)
  assert.match(calendar(selected, 'Meeting', zones, day),
    /DTSTART:20260316T173000Z\r\nDTEND:20260316T183000Z/)
  adjusted[2].hi = 1410
  assert.deepEqual(shorterMeeting(day, 90, adjusted, 36), { duration: 30, index: 35 })
  adjusted[2] = { ...adjusted[2], lo: 120, hi: 360 }
  for (const duration of durations)
    assert.equal(shorterMeeting(day, duration, adjusted, 36), null)
})

test('shorter meeting search chooses the nearest start, with earlier UTC start on ties', () => {
  const nights = Array.from({ length: 3 }, () => ({ zone: cities.London, lo: 1380, hi: 90 }))
  assert.deepEqual(shorterMeeting(day, 60, nights, 24), { duration: 30, index: 2 })
  assert.deepEqual(shorterMeeting(day, 60, nights, 25), { duration: 30, index: 46 })
})

test('a night shift spanning the New York spring jump judges real elapsed time', () => {
  const date = utcDay('2026-03-08')
  const ny = { zone: cities['New York'], lo: 1320, hi: 180 }
  const team = [ny, { zone: cities.London, lo: 0, hi: 720 }, { zone: cities.Mumbai, lo: 720, hi: 900 }]
  const exact = scheduleByCity(date, 30, team)[13]
  assert.equal(exact.local[1].end.time, '03:00')
  assert.equal(exact.shared, true)
  const over = scheduleByCity(date, 60, team)[13]
  assert.equal(over.local[1].outside.time, '03:00')
  assert.equal(over.local[1].outside.offset, -240)
  assert.equal(over.shared, false)
  ny.hi = 210
  assert.equal(scheduleByCity(date, 60, team)[13].shared, true)
})

test('a night shift during the New York fold can fail between identical endpoints', () => {
  const date = utcDay('2026-11-01')
  const ny = { zone: cities['New York'], lo: 1320, hi: 90 }
  const team = [ny, { zone: cities.London, lo: 0, hi: 720 }, { zone: cities.Mumbai, lo: 600, hi: 900 }]
  const blocked = scheduleByCity(date, 60, team)[10]
  assert.equal(blocked.local[1].start.time, '01:00')
  assert.equal(blocked.local[1].end.time, '01:00')
  assert.equal(blocked.local[1].outside.time, '01:30')
  assert.equal(blocked.local[1].outside.offset, -240)
  assert.equal(blocked.shared, false)
  ny.hi = 120
  const accepted = scheduleByCity(date, 60, team)[10]
  assert.equal(accepted.local[1].end.offset, -300)
  assert.match(calendar(accepted, 'Team meeting', zones, day),
    /DTSTART:20261101T050000Z\r\nDTEND:20261101T060000Z/)
})
