const config = require('./config');

if (!config.mongoUri) {
  console.error('MONGODB_URI is not set. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

const app = require('./app');
const db = require('./lib/db');

let server;

db.connect().then(
  () => {
    console.log('[db] connected');
    server = app.listen(config.port, config.host, () => {
      console.log(`bio-attend listening on ${config.host}:${config.port} (device timezone ${config.timezone})`);
      if (!config.apiKey) console.warn('API_KEY is not set: /api/attendance will answer 503 until it is.');
    });
  },
  (err) => {
    console.error('[db] cannot connect:', err.message);
    process.exit(1); // pm2 restarts it and tries again
  }
);

function shutdown() {
  const done = () => db.close().finally(() => process.exit(0));
  if (server) server.close(done);
  else done();
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
