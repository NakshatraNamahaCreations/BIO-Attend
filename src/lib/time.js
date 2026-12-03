// Converts between the device's wall-clock time and real instants, for any IANA zone.

const formatters = new Map();
function formatter(tz) {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(tz, f);
  }
  return f;
}

function parts(date, tz) {
  const p = {};
  for (const { type, value } of formatter(tz).formatToParts(date)) p[type] = value;
  return p;
}

// How far the zone is ahead of UTC at this instant, in milliseconds.
function offsetMs(date, tz) {
  const p = parts(date, tz);
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

// 'YYYY-MM-DD HH:MM:SS' as shown on a clock in `tz`  ->  Date
function localToDate(text, tz) {
  const [y, mo, d, h, mi, s] = text.match(/\d+/g).map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, mi, s);
  const guess = new Date(wall - offsetMs(new Date(wall), tz));
  return new Date(wall - offsetMs(guess, tz)); // second pass settles daylight-saving edges
}

// Start of the calendar day 'YYYY-MM-DD' in `tz`.
const dayStart = (date, tz) => localToDate(`${date} 00:00:00`, tz);

// The calendar day after 'YYYY-MM-DD'.
function nextDay(date) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}

// Date -> 'YYYY-MM-DD' in `tz`
function localDate(date, tz) {
  const p = parts(date, tz);
  return `${p.year}-${p.month}-${p.day}`;
}

// Date -> 'HH:MM:SS' in `tz` (null stays null)
function localTime(date, tz) {
  if (!date) return null;
  const p = parts(date, tz);
  return `${p.hour}:${p.minute}:${p.second}`;
}

module.exports = { localToDate, dayStart, nextDay, localDate, localTime };
