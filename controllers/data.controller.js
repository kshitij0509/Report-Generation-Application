const influxService = require('../services/influx.service');
const configService = require('../services/config.service');
const dataService = require('../services/data.service');
const _ = require('lodash');


async function getData(req, res) {
  try {
    const { startTime, endTime, interval, operations, deviceIds, sensorNames } = req.query;

    const operationsList = operations.split(',').map(op => op.trim().toLowerCase());
    const deviceIdsList = deviceIds ? deviceIds.split(',').map(id => id.trim()) : ['water_meter1', 'water_meter4'];
    const sensorNamesList = sensorNames ? sensorNames.split(',').map(n => n.trim()) : influxService.ALL_METRICS;

    const { rawData, influxInterval } = await dataService.fetchAggregatedData({ startTime,
endTime,interval,operationsList,deviceIdsList,sensorNamesList});

    const sensorMap = configService.getSensorMap();
    const transformedData = dataService.transformData(rawData, sensorMap, operationsList, influxInterval, startTime, endTime);

    return res.json({
      success: true,
      interval,
      startTime,
      endTime,
      totalRows: transformedData.length,
      data: _.orderBy(transformedData, ['time', 'device'], ['asc', 'asc']),
    });
  } catch (error) {
    console.error('Data API error:', error.message);
    return res.status(500).json({ success: false, error: error.message });
  }
}

module.exports = {
  getData
};
