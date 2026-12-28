'use strict'

const minuteMs = 60000
const step = 30
const durations = [30, 60, 90]
const starts = Array.from({ length: 1440 / step }, (_, i) => i * step)
const cities = {
  London: 'Europe/London',
  Lisbon: 'Europe/Lisbon',
  Berlin: 'Europe/Berlin',
  'New York': 'America/New_York',
  Toronto: 'America/Toronto',
  Chicago: 'America/Chicago',
  'Los Angeles': 'America/Los_Angeles',
  Dubai: 'Asia/Dubai',
  Mumbai: 'Asia/Kolkata',
  Shanghai: 'Asia/Shanghai',
  Singapore: 'Asia/Singapore',
  Seoul: 'Asia/Seoul',
  Tokyo: 'Asia/Tokyo',
  Sydney: 'Australia/Sydney',
  Auckland: 'Pacific/Auckland',
  'São Paulo': 'America/Sao_Paulo',
}

const nightExample = {
  date: '2026-03-16',
  start: '18:00',
  duration: 90,
  separate: true,
  common: { lo: 540, hi: 1020 },
  places: [
    { city: 'New York', lo: 540, hi: 1020 },
    { city: 'London', lo: 720, hi: 1200 },
    { city: 'Mumbai', lo: 1380, hi: 60 },
  ],
}

const marchExample = {
  date: '2026-03-02',
  start: '15:00',
  duration: 60,
  separate: false,
  common: { lo: 540, hi: 1020 },
  places: ['New York', 'London', 'Berlin'].map((city) => ({ city, lo: 540, hi: 1020 })),
  weeks: 6,
}

function pad(x) {
  return String(x).padStart(2, '0')
}

function clock(minutes) {
  return pad(Math.floor(minutes / 60)) + ':' + pad(minutes % 60)
}

function utcDay(value) {
  if (!/^\d{4}-\d\d-\d\d$/.test(value) || value < '1970-01-01' || value > '2099-12-31')
    return null
  const time = Date.parse(value + 'T00:00:00Z')
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value
    ? time
    : null
}

// Keep each instant on the UTC axis, including the tail of the last meeting.
// Wall clocks can skip minutes, repeat them or change date during a meeting.
function localMinutes(utc, zone) {
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
  return Array.from({ length: starts.at(-1) + Math.max(...durations) + 1 }, (_, i) => {
    const instant = utc + i * minuteMs
    const parts = {}
    for (const part of formatter.formatToParts(instant))
      if (part.type !== 'literal') parts[part.type] = part.value
    const { year, month, day, hour, minute } = parts
    return {
      date: year + '-' + month + '-' + day,
      time: hour + ':' + minute,
      minute: Number(hour) * 60 + Number(minute),
      offset: (Date.UTC(year, month - 1, day, hour, minute) - instant) / minuteMs,
    }
  })
}

function workdayValid(lo, hi) {
  return Number.isInteger(lo) && Number.isInteger(hi) &&
    lo >= 0 && lo < 1440 && hi >= 0 && hi <= 1440 && lo !== hi
}

function ranges(minutes, duration, lo, hi) {
  if (!durations.includes(duration) || !workdayValid(lo, hi)) return []
  return starts.map((start) => {
    const end = start + duration
    // A meeting ending exactly at closing time fits. Its end is not occupied.
    let outside = null
    for (let i = start; i < end; i++) {
      const local = minutes[i]
      // An overnight shift covers both sides of local midnight every day.
      const open = lo < hi
        ? local.minute >= lo && local.minute < hi
        : local.minute >= lo || local.minute < hi
      if (!open) {
        outside = local
        break
      }
    }
    return { start: minutes[start], end: minutes[end], fits: !outside, outside }
  })
}

function schedule(utc, duration, lo, hi, cities, getMinutes = localMinutes) {
  const shifts = cities.map((zone) => ({ zone, lo, hi }))
  return scheduleByCity(utc, duration, shifts, getMinutes)
}

