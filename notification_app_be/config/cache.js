const Redis = require('ioredis');
require('dotenv').config();

let redisClient = null;
let isRedisConnected = false;
const memoryStore = new Map();

// Initialize Redis client
function initializeCache() {
  const host = process.env.REDIS_HOST || '127.0.0.1';
  const port = parseInt(process.env.REDIS_PORT) || 6379;

  console.log(`Connecting to Redis at ${host}:${port}...`);
  
  redisClient = new Redis({
    host,
    port,
    maxRetriesPerRequest: 1,
    retryStrategy: (times) => {
      // Try to connect once, then fall back to memory
      if (times > 1) {
        console.log("Redis connection failed. Falling back to in-memory caching mode.");
        return null; // Stop retrying
      }
      return 1000;
    }
  });

  redisClient.on('connect', () => {
    isRedisConnected = true;
    console.log("Redis cache connected successfully.");
  });

  redisClient.on('error', (err) => {
    isRedisConnected = false;
    // Suppress spamming Redis error logs after fallback is established
    if (redisClient.status === 'reconnecting') {
      redisClient.disconnect();
    }
  });
}

// Memory fallback get/set/del
function getMemory(key) {
  const record = memoryStore.get(key);
  if (!record) return null;
  if (record.expiry && Date.now() > record.expiry) {
    memoryStore.delete(key);
    return null;
  }
  return record.value;
}

function setMemory(key, value, ttlSeconds) {
  const expiry = ttlSeconds ? Date.now() + (ttlSeconds * 1000) : null;
  memoryStore.set(key, { value, expiry });
}

function delMemory(key) {
  memoryStore.delete(key);
}

// Public API
async function get(key) {
  if (isRedisConnected && redisClient) {
    try {
      const val = await redisClient.get(key);
      return val ? JSON.parse(val) : null;
    } catch (err) {
      console.warn(`Redis GET error for key ${key}, falling back to memory:`, err.message);
      return getMemory(key);
    }
  } else {
    return getMemory(key);
  }
}

async function set(key, value, ttlSeconds = 60) {
  const stringVal = JSON.stringify(value);
  if (isRedisConnected && redisClient) {
    try {
      if (ttlSeconds) {
        await redisClient.set(key, stringVal, 'EX', ttlSeconds);
      } else {
        await redisClient.set(key, stringVal);
      }
    } catch (err) {
      console.warn(`Redis SET error for key ${key}, falling back to memory:`, err.message);
      setMemory(key, value, ttlSeconds);
    }
  } else {
    setMemory(key, value, ttlSeconds);
  }
}

async function del(key) {
  if (isRedisConnected && redisClient) {
    try {
      await redisClient.del(key);
    } catch (err) {
      console.warn(`Redis DEL error for key ${key}, falling back to memory:`, err.message);
      delMemory(key);
    }
  } else {
    delMemory(key);
  }
}

async function flush() {
  if (isRedisConnected && redisClient) {
    try {
      await redisClient.flushall();
    } catch (err) {
      console.warn("Redis FLUSHALL error, clearing memory:", err.message);
      memoryStore.clear();
    }
  } else {
    memoryStore.clear();
  }
}

module.exports = {
  initializeCache,
  get,
  set,
  del,
  flush,
  isUsingRedis: () => isRedisConnected
};
