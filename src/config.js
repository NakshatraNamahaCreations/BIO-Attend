require('dotenv').config();

const config = {
  host: process.env.HOST || '127.0.0.1',
  port: parseInt(process.env.PORT, 10) || 4000,
  mongoUri: process.env.MONGODB_URI || '',
  // The device sends local time with no offset; this says which zone that is.
  timezone: process.env.DEVICE_TIMEZONE || 'Asia/Kolkata',
  apiKey: process.env.API_KEY || '',
};

module.exports = config;
