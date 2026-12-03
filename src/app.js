const express = require('express');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 'loopback'); // nginx on the same machine forwards the real client IP

app.get('/health', (req, res) => res.json({ ok: true }));
app.use('/iclock', require('./modules/adms/adms.routes'));
app.use('/api/attendance', require('./modules/attendance/attendance.routes'));

app.use((req, res) => res.status(404).json({ error: 'not found' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error(`[error] ${req.method} ${req.originalUrl}:`, err.message);
  // Devices only understand plain text; anything that is not "OK" makes them retry later.
  if (req.originalUrl.startsWith('/iclock')) return res.status(status).type('text/plain').send('ERROR');
  res.status(status).json({ error: status >= 500 ? 'internal error' : err.message });
});

module.exports = app;
