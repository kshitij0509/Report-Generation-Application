const express = require('express');
const { validateReportQuery } = require('../middleware/report.validator');
const reportController = require('../controllers/report.controller');

const router = express.Router();

// GET / - Generate and download Excel report
router.get('/', validateReportQuery, reportController.getReport);

module.exports = router;