function scheduleByCity(utc, duration, shifts, getMinutes = localMinutes) {
  if (!Number.isFinite(utc) || !durations.includes(duration) || !shifts.length ||
    shifts.some(({ lo, hi }) => !workdayValid(lo, hi))) return []
  const reference = getMinutes(utc, 'UTC')
  const rows = shifts.map(({ zone, lo, hi }) =>
    ranges(getMinutes(utc, zone), duration, lo, hi),
  )
  return starts.map((start, i) => {
    const local = rows.map((row) => row[i])
    const count = local.filter((range) => range.fits).length
    const shared = count === shifts.length
    const end = start + duration
    // The UTC row summarizes the cities. It has no work hours of its own.
    local.unshift({ start: reference[start], end: reference[end], fits: shared })
    return {
      start: utc + start * minuteMs,
      end: utc + end * minuteMs,
      local,
      count,
      shared,
    }
  })
}

// Keep at most six UTC days of conversions and schedules in this page.
// A different start, language or selected occurrence reuses the same columns.
function createPlanner(convert = localMinutes) {
  const minutes = new Map()
  const days = new Map()
  function cached(map, key, limit, compute) {
    const value = map.has(key) ? map.get(key) : compute()
    map.delete(key)
    map.set(key, value)
    if (map.size > limit) map.delete(map.keys().next().value)
    return value
  }
  function minutesFor(utc, zone) {
    return cached(minutes, utc + '/' + zone, 24, () => convert(utc, zone))
  }
  function dayFor(utc, duration, shifts) {
    const key = JSON.stringify([utc, duration, shifts])
    return cached(days, key, 6, () => scheduleByCity(utc, duration, shifts, minutesFor))
  }
  return { minutesFor, dayFor }
}

const weekMs = 7 * 1440 * minuteMs

function weekDates(first, count) {
  if (![4, 6].includes(count) || !Number.isInteger(first) || first < 0 ||
    first % (1440 * minuteMs) !== 0 || first + (count - 1) * weekMs > utcDay('2099-12-31'))
    return []
  return Array.from({ length: count }, (_, i) => first + i * weekMs)
}

function compareWeeks(days, index) {
  if (![4, 6].includes(days.length) || !Number.isInteger(index) || starts[index] === undefined ||
    days.some((day) => day.length !== starts.length)) return null
  const occurrences = days.map((day) => day[index])
  const base = occurrences[0].local
  const weeks = occurrences.map((meeting) => ({
    meeting,
    // At a fixed UTC instant, offset differences are the local clock shifts.
    // Compare both ends independently, even across midnight or a clock change.
    changes: meeting.local.map(({ start, end }, i) => ({
      start: start.offset - base[i].start.offset,
      end: end.offset - base[i].end.offset,
    })),
  }))
  const common = starts.flatMap((_, i) => days.every((day) => day[i].shared) ? [i] : [])
  const nearest = common.reduce((best, i) =>
    best === null || Math.abs(index - i) < Math.abs(index - best) ? i : best, null)
  return { weeks, common, nearest, fits: occurrences.filter((m) => m.shared).length }
}

// Offer only a verified fit. Preserve as much meeting time as possible, then
// prefer the closest start on this UTC date (the earlier one on a tie).
function shorterMeeting(utc, duration, shifts, selected, getMinutes = localMinutes) {
  for (const length of durations.slice().reverse()) {
    if (length >= duration) continue
    const day = scheduleByCity(utc, length, shifts, getMinutes)
    let best = null
    for (const [index, item] of day.entries()) {
      if (!item.shared) continue
      if (best === null || Math.abs(index - selected) < Math.abs(best - selected))
        best = index
    }
    if (best !== null) return { duration: length, index: best }
  }
  return null
}

function iso(t) {
  return new Date(t)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z/, 'Z')
}

function calendar(meeting, summary, names, now = Date.now()) {
  if (!meeting?.shared) return null
  const { start, end } = meeting
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//lttlin//HourWeave//EN',
    'BEGIN:VEVENT',
    'UID:' + iso(start) + '-' + iso(end) + '@lttlin.github.io',
    'DTSTAMP:' + iso(now),
    'DTSTART:' + iso(start),
    'DTEND:' + iso(end),
    'SUMMARY:' + summary,
    'DESCRIPTION:' + names.join(' / '),
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].join('\r\n')
}

if (typeof module !== 'undefined')
  module.exports = {
    pad, clock, utcDay, localMinutes, workdayValid, ranges, schedule, calendar, iso,
    starts, durations, cities, nightExample, marchExample, scheduleByCity, shorterMeeting,
    createPlanner, weekDates, compareWeeks,
  }
