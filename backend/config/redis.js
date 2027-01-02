const Redis = require('ioredis');

let client = null;
let ready = false;

function getRedisClient() {
  if (client) return client;

  // Skip Redis on Vercel when no REDIS_URL is set
  if (process.env.VERCEL && !process.env.REDIS_URL) {
    return null;
  }

  const url = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

  client = new Redis(url, {
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    lazyConnect: true,
    retryStrategy(times) {
      if (times > 3) return null;
      return times * 1000;
    },
  });

  client.on('ready', () => {
    ready = true;
    console.log('Redis connected');
  });

  client.on('end', () => {
    ready = false;
  });

  client.on('error', () => {
    ready = false;
  });

  client.connect().catch(() => {
    ready = false;
    console.log('Redis not running, continuing without cache');
  });

  return client;
}

async function getCache(key) {
  if (!ready || !client) return null;
  try {
    const data = await client.get(key);
    return data ? JSON.parse(data) : null;
  } catch (err) {
    return null;
  }
}

async function setCache(key, value, ttl = 60) {
  if (!ready || !client) return false;
  try {
    await client.set(key, JSON.stringify(value), 'EX', ttl);
    return true;
  } catch (err) {
    return false;
  }
}

async function deleteCachePattern(pattern) {
  if (!ready || !client) return 0;
  try {
    const keys = await client.keys(pattern);
    if (keys.length === 0) return 0;
    return await client.del(keys);
  } catch (err) {
    return 0;
  }
}

function getRedisStatus() {
  return {
    connected: ready,
    url: process.env.REDIS_URL ? 'configured' : 'redis://127.0.0.1:6379',
  };
}

module.exports = {
  getRedisClient,
  getCache,
  setCache,
  deleteCachePattern,
  getRedisStatus,
};
