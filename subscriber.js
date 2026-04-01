const mqtt = require('mqtt');
const { InfluxDB } = require('influx');
const mqttConfig = require('./config/mqtt-config');
const { isValidPayload } = require('./middleware/mqtt.validator');
const influxConfig = require('./config/influx-config');
const measurement = process.env.MEASUREMENT_NAME;
const stringMeasurement = process.env.STRING_MEASUREMENT_NAME;
const influxDB = new InfluxDB(influxConfig);
const mqttClient = mqtt.connect(mqttConfig);
const subscribeTopic = 'devicesIn/+/data';




mqttClient.on('connect', () => {
  console.log(' MQTT connected:', mqttConfig.clientId);
  mqttClient.subscribe(subscribeTopic, { qos: 2 }, (error) => {
    if (error) {
      console.error(' Subscribe failed:', error);
    } else {
      console.log(' Subscribed to:', subscribeTopic);
    }
  });
});

mqttClient.on('message', (topic, message) => {
  try {
    const data = JSON.parse(message.toString());
  
    if (!isValidPayload(data)) {
        console.log('Invalid payload received on topic:', topic);
        return; 
    }

    console.log('Received from', data.device);
    saveToInfluxDB(data);
  } catch (error) {
    console.error('JSON Parse error:', error.message);
  }
});

mqttClient.on('error', (error) => {
  console.error(' MQTT error:', error.message);
});

function saveToInfluxDB(data) {
  try {
    const timestamp = Date.now() * 1000000;
    const fields = {};
    data.data.forEach(item => {
      const fieldKey = item.tag.toLowerCase().replace(/\s+/g, '_');
      
      let fieldValue = item.value;
      if (data.device !== 'water_meter4') {
        fieldValue = parseFloat(fieldValue);
      }
      
      fields[fieldKey] = fieldValue;
    });


    const measurementName = data.device;

    const point = {
      measurement: measurementName,
      tags: {
        device_id: data.device
      },
      fields: fields,
      timestamp: timestamp
    };

    influxDB.writePoints([point]).then(() => {
      console.log(' Saved to InfluxDB:', data.device);
    }).catch(error => {
      console.error('InfluxDB error:', error.message);
    });
  } catch (error) {
    console.error(' Error:', error.message);
  }
}

process.on('SIGINT', () => {
  console.log('Shutting down...');
  mqttClient.end();
  process.exit(0);
});
