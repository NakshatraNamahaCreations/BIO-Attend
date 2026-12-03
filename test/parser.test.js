const test = require('node:test');
const assert = require('node:assert/strict');
const { parseAttlog } = require('../src/modules/adms/adms.parser');

test('parses fingerprint and face punches', () => {
  const rows = parseAttlog('101\t2026-12-03 09:12:44\t0\t1\t0\n102\t2026-12-03 09:15:01\t0\t15\t0');
  assert.equal(rows.length, 2);
  assert.deepEqual(rows[0], {
    empCode: '101',
    localTime: '2026-12-03 09:12:44',
    state: 0,
    verify: 1,
    raw: '101\t2026-12-03 09:12:44\t0\t1\t0',
  });
  assert.equal(rows[1].verify, 15);
});

test('handles CRLF line endings, blank lines and a trailing newline', () => {
  const rows = parseAttlog('101\t2026-12-03 09:12:44\t0\t15\t0\r\n\r\n101\t2026-12-03 18:40:02\t1\t15\t0\r\n');
  assert.equal(rows.length, 2);
  assert.equal(rows[1].localTime, '2026-12-03 18:40:02');
  assert.equal(rows[1].state, 1);
});

test('skips garbage and impossible timestamps instead of failing the batch', () => {
  const rows = parseAttlog(
    ['hello', '101\t2026-02-30 09:00:00\t0\t1', '101\t2026-12-03 25:00:00\t0\t1', '\t2026-12-03 09:00:00', '103\t2026-12-03 09:00:00'].join('\n')
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].empCode, '103');
  assert.equal(rows[0].state, null);
  assert.equal(rows[0].verify, null);
});

test('non-string body gives no rows', () => {
  assert.deepEqual(parseAttlog(undefined), []);
  assert.deepEqual(parseAttlog({}), []);
});
