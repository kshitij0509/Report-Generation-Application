const influxService = require('./influx.service');
const excelService = require('./excel.service');


async function generateReport(startTime, endTime, operations, deviceIds, sensorNames, useHourly = false, interval = null) {
  
  const displayOperations = [...operations];
  
  const allOperations = getRequiredOperations(operations);
  
  const data = await influxService.queryAllMetrics(startTime, endTime, allOperations, displayOperations, deviceIds, sensorNames, interval);
  
  if (data.length === 0) {
    throw new Error('No data found for the specified time range');
  }
  
  const metricsToDisplay = getMetricsToDisplay(sensorNames);
  
  // Export to Excel
  const filePath = await excelService.exportToExcel(
    data, 
    startTime, 
    endTime, 
    allOperations, 
    displayOperations, 
    metricsToDisplay,
    !!interval 
  );
  
  return filePath;
}


function getMetricsToDisplay(sensorNames) {
  if (sensorNames && sensorNames.length > 0) {
    return influxService.ALL_METRICS.filter(m => sensorNames.includes(m));
  }
  return influxService.ALL_METRICS;
}


function getRequiredOperations(baseOperations) {
  const ops = [...baseOperations];
  if (!ops.includes('first')) ops.push('first');
  if (!ops.includes('last')) ops.push('last');
  return ops;
}


module.exports = { generateReport };
