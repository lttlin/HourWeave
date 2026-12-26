import assert from 'node:assert/strict'
import test from 'node:test'
import core from '../core.js'

const { pad, clock, utcDay, localMinutes, workdayValid, ranges, schedule, calendar, iso,
  starts, durations } = core
const cities = ['America/New_York', 'Europe/London', 'Europe/Berlin']
const summer = utcDay('2026-07-01')

test('UTC date validation rejects empty, invalid, normalized and out-of-range dates', () => {
  for (const value of ['', null, '2026-2-01', '2026-02-29', '2026-04-31', '2024-13-01',
    '2024-00-01', '2024-01-00', '1969-12-31', '2100-01-01', '2024-01-01T00:00Z'])
    assert.equal(utcDay(value), null, String(value))
  assert.equal(utcDay('1970-01-01'), 0)
  assert.equal(iso(utcDay('2024-02-29')), '20240229T000000Z')
  assert.equal(iso(utcDay('2099-12-31')), '20991231T000000Z')
})

test('original city conversion, hour boundaries and formatting', () => {
  assert.equal(localMinutes(summer, 'Asia/Kolkata')[0].time, '05:30')
  assert.equal(localMinutes(summer, 'America/New_York')[0].date, '2026-06-30')
  const day = ranges(localMinutes(summer, 'UTC'), 60, 540, 1020)
  assert.ok(day[28].fits)
  assert.ok(day[32].fits)
  assert.ok(!day[33].fits)
  assert.equal(iso(summer), '20260701T000000Z')
  assert.equal(pad(1), '01')
  assert.deepEqual(starts.map(clock).slice(-2), ['23:00', '23:30'])
  assert.equal(clock(1440), '24:00')
})

test('duration changes which half-hour starts fit in Mumbai, including exact close', () => {
  const minutes = localMinutes(summer, 'Asia/Kolkata')
  for (const duration of [30, 60, 90]) {
    const day = ranges(minutes, duration, 570, 1020)
    assert.equal(day.length, 48)
    const fits = day.filter((item) => item.fits)
    assert.equal(fits[0].start.time, '09:30')
    assert.equal(fits.at(-1).end.time, '17:00')
    assert.equal(fits.length, (1020 - 570 - duration) / 30 + 1)
  }
  assert.equal(ranges(minutes, 90, 540, 1020)[20].end.time, '17:00')
  assert.equal(ranges(minutes, 90, 540, 1020)[21].fits, false)
})

test('New York and Europe switch on different dates in March', () => {
  const early = schedule(utcDay('2026-03-01'), 60, 540, 1020, cities)
  const late = schedule(utcDay('2026-03-16'), 60, 540, 1020, cities)
  const times = (day) => day[28].local.map(({ start }) => start.time)
  assert.deepEqual(times(early), ['14:00', '09:00', '14:00', '15:00'])
  assert.deepEqual(times(late), ['14:00', '10:00', '14:00', '15:00'])
  assert.deepEqual(late.filter((m) => m.shared).map((m) => m.local[0].start.time),
    ['13:00', '13:30', '14:00', '14:30', '15:00'])
  assert.equal(late[31].count, 2)
  assert.equal(early[27].shared, false)
})

test('spring forward checks real occupied minutes and excludes the end instant', () => {
  const ny = localMinutes(utcDay('2026-03-08'), cities[0])
  const jumped = ranges(ny, 60, 60, 180)[13]
  assert.equal(jumped.start.time, '01:30')
  assert.equal(jumped.end.time, '03:30')
  assert.equal(jumped.start.offset, -300)
  assert.equal(jumped.end.offset, -240)
  assert.equal(jumped.fits, false)
  assert.equal(ranges(ny, 30, 90, 120)[13].fits, true)
  assert.equal(ranges(ny, 60, 90, 210)[13].fits, true)
})

