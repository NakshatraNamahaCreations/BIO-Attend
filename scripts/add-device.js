// Allows a device to send punches.   npm run add-device -- <SERIAL> "Office front door"
const db = require('../src/lib/db');

const [serial, name] = process.argv.slice(2);

(async () => {
  if (!serial) {
    console.error('Usage: npm run add-device -- <SERIAL_NUMBER> "<name>"');
    process.exitCode = 1;
    return;
  }
  await db.connect();
  const sn = serial.trim();
  await db.col('biometric_devices').updateOne(
    { _id: sn },
    { $set: { isActive: true, ...(name ? { name } : {}) }, $setOnInsert: { createdAt: new Date() } },
    { upsert: true }
  );
  console.log(`Device ${sn} is allowed. (A running service picks this up within a minute.)`);
})()
  .catch((err) => {
    console.error('Failed:', err.message);
    process.exitCode = 1;
  })
  .finally(() => db.close());
