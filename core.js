'use strict'
function slots(utc, zone) {
  const f = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
    month: '2-digit',
    day: '2-digit',
  })
  return Array.from({ length: 24 }, (_, i) => {
    const m = Object.fromEntries(
      f.formatToParts(utc + i * 3600000).map((k) => [k.type, k.value]),
    )
    return {
      time: m.hour + ':' + m.minute,
      date: m.month + '/' + m.day,
      h: Number(m.hour) + m.minute / 60,
    }
  })
}
function available(h, a, b) {
  return h >= a && h + 1 <= b
}
function iso(t) {
  return new Date(t)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d+Z/, 'Z')
}
function pad(x) {
  return String(x).padStart(2, '0')
}
if (typeof module !== 'undefined')
  module.exports = { slots, available, iso, pad }
