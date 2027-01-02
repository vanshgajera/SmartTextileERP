const mongoose = require('mongoose');
const dns = require('dns');

let connectionPromise = null;

async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  const uri = (process.env.MONGO_URI || '').trim();
  if (!uri) {
    throw new Error('MONGO_URI is missing in environment variables');
  }

  // Some Windows networks fail SRV lookups for Atlas links
  if (process.platform === 'win32' && uri.startsWith('mongodb+srv://')) {
    try {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
    } catch (err) {
      // keep default dns if blocked
    }
  }

  connectionPromise = mongoose
    .connect(uri, {
      autoIndex: false,
      serverSelectionTimeoutMS: 10000,
    })
    .then((conn) => {
      console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
      return conn;
    })
    .catch((err) => {
      connectionPromise = null;
      console.error('MongoDB connection error:', err.message);
      if (!process.env.VERCEL) {
        process.exit(1);
      }
      throw err;
    });

  return connectionPromise;
}

mongoose.connection.on('disconnected', () => {
  console.log('MongoDB disconnected');
});

module.exports = connectDB;
