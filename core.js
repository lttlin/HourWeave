'use strict'

const minuteMs = 60000
const step = 30
const durations = [30, 60, 90]
const starts = Array.from({ length: 1440 / step }, (_, i) => i * step)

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
  return Number.isInteger(lo) && Number.isInteger(hi) && 0 <= lo && lo < hi && hi <= 1440
}

function ranges(minutes, duration, lo, hi) {
  if (!durations.includes(duration) || !workdayValid(lo, hi)) return []
  return starts.map((start) => {
    const end = start + duration
    // A meeting ending exactly at closing time fits. Its end is not occupied.
    let fits = true
    for (let i = start; i < end; i++) {
      if (minutes[i].minute < lo || minutes[i].minute >= hi) {
        fits = false
        break
      }
    }
    return { start: minutes[start], end: minutes[end], fits }
  })
}

function schedule(utc, duration, lo, hi, cities, getMinutes = localMinutes) {
  if (!Number.isFinite(utc) || !durations.includes(duration) || !workdayValid(lo, hi))
    return []
  const rows = ['UTC', ...cities].map((zone) =>
    ranges(getMinutes(utc, zone), duration, lo, hi),
  )
  return starts.map((start, i) => {
    const local = rows.map((row) => row[i])
    const count = local.slice(1).filter((range) => range.fits).length
    return {
      start: utc + start * minuteMs,
      end: utc + (start + duration) * minuteMs,
      local,
      count,
      shared: count === cities.length,
    }
  })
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
    starts, durations,
  }
