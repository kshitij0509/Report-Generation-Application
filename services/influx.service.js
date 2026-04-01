const { InfluxDB } = require('influx');
const _ = require('lodash');
const influxConfig = require('../config/influx-config');
const influxDB = new InfluxDB(influxConfig);


const ALL_METRICS = ['Water Reading', 'Flow Rate', 'Temperature', 'Pressure'];

async function queryAllMetrics(startTime, endTime, operations, displayOperations, deviceIds, sensorNames, interval = null) {
  try {
    const startISO = new Date(startTime).toISOString();
    const endISO = new Date(endTime).toISOString();
    
    console.log(`Querying time range: ${startISO} to ${endISO} (Interval: ${interval || 'Total'})`);
    
    const timeIntervals = {};
    const metricsToQuery = getMetricsToQuery(sensorNames);
    const devicesToQuery = deviceIds && deviceIds.length > 0 ? deviceIds : ['water_meter1', 'water_meter4'];

    for (const deviceId of devicesToQuery) {
      if (deviceId === 'water_meter4') {
        // Special handling for string device with manual aggregation
        await queryStringMeasurement(startISO, endISO, displayOperations, operations, [deviceId], sensorNames, timeIntervals, interval);
        continue;
      }

      for (const metric of metricsToQuery) {
        // Always include first and last for Water Reading to support consumption
        const currentOps = (metric === 'Water Reading') 
          ? _.union(operations, ['first', 'last']) 
          : operations;
        
        const opsToQuery = metric === 'Water Reading' ? currentOps : displayOperations;
        const query = buildInfluxQuery(metric, startISO, endISO, opsToQuery, deviceId, interval);
        
        console.log(`Querying ${metric} for ${deviceId}... Query: ${query.substring(0, 100)}...`);
        const result = await influxDB.query(query);
        
        result.forEach(row => processInfluxRow(deviceId, row, metric, timeIntervals, opsToQuery, currentOps, interval));
      }
    }

    // Sort by time, then device
    return _.orderBy(Object.values(timeIntervals), ['time', 'device'], ['asc', 'asc']);
  } catch (error) {
    console.error('Query error:', error.message);
    throw error;
  }
}

function buildInfluxQuery(metric, startISO, endISO, opsToQuery, measurementName, interval = null) {

  const physicalOps = opsToQuery.filter(op => op !== 'consumption');
  const fieldKey = metric.toLowerCase().replace(/\s+/g, '_');
  
  const selectClauses = physicalOps
    .map(op => `${op.toUpperCase()}("${fieldKey}") as ${op}_value`)
    .join(',\n          ');

  const groupBy = interval ? `time(${interval})` : `device_id`;

  return `
    SELECT 
      ${selectClauses}
    FROM "${measurementName}"
    WHERE time >= '${startISO}'
      AND time <= '${endISO}'
    GROUP BY ${groupBy}
    fill(0)
  `;
}

// function buildDeviceFilter(deviceIds) {
//   if (!deviceIds || deviceIds.length === 0) return '';
//   const filterString = deviceIds.map(id => `device_id = '${id}'`).join(' OR ');
//   return ` AND (${filterString})`;
// }

function processInfluxRow(deviceId, row, metric, timeIntervals, opsToQuery, operations, interval = null) {
  // Use a unique key based on device AND time bucket (if interval is used)
  const timeKey = interval ? new Date(row.time).toISOString() : 'TOTAL';
  const key = `${deviceId}_${timeKey}`;
  
  if (!timeIntervals[key]) {
    timeIntervals[key] = { 
      device: deviceId,
      time: interval ? timeKey : 'Summary'
    };
  }

  // Store aggregation values
  let hasData = false;
  opsToQuery.forEach(op => {
    const rawVal = row[`${op}_value`];
    if (rawVal !== null && rawVal !== undefined) {
      const val = parseFloat(rawVal);
      timeIntervals[key][`${metric}_${op}`] = _.round(val, 2);
      hasData = true;
    }
  });


  if (!hasData) {
  }
  
  // Calculate consumption for Water Reading
  if (metric === 'Water Reading' && operations.includes('first') && operations.includes('last')) {
    const firstVal = parseFloat(row.first_value) || 0;
    const lastVal = parseFloat(row.last_value) || 0;
    timeIntervals[key]['consumption'] = _.round(lastVal - firstVal, 2);
  }
}

