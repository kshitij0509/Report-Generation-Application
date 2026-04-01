require('dotenv').config();
const express = require('express');
const reportRouter = require('./routes/report');
const dataRouter   = require('./routes/data');

const app = express();
const PORT = process.env.PORT || 3300;

app.use(express.json());

app.use('/api/report', reportRouter);   // Excel report download
app.use('/api/data',   dataRouter);     // JSON aggregation API

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
