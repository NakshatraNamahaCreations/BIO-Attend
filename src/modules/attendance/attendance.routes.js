// Read API for the admin panel. Mounted at /api/attendance.
const crypto = require('crypto');
const express = require('express');
const config = require('../../config');
const svc = require('./attendance.service');

const router = express.Router();

const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();

// The panel's backend sends the shared key in the x-api-key header.
router.use((req, res, next) => {
  if (!config.apiKey) return res.status(503).json({ error: 'API_KEY is not set on the server' });
  const given = req.get('x-api-key') || '';
  if (!crypto.timingSafeEqual(sha(given), sha(config.apiKey))) {
    return res.status(401).json({ error: 'invalid or missing x-api-key' });
  }
  next();
});

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const isDate = (v) => {
  if (typeof v !== 'string' || !DATE.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v; // rejects 2026-02-30
};
const isEmpCode = (v) => typeof v === 'string' && v.length > 0 && v.length <= 32;

// GET /api/attendance/daily?date=2026-12-03&page=1&limit=50
router.get('/daily', async (req, res, next) => {
  try {
    const { date } = req.query;
    if (!isDate(date)) return res.status(400).json({ error: 'date=YYYY-MM-DD is required' });
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(200, Math.max(1, parseInt(req.query.limit, 10) || 50));
    res.json(await svc.listDaily({ date, page, limit }));
  } catch (err) {
    next(err);
  }
});

// GET /api/attendance/employee/101?from=2026-12-01&to=2026-12-31
router.get('/employee/:empCode', async (req, res, next) => {
  try {
    const { empCode } = req.params;
    const { from, to } = req.query;
    if (!isEmpCode(empCode)) return res.status(400).json({ error: 'invalid employee code' });
    if (!isDate(from) || !isDate(to)) {
      return res.status(400).json({ error: 'from=YYYY-MM-DD and to=YYYY-MM-DD are required' });
    }
    res.json(await svc.listEmployeeDays({ empCode, from, to }));
  } catch (err) {
    next(err);
  }
});

// GET /api/attendance/punches?emp_code=101&date=2026-12-03
router.get('/punches', async (req, res, next) => {
  try {
    const { emp_code: empCode, date } = req.query;
    if (!isEmpCode(empCode) || !isDate(date)) {
      return res.status(400).json({ error: 'emp_code and date=YYYY-MM-DD are required' });
    }
    res.json(await svc.listPunches({ empCode, date }));
  } catch (err) {
    next(err);
  }
});

// GET /api/attendance/devices  -> is the machine online?
router.get('/devices', async (req, res, next) => {
  try {
    res.json(await svc.listDevices());
  } catch (err) {
    next(err);
  }
});

module.exports = router;