// Queries raw string data for device 4, converts to float and computes operations in Node.js
async function queryStringMeasurement(startISO, endISO, displayOperations, operations, deviceIds, sensorNames, timeIntervals, interval = null) {
  const metricsToQuery = getMetricsToQuery(sensorNames);

  for (const deviceId of deviceIds) {
    if (deviceId !== 'water_meter4') continue; // Only process string device

    for (const metric of metricsToQuery) {
      // To handle consumption properly, we need 'first' and 'last' in currentOps
      const currentOps = (metric === 'Water Reading') 
        ? _.union(operations, ['first', 'last']) 
        : operations;

      const fieldKey = metric.toLowerCase().replace(/\s+/g, '_');
      const rawQuery = `
        SELECT "${fieldKey}" as value
        FROM "${deviceId}"
        WHERE time >= '${startISO}'
          AND time <= '${endISO}'
      `;

      try {
        const result = await influxDB.query(rawQuery);
        if (result.length === 0) continue;


        let dataGroups = {};
        if (interval) {
          dataGroups = _.groupBy(result, (r) => {
            const date = new Date(r.time);
            if (interval === '1d') {
              // Daily: zero out hours, minutes, seconds → one bucket per day
              date.setUTCHours(0, 0, 0, 0);
            } else {
              // Hourly (1h): zero out minutes and seconds → one bucket per hour
              date.setUTCMinutes(0, 0, 0);
            }
            return date.toISOString();
          });
        } else {
          dataGroups = { 'Summary': result };
        }

        for (const [timeKey, rows] of Object.entries(dataGroups)) {
          const values = rows.map(r => parseFloat(r.value)).filter(v => !isNaN(v));
          if (values.length === 0) continue;

          const key = `${deviceId}_${timeKey}`;
          if (!timeIntervals[key]) {
            timeIntervals[key] = { 
              device: deviceId,
              time: interval ? timeKey : 'Summary'
            };
          }

          const opsToCalculate = metric === 'Water Reading' ? currentOps : displayOperations;
          const physicalOpsToCalculate = opsToCalculate.filter(op => op !== 'consumption');

          physicalOpsToCalculate.forEach(op => {
            let computedVal;
            if (op === 'min')   computedVal = _.min(values);
            if (op === 'max')   computedVal = _.max(values);
            if (op === 'mean')  computedVal = _.mean(values);
            if (op === 'first') computedVal = _.first(values);
            if (op === 'last')  computedVal = _.last(values);
            if (computedVal !== undefined) {
              timeIntervals[key][`${metric}_${op}`] = _.round(computedVal, 2);
            }
          });

          // Consumption for Water Reading
          if (metric === 'Water Reading' && operations.includes('first') && operations.includes('last')) {
            timeIntervals[key]['consumption'] = _.round(_.last(values) - _.first(values), 2);
          }
        }
      } catch (err) {
        console.error(`String measurement query error for ${metric}:`, err.message);
      }
    }
  }
}
function getMetricsToQuery(sensorNames) {
  if (sensorNames && sensorNames.length > 0) {
    // case-insensitive matching for sensor names
    const normalizedInput = sensorNames.map(n => n.toLowerCase().trim());
    return ALL_METRICS.filter(m => normalizedInput.includes(m.toLowerCase().trim()));
  }
  return ALL_METRICS;
}

module.exports = {
  queryAllMetrics,
  ALL_METRICS
};
