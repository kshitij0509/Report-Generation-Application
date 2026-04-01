require('dotenv').config();

const mqttConfig = {
  host: '127.0.0.1',
  port: 1883,
  qos: 2,
  clientId: 'WaterMeterSubscriber_' + Date.now()
};

module.exports = mqttConfig;
