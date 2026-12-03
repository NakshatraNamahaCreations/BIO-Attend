// ATTLOG body: one punch per line, tab separated
//   PIN \t YYYY-MM-DD HH:MM:SS \t state \t verify \t workcode ...
const TS = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;

// Reject impossible timestamps (e.g. 2026-02-30) here. If one failed while saving, the whole
// batch would fail, and the device would re-send that same batch forever.
function isRealTimestamp(text) {
  const m = TS.exec(text);
  if (!m) return false;
  const [y, mo, d, h, mi, s] = m.slice(1).map(Number);
  if (h > 23 || mi > 59 || s > 59) return false;
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

function toSmallInt(value) {
  const n = parseInt(value, 10);
  return Number.isInteger(n) && n >= 0 && n <= 32767 ? n : null;
}

function parseAttlog(body) {
  if (typeof body !== 'string') return [];
  const out = [];
  for (const line of body.split(/\r?\n/)) {
    const raw = line.trim();
    if (!raw) continue;
    const [pin, time, state, verify] = raw.split('\t').map((f) => f.trim());
    if (!pin || pin.length > 32 || !isRealTimestamp(time)) continue;
    out.push({
      empCode: pin,
      localTime: time,
      state: toSmallInt(state),
      verify: toSmallInt(verify),
      raw,
    });
  }
  return out;
}

module.exports = { parseAttlog };
