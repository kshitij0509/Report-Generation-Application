const mqtt = require('mqtt');

const devices = ['water_meter1', 'water_meter4'];
const deviceReadings = {};
let mqttClient;

devices.forEach(device => {
  deviceReadings[device] = Math.random() * 1000;
});

function publishData() {
    const interval = setInterval(() => {
        devices.forEach(devID => {
            const topic = `devicesIn/${devID}/data`;
            console.log('Publishing', devID, 'data...');
            
            deviceReadings[devID] += Math.random() * 5;

            // For water meter 4 send values as strings
            const isStringDevice = devID === 'water_meter4';
            
            const dataPacket = {
                device: devID,
                timestamp: new Date().toISOString(),
                data: [
                    {
                        tag: 'Water Reading',
                        value: isStringDevice ? deviceReadings[devID].toString() : deviceReadings[devID]
                    },
                    {
                        tag: 'Flow Rate',
                        value: isStringDevice ? ((Math.random() * 90) + 10).toString() : (Math.random() * 90) + 10
                    },
                    {
                        tag: 'Temperature',
                        value: isStringDevice ? ((Math.random() * 30) + 10).toString() : (Math.random() * 30) + 10
                    },
                    {
                        tag: 'Pressure',
                        value: isStringDevice ? ((Math.random() * 5) + 1).toString() : (Math.random() * 5) + 1
                    }
                ]
            };

            if (isStringDevice) {
                console.log('STRING Device Data:', devID);
            } else {
                console.log('NUMERIC Device Data:', devID);
            }
            mqttClient.publish(topic, JSON.stringify(dataPacket));
        });
    }, 5000);
}

const mqttconfig = {
    host: '127.0.0.1',
    port: 1883,
    qos: 2
};

mqttconfig.clientId = 'WaterMeter_' + Date.now();
mqttClient = mqtt.connect(mqttconfig);

mqttClient.on('connect', () => {
  console.log('MQTT connected:', mqttClient.options.clientId);
  publishData();
});

mqttClient.on('error', (error) => {
  console.error('MQTT error:', error.message);
});
