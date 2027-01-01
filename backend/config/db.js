const mongoose = require('mongoose');
const dns = require('dns');

let cachedPromise = null;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  if (cachedPromise) return cachedPromise;

  const uri = (process.env.MONGO_URI || '').trim();
  if (!uri) {
    throw new Error('MONGO_URI environment variable is required (MongoDB Atlas connection string).');
  }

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
      autoIndex: false,
      serverSelectionTimeoutMS: 10000,
    })
    .then((conn) => {
      console.log(`[MongoDB Atlas] Connected: ${conn.connection.host}/${conn.connection.name}`);
      return conn;
    })
    .catch((err) => {
      cachedPromise = null;
      console.error(`[MongoDB Atlas] Connection failed: ${err.message}`);
      if (!process.env.VERCEL) process.exit(1);
      throw err;
    });

  return cachedPromise;
};

mongoose.connection.on('disconnected', () => {
  console.warn('[MongoDB Atlas] Disconnected from database');
});

module.exports = connectDB;
