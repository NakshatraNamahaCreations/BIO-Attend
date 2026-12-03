const test = require('node:test');
const assert = require('node:assert/strict');
const { localToDate, dayStart, nextDay, localDate, localTime } = require('../src/lib/time');

test('IST wall-clock time converts to the right instant and back', () => {
  const d = localToDate('2026-12-03 09:12:44', 'Asia/Kolkata');
  assert.equal(d.toISOString(), '2026-12-03T03:42:44.000Z');
  assert.equal(localTime(d, 'Asia/Kolkata'), '09:12:44');
  assert.equal(localDate(d, 'Asia/Kolkata'), '2026-12-03');
});

test('just after midnight IST belongs to the new day', () => {
  const d = localToDate('2026-12-03 00:10:00', 'Asia/Kolkata');
  assert.equal(d.toISOString(), '2026-12-02T18:40:00.000Z');
  assert.equal(localDate(d, 'Asia/Kolkata'), '2026-12-03');
  assert.equal(localTime(d, 'Asia/Kolkata'), '00:10:00');
});

test('day boundaries', () => {
  assert.equal(dayStart('2026-12-03', 'Asia/Kolkata').toISOString(), '2026-12-02T18:30:00.000Z');
  assert.equal(nextDay('2026-12-31'), '2027-01-01');
  assert.equal(nextDay('2028-02-28'), '2028-02-29');
});

test('zones with daylight saving', () => {
  assert.equal(localToDate('2026-07-01 12:00:00', 'Europe/London').toISOString(), '2026-07-01T11:00:00.000Z');
  assert.equal(localToDate('2026-01-01 12:00:00', 'Europe/London').toISOString(), '2026-01-01T12:00:00.000Z');
  assert.equal(localTime(null, 'Asia/Kolkata'), null);
});
