import assert from 'node:assert/strict'
import test from 'node:test'
import core from '../core.js'
const { slots, available, iso, pad } = core
test('HourWeave · slots available iso pad', () => {
  const t = Date.parse('2026-07-01T00:00:00Z')
  assert.equal(slots(t, 'Asia/Kolkata')[0].time, '05:30')
  assert.equal(slots(t, 'America/New_York')[0].date, '06/30')
  assert.ok(available(14, 9, 17))
  assert.ok(!available(16.5, 9, 17))
  assert.equal(iso(t), '20260701T000000Z')
})
