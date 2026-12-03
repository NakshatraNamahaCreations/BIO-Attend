const { MongoClient } = require('mongodb');
const config = require('../config');

let client;
let db;

// Collections:
//   biometric_devices  { _id: serialNo, name, isActive, lastSeenAt, createdAt }
//   attendance_punches { deviceSn, empCode, punchAt, punchState, verifyMode, raw, createdAt }
//   attendance_daily   { empCode, workDate: 'YYYY-MM-DD', firstIn, lastOut, punchCount, workedMinutes }
async function connect() {
  if (db) return db;
  client = new MongoClient(config.mongoUri, { serverSelectionTimeoutMS: 10_000 });
  await client.connect();
  db = client.db(); // database name comes from the URI

  const punches = db.collection('attendance_punches');
  const daily = db.collection('attendance_daily');
  await Promise.all([
    // The device re-sends logs; this unique index drops the repeats.
    punches.createIndex({ deviceSn: 1, empCode: 1, punchAt: 1 }, { unique: true }),
    punches.createIndex({ empCode: 1, punchAt: 1 }),
    daily.createIndex({ empCode: 1, workDate: 1 }, { unique: true }),
    daily.createIndex({ workDate: 1, firstIn: 1 }),
  ]);
  return db;
}

function col(name) {
  if (!db) throw new Error('database is not connected yet');
  return db.collection(name);
}

async function close() {
  if (client) await client.close();
  client = undefined;
  db = undefined;
}

module.exports = { connect, col, close };
