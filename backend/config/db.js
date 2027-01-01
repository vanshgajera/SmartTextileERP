const mongoose = require('mongoose');
const dns = require('dns');

let cachedPromise = null;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (cachedPromise) return cachedPromise;

  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/smart_textile_erp';
  // Work around Windows ISP DNS servers that block mongodb+srv:// SRV lookups
  if (process.platform === 'win32' && uri.startsWith('mongodb+srv://')) {
    try {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
    } catch {
      // ignore if restricted
    }
  }

  cachedPromise = mongoose
    .connect(uri, {
      autoIndex: false, // keep serverless cold starts fast
      serverSelectionTimeoutMS: 10000,
    })
    .then((conn) => {
      console.log(`[MongoDB] Connected: ${conn.connection.host}/${conn.connection.name}`);
      return conn;
    })
    .catch((err) => {
      cachedPromise = null;
      console.error(`[MongoDB] Connection failed: ${err.message}`);
      if (!process.env.VERCEL) process.exit(1);
      throw err;
    });

  return cachedPromise;
};

mongoose.connection.on('disconnected', () => {
  console.warn('[MongoDB] Disconnected from database');
});

module.exports = connectDB;
