// eSSL / ZKTeco ADMS ("iClock") push protocol. Mounted at /iclock.
const express = require('express');
const { parseAttlog } = require('./adms.parser');
const svc = require('./adms.service');

const router = express.Router();
router.use(express.text({ type: () => true, limit: '10mb' })); // device sends plain text, often with no content-type

// ADMS has no real authentication, so only serial numbers listed in biometric_devices get in.
const lastWarned = new Map();
router.use(async (req, res, next) => {
  try {
    const sn = typeof req.query.SN === 'string' ? req.query.SN.trim() : '';
    if (!sn || sn.length > 64) return res.status(403).type('text/plain').send('ERROR');
    if (!(await svc.isActiveDevice(sn))) {
      // Logged (at most once a minute per serial) so you can read your device's real serial here.
      if ((lastWarned.get(sn) || 0) < Date.now() - 60_000) {
        if (lastWarned.size > 1000) lastWarned.clear();
        lastWarned.set(sn, Date.now());
        console.warn(`[adms] rejected unknown device SN=${JSON.stringify(sn)} from ${req.ip}`);
      }
      return res.status(403).type('text/plain').send('ERROR');
    }
    req.deviceSn = sn;
    next();
  } catch (err) {
    next(err);
  }
});

// Handshake: the device asks for its settings.
router.get('/cdata', async (req, res, next) => {
  try {
    await svc.touchDevice(req.deviceSn);
    console.log(`[adms] ${req.deviceSn}: device connected from ${req.ip}`);
    res.type('text/plain').send(
      [
        `GET OPTION FROM: ${req.deviceSn}`,
        'ATTLOGStamp=None', // device uploads its stored history; repeats are dropped by the UNIQUE key
        'OPERLOGStamp=9999',
        'ATTPHOTOStamp=None',
        'ErrorDelay=30',
        'Delay=10',
        'TransTimes=00:00;14:05',
        'TransInterval=1',
        'TransFlag=TransData AttLog',
        'Realtime=1',
        'Encrypt=None',
      ].join('\n')
    );
  } catch (err) {
    next(err);
  }
});

// Data upload. Any reply other than OK makes the device keep the logs and retry,
// so a database error here loses nothing.
router.post('/cdata', async (req, res, next) => {
  try {
    if (String(req.query.table || '').toUpperCase() !== 'ATTLOG') {
      return res.type('text/plain').send('OK'); // OPERLOG, ATTPHOTO, options: acknowledge and ignore
    }
    const rows = parseAttlog(req.body);
    const added = await svc.savePunches(req.deviceSn, rows);
    console.log(`[adms] ${req.deviceSn}: received ${rows.length} punches, ${added} new`);
    res.type('text/plain').send(`OK: ${rows.length}`);
  } catch (err) {
    next(err);
  }
});

// Heartbeat / command poll. No commands are queued, so always OK.
router.get('/getrequest', (req, res) => {
  svc.touchDevice(req.deviceSn).catch((err) => console.error('[adms] touchDevice:', err.message));
  res.type('text/plain').send('OK');
});

router.post('/devicecmd', (req, res) => res.type('text/plain').send('OK'));

// Some firmware calls other paths (ping, registry, ...). Acknowledge them so the device stays connected.
router.use((req, res) => {
  console.log(`[adms] ${req.deviceSn}: unhandled ${req.method} ${req.path} (answered OK)`);
  res.type('text/plain').send('OK');
});

module.exports = router;
