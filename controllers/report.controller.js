const reportService = require('../services/report.service');
const dataService = require('../services/data.service');
const fs = require('fs');


async function getReport(req, res) {
  try {
    const { startTime, endTime, operations, deviceIds, sensorNames, useHourly, interval } = req.query;

    const isHourly = useHourly === 'true';
    const opsStr = operations || 'min,max,mean,first,last';
    const operationsList = opsStr.split(',').map(op => op.trim().toLowerCase());
    const deviceIdsList = deviceIds ? deviceIds.split(',').map(id => id.trim()) : null;
    const sensorNamesList = sensorNames ? sensorNames.split(',').map(name => name.trim()) : null;

    const influxInterval = dataService.INTERVAL_MAP[interval] || interval;

    const filePath = await reportService.generateReport(
      startTime, 
      endTime, 
      operationsList, 
      deviceIdsList, 
      sensorNamesList, 
      isHourly, 
      influxInterval
    );

    if (!fs.existsSync(filePath)) {
      return res.status(500).json({ error: 'Failed to generate report file' });
    }

    res.download(filePath, 'water-meter-report.xlsx');
  } catch (error) {
    console.error('Report Generation Error:', error.message);
    res.status(500).json({ error: error.message });
  }
}

module.exports = {
  getReport
};