test('fall back catches an out-of-hours interior even when both endpoints fit', () => {
  const ny = localMinutes(utcDay('2026-11-01'), cities[0])
  const repeated = ranges(ny, 60, 90, 120)[11]
  assert.equal(repeated.start.time, '01:30')
  assert.equal(repeated.end.time, '01:30')
  assert.equal(repeated.start.offset, -240)
  assert.equal(repeated.end.offset, -300)
  assert.equal(repeated.fits, false)
  assert.equal(ranges(ny, 90, 60, 120)[11].fits, true)
})

test('a half-hour daylight saving change also preserves elapsed duration', () => {
  const minutes = localMinutes(utcDay('2026-10-03'), 'Australia/Lord_Howe')
  const jump = ranges(minutes, 60, 90, 150)[30]
  assert.deepEqual([jump.start.time, jump.end.time], ['01:30', '03:00'])
  assert.equal(jump.fits, false)
})

test('midnight is a valid end at 24:00, later minutes require an open next day', () => {
  const minutes = localMinutes(summer, 'Asia/Kolkata')
  const untilMidnight = ranges(minutes, 30, 540, 1440)[36]
  assert.equal(untilMidnight.fits, true)
  assert.equal(untilMidnight.end.date, '2026-07-02')
  assert.equal(untilMidnight.end.time, '00:00')
  assert.equal(ranges(minutes, 90, 540, 1440)[36].fits, false)
  assert.equal(ranges(minutes, 90, 0, 1440)[36].fits, true)
})

test('invalid settings and no overlap cannot export, a wider day restores all starts', () => {
  for (const [lo, hi] of [[-1, 60], [540, 540], [0, 0], [1440, 600], [540, -30],
    [540.5, 60], [900, 1441], [0, NaN]]) {
    assert.equal(workdayValid(lo, hi), false)
    assert.deepEqual(schedule(summer, 60, lo, hi, cities), [])
  }
  assert.deepEqual(schedule(null, 30, 0, 1440, cities), [])
  assert.deepEqual(schedule(summer, 0, 0, 1440, cities), [])
  const far = ['America/Los_Angeles', 'Asia/Tokyo', 'Europe/London']
  const blocked = schedule(summer, 60, 540, 1020, far)
  assert.equal(blocked.length, 48)
  assert.ok(blocked.every((m) => !m.shared))
  assert.equal(calendar(blocked[0]), null)
  assert.equal(calendar(undefined), null)
  assert.ok(schedule(summer, 90, 0, 1440, far).every((m) => m.shared))
})

test('ICS uses the selected UTC instants for all durations and year rollover', () => {
  for (const duration of durations) {
    const meeting = schedule(utcDay('2099-12-31'), duration, 0, 1440, cities)[47]
    const data = calendar(meeting, '团队会议', ['纽约', '伦敦', '柏林'], summer)
    const lines = data.split('\r\n')
    assert.equal(lines[0], 'BEGIN:VCALENDAR')
    assert.equal(lines.at(-2), 'END:VCALENDAR')
    assert.equal(lines.at(-1), '')
    assert.ok(lines.includes('DTSTAMP:20260701T000000Z'))
    assert.ok(lines.includes('DTSTART:20991231T233000Z'))
    const end = { 30: '000000', 60: '003000', 90: '010000' }[duration]
    assert.ok(lines.includes('DTEND:21000101T' + end + 'Z'))
    assert.equal(meeting.end - meeting.start, duration * 60000)
    assert.ok(lines.includes('SUMMARY:团队会议'))
    assert.ok(lines.includes('DESCRIPTION:纽约 / 伦敦 / 柏林'))
    assert.doesNotMatch(data, /ATTENDEE|ORGANIZER|METHOD:REQUEST/)
  }
})

test('the two identical local starts in the autumn fold export different UTC events', () => {
  const day = schedule(utcDay('2026-11-01'), 60, 0, 1440, cities)
  const first = calendar(day[11], 'Meeting', [])
  const second = calendar(day[13], 'Meeting', [])
  assert.match(first, /DTSTART:20261101T053000Z\r\nDTEND:20261101T063000Z/)
  assert.match(second, /DTSTART:20261101T063000Z\r\nDTEND:20261101T073000Z/)
})
