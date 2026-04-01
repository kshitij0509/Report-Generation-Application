const { createClient } = require('redis');
const redisConfig = require('../config/redis-config');

const TTL_MAP = {
  '1h': 60 * 60 * 12,    
  '1d': 60 * 60 * 24 * 30 
};

let client = null;

async function getClient() {
  if (!client) {
    client = createClient(redisConfig);

    client.on('error', (err) => console.error('Redis error:', err));
    client.on('connect', () => console.log('Redis connected'));

    await client.connect();
  }
  return client;
}

function buildChunkKey({ deviceId, interval, timestamp, operations }) {
  const ops = operations.slice().sort().join(',');
  let timeStr;
  
  if (timestamp === 'Summary') {
    timeStr = 'SUMMARY';
  } else {
    // Normal ISO format for timestamps
    timeStr = new Date(timestamp).toISOString();
  }
  
  return `chunk:${deviceId}:${interval}:${timeStr}:${ops}`;
}

async function getChunks(keys) {
  try {
    if (keys.length === 0) return [];
    const redis = await getClient();
    const values = await redis.mGet(keys);
    return values.map(v => v ? JSON.parse(v) : null);
  } catch (err) {
    console.error('Redis getChunks error:', err.message);
    return keys.map(() => null);
  }
}


async function setChunks(chunks, interval) {
  try {
    if (chunks.length === 0) return;
    const redis = await getClient();
    const ttl = TTL_MAP[interval];

    const pipeline = redis.multi();
    for (const { key, data } of chunks) {
      pipeline.setEx(key, ttl, JSON.stringify(data));
    }
    await pipeline.exec();
  } catch (err) {
    console.error('Redis setChunks error:', err.message);
  }
}

module.exports = { buildChunkKey, getChunks, setChunks };
