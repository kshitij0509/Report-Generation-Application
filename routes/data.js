const express = require('express');
const { validateDataQuery } = require('../middleware/data.validator');
const dataController = require('../controllers/data.controller');

const router = express.Router();

// GET / - Retrieve and transform data from InfluxDB/Redis
router.get('/', validateDataQuery, dataController.getData);

module.exports = router;
