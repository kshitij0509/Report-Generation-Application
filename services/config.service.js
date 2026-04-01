const fs = require('fs');
const path = require('path');


function getSensorMap() {
  const configPath = path.join(__dirname, '..', 'config', 'water_meter.json');
  
  try {
    const rawData = fs.readFileSync(configPath, 'utf8');
    const config = JSON.parse(rawData);
    
    const sensorMap = {};
    
    //  sensors 
    if (config.sensors && Array.isArray(config.sensors)) {
      config.sensors.forEach(s => {
        sensorMap[s.sensorId] = {
          name: s.sensorName,
        };
      });
    }
    
    //  unitSelected
    if (config.unitSelected) {
      Object.entries(config.unitSelected).forEach(([sensorId, unit]) => {
        if (sensorMap[sensorId]) {
          sensorMap[sensorId].unit = unit;
        }
      });
    }
    
    //  params
    if (config.params) {
      Object.entries(config.params).forEach(([sensorId, paramsArray]) => {
        if (sensorMap[sensorId]) {
          const mParam = paramsArray.find(p => p.paramName === 'm');
          const cParam = paramsArray.find(p => p.paramName === 'c');
          const minParam = paramsArray.find(p => p.paramName === 'min');
          const maxParam = paramsArray.find(p => p.paramName === 'max');
          
          if (mParam) sensorMap[sensorId].m = parseFloat(mParam.paramValue);
          if (cParam) sensorMap[sensorId].c = parseFloat(cParam.paramValue);
          if (minParam) sensorMap[sensorId].min = parseFloat(minParam.paramValue);
          if (maxParam) sensorMap[sensorId].max = parseFloat(maxParam.paramValue);
        }
      });
    }
    
    return sensorMap;
    
  } catch (error) {
    console.error('Error loading water meter config:', error.message);
    return {};
  }
}


function getConfiguredMetrics() {
  const sensorMap = getSensorMap();
  return Object.keys(sensorMap);
}

module.exports = {
  getSensorMap,
  getConfiguredMetrics
};
