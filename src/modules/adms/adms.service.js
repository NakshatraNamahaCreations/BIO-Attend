const { col } = require('../../lib/db');
const config = require('../../config');
const { localToDate, dayStart, nextDay } = require('../../lib/time');

// The device polls every few seconds, so cache the whitelist check for a minute.
const DEVICE_CACHE_MS = 60_000;
const deviceCache = new Map();

async function isActiveDevice(sn) {
  const hit = deviceCache.get(sn);
  if (hit && hit.exp > Date.now()) return hit.ok;
  const doc = await col('biometric_devices').findOne({ _id: sn, isActive: true }, { projection: { _id: 1 } });
  const ok = Boolean(doc);
  if (deviceCache.size > 1000) deviceCache.clear(); // unknown serials can't grow this forever
  deviceCache.set(sn, { ok, exp: Date.now() + DEVICE_CACHE_MS });
  return ok;
}

function touchDevice(sn) {
  return col('biometric_devices').updateOne({ _id: sn }, { $set: { lastSeenAt: new Date() } });
}

// Stores the punches, then rebuilds the daily row for each (employee, day) they touch.
// Both steps can be repeated safely: if anything fails the device gets an error and
// re-sends the same batch, which fixes up whatever was left half done.
// Returns how many punches were new.
async function savePunches(sn, rows) {
  if (!rows.length) return 0;
  const tz = config.timezone;
  const now = new Date();

  const result = await col('attendance_punches').bulkWrite(
    rows.map((r) => ({
      updateOne: {
        filter: { deviceSn: sn, empCode: r.empCode, punchAt: localToDate(r.localTime, tz) },
        update: { $setOnInsert: { punchState: r.state, verifyMode: r.verify, raw: r.raw, createdAt: now } },
        upsert: true,
      },
    })),
    { ordered: false }
  );

  await rebuildDaily(rows, tz);
  return result.upsertedCount;
}

// First punch of the day = login, last punch = logout.
async function rebuildDaily(rows, tz) {
  const touched = new Set(rows.map((r) => `${r.empCode}|${r.localTime.slice(0, 10)}`));
  const dates = [...new Set(rows.map((r) => r.localTime.slice(0, 10)))].sort();
  const from = dayStart(dates[0], tz);
  const to = dayStart(nextDay(dates[dates.length - 1]), tz);

  const groups = await col('attendance_punches')
    .aggregate([
      { $match: { empCode: { $in: [...new Set(rows.map((r) => r.empCode))] }, punchAt: { $gte: from, $lt: to } } },
      {
        $group: {
          _id: { empCode: '$empCode', workDate: { $dateToString: { date: '$punchAt', format: '%Y-%m-%d', timezone: tz } } },
          firstIn: { $min: '$punchAt' },
          lastPunch: { $max: '$punchAt' },
          punchCount: { $sum: 1 },
        },
      },
    ])
    .toArray();

  const ops = groups
    .filter((g) => touched.has(`${g._id.empCode}|${g._id.workDate}`))
    .map((g) => {
      const many = g.punchCount > 1;
      return {
        updateOne: {
          filter: { empCode: g._id.empCode, workDate: g._id.workDate },
          update: {
            $set: {
              firstIn: g.firstIn,
              lastOut: many ? g.lastPunch : null,
              punchCount: g.punchCount,
              workedMinutes: many ? Math.round((g.lastPunch - g.firstIn) / 60_000) : null,
            },
          },
          upsert: true,
        },
      };
    });
  if (ops.length) await col('attendance_daily').bulkWrite(ops, { ordered: false });
}

module.exports = { isActiveDevice, touchDevice, savePunches };
