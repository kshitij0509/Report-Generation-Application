const _ = require('lodash');
const influxService = require('./influx.service');
const redisService = require('./redis.service');

const INTERVAL_MAP = {
  hourly: '1h',
  daily: '1d',
};

async function fetchAggregatedData({ startTime, endTime, interval, operationsList, deviceIdsList, sensorNamesList }) {
  const influxInterval = INTERVAL_MAP[interval];

  const allOperations = [...operationsList];
  if (!allOperations.includes('first')) allOperations.push('first');
  if (!allOperations.includes('last')) allOperations.push('last');

  const timestamps = generateTimestamps(startTime, endTime, interval);
  
  const keyMap = []; 
  for (const deviceId of deviceIdsList) {
    for (const timestamp of timestamps) {
      const key = redisService.buildChunkKey({
        deviceId,
        interval: influxInterval,
        timestamp,
        operations: operationsList
      });
      keyMap.push({ key, deviceId, timestamp });
    }
  }

  const cachedResults = await redisService.getChunks(keyMap.map(k => k.key));
  
  const hits = [];
  const missingBuckets = []; 
  cachedResults.forEach((chunk, index) => {
     if (chunk) {
       hits.push(chunk);
     } else {
       missingBuckets.push(keyMap[index]);
     }
  });

  let combinedData = hits;

  if (missingBuckets.length > 0) {
    const freshData = await influxService.queryAllMetrics(
      startTime, 
      endTime, 
      allOperations,
      operationsList, 
      deviceIdsList, 
      sensorNamesList, 
      influxInterval
    );

    const receivedKeys = new Set(freshData.map(row => redisService.buildChunkKey({
      deviceId: row.device,
      interval: influxInterval,
      timestamp: row.time,
      operations: operationsList
    })));

    const emptyChunks = missingBuckets
      .filter(m => !receivedKeys.has(m.key))
      .map(m => ({
        key: m.key,
        data: { device: m.deviceId, time: m.timestamp, empty: true }
      }));

    const realChunks = freshData.map(row => ({ 
      key: redisService.buildChunkKey({
        deviceId: row.device,
        interval: influxInterval,
        timestamp: row.time,
        operations: operationsList
      }),
      data: row
    }));

    await redisService.setChunks([...realChunks, ...emptyChunks], influxInterval);

    combinedData = [...hits, ...freshData];
  }

  return {
    influxInterval,
    rawData: combinedData.filter(row => !row.empty)
  };
}

function generateTimestamps(start, end, interval) {
  const timestamps = [];
  let current = new Date(start);
  const finish = new Date(end);

  if (interval === 'hourly') {
    current.setUTCMinutes(0, 0, 0, 0);
  } else {
    current.setUTCHours(0, 0, 0, 0);
  }

  while (current <= finish) {
    timestamps.push(current.toISOString());
    if (interval === 'hourly') {
      current.setUTCHours(current.getUTCHours() + 1);
    } else {
      current.setUTCDate(current.getUTCDate() + 1);
    }
  }
  return timestamps;
}

function transformData(data, sensorMap, operations, interval = null, queryStart = null, queryEnd = null) {
  return data.map(row => {
    let startTime, endTime;

    if (row.time === 'Summary') {
      startTime = queryStart;
      endTime = queryEnd;
    } else {
      startTime = row.time;
      const startObj = new Date(row.time);
      if (interval === '1h') {
        startObj.setUTCHours(startObj.getUTCHours() + 1);
      } else if (interval === '1d') {
        startObj.setUTCDate(startObj.getUTCDate() + 1);
      }
      endTime = startObj.toISOString();
    }

    const transformedRow = {
      device: row.device,
      startTime,
      endTime
    };

    Object.keys(sensorMap).forEach(sensorId => {
      const config = sensorMap[sensorId];
      
      operations.forEach(op => {
        const rawKey = `${sensorId}_${op}`; 
        if (row[rawKey] !== undefined) {
          const rawValue = parseFloat(row[rawKey]);
          let scaledValue = (rawValue * config.m) + config.c;
          
          if (config.min !== undefined && scaledValue < config.min) scaledValue = config.min;
          if (config.max !== undefined && scaledValue > config.max) scaledValue = config.max;
          
          const roundedValue = _.round(scaledValue, 2);
          const newKey = `${config.name} ${op}`;
          transformedRow[newKey] = `${roundedValue} ${config.unit}`;
        }
      });

      if (sensorId === 'Water Reading' && row['consumption'] !== undefined) {
          const rawVal = row['consumption'];
          const scaledVal = _.round(rawVal * config.m, 2);
          transformedRow[config.name] = `${scaledVal} ${config.unit}`;
      }
    });

    return transformedRow;
  });
}

module.exports = {
  fetchAggregatedData,
  generateTimestamps,
  transformData,
  INTERVAL_MAP
};
