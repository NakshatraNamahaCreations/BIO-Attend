const { col } = require('../../lib/db');
const config = require('../../config');
const { dayStart, nextDay, localTime } = require('../../lib/time');

// Times are returned twice: ISO (UTC) for code, and HH:MM:SS in office time for display.
const toDailyRow = (d) => ({
  emp_code: d.empCode,
  work_date: d.workDate,
  first_in: d.firstIn,
  last_out: d.lastOut,
  login_time: localTime(d.firstIn, config.timezone),
  logout_time: localTime(d.lastOut, config.timezone),
  punch_count: d.punchCount,
  worked_minutes: d.workedMinutes,
});

// Everyone who punched on one day.
async function listDaily({ date, page, limit }) {
  const daily = col('attendance_daily');
  const [docs, total] = await Promise.all([
    daily
      .find({ workDate: date })
      .sort({ firstIn: 1, empCode: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
    daily.countDocuments({ workDate: date }),
  ]);
  return { data: docs.map(toDailyRow), total, page, limit };
}

// One employee across a date range (monthly view).
async function listEmployeeDays({ empCode, from, to }) {
  const docs = await col('attendance_daily')
    .find({ empCode, workDate: { $gte: from, $lte: to } })
    .sort({ workDate: 1 })
    .toArray();
  return { data: docs.map(toDailyRow) };
}

// Every raw punch for one employee on one day.
async function listPunches({ empCode, date }) {
  const tz = config.timezone;
  const docs = await col('attendance_punches')
    .find({ empCode, punchAt: { $gte: dayStart(date, tz), $lt: dayStart(nextDay(date), tz) } })
    .sort({ punchAt: 1 })
    .toArray();
  return {
    data: docs.map((p) => ({
      punch_at: p.punchAt,
      punch_time: localTime(p.punchAt, tz),
      punch_state: p.punchState,
      verify_mode: p.verifyMode,
      device_sn: p.deviceSn,
    })),
  };
}

async function listDevices() {
  const docs = await col('biometric_devices').find().sort({ _id: 1 }).toArray();
  const cutoff = Date.now() - 2 * 60_000;
  return {
    data: docs.map((d) => ({
      serial_no: d._id,
      name: d.name ?? null,
      is_active: d.isActive,
      last_seen_at: d.lastSeenAt ?? null,
      online: Boolean(d.lastSeenAt && d.lastSeenAt.getTime() > cutoff),
    })),
  };
}

module.exports = { listDaily, listEmployeeDays, listPunches, listDevices };
