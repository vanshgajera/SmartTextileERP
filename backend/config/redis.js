const Redis = require('ioredis');

let client = null;
let isReady = false;

const getRedisClient = () => {
  if (client) return client;
  // In Vercel serverless, skip background Redis loop when REDIS_URL is not configured
  if (process.env.VERCEL && !process.env.REDIS_URL) return null;
  const redisUrl = process.env.REDIS_URL || 'redis://127.0.0.1:6379';

  client = new Redis(redisUrl, {
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    lazyConnect: true,
    retryStrategy: (times) => {
      // Gently retry in background without flooding logs during local dev without Redis
      if (times > 3) return null;
      return Math.min(times * 1000, 3000);
    },
  });

  client.on('ready', () => {
    isReady = true;
    console.log('[Redis] Connected & ready');
  });

  client.on('end', () => {
    isReady = false;
  });

  client.on('error', () => {
    isReady = false;
    // Suppress noisy ECONNREFUSED spam when running locally without Redis container
  });

  client.connect().catch(() => {
    isReady = false;
    console.log('[Redis] Offline — running gracefully without cache');
  });

  return client;
};

const getCache = async (key) => {
  if (!isReady || !client) return null;
  try {
    const raw = await client.get(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const setCache = async (key, value, ttlSeconds = 60) => {
  if (!isReady || !client) return false;
  try {
    await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    return true;
  } catch {
    return false;
  }
};

const deleteCachePattern = async (pattern) => {
  if (!isReady || !client) return 0;
  try {
    const keys = await client.keys(pattern);
    if (keys.length) return await client.del(keys);
    return 0;
  } catch {
    return 0;
  }
};

const getRedisStatus = () => ({
  connected: isReady,
  url: process.env.REDIS_URL ? 'configured' : 'redis://127.0.0.1:6379',
});

module.exports = { getRedisClient, getCache, setCache, deleteCachePattern, getRedisStatus };
