require('dotenv').config();

const influxConfig = {
  host:'localhost',
  port:  8086,
  database:'water_meter_db',
  username: 'root',
  password: 'root'
};

module.exports = influxConfig;
