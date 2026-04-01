const { query, validationResult } = require('express-validator');

const validateReportQuery = [
  query('startTime')
    .notEmpty().withMessage('startTime is required')
    .isISO8601().withMessage('Invalid date format'),

  query('endTime')
    .notEmpty().withMessage('endTime is required')
    .isISO8601().withMessage('Invalid date format'),

  query('operations')
    .optional()
    .custom((value) => {
      if (!value) return true;
      const allowed = ['min', 'max', 'mean', 'first', 'last'];
      const selectedOps = value.split(',');

      for (let op of selectedOps) {
        if (!allowed.includes(op.trim().toLowerCase())) {
          throw new Error(`Invalid operation: ${op}. Allowed ops: min, max, mean, first, last`);
        }
      }
      return true;
    }),

  query('deviceIds')
    .optional()
    .isString().withMessage('deviceIds must be text'),

  query('sensorNames')
    .optional()
    .isString().withMessage('sensorNames must be text'),

  query('useHourly')
    .optional()
    .isBoolean().withMessage('useHourly must be true or false'),

  query('interval')
    .optional()
    .isString().withMessage('interval must be a string (e.g., 1h, 1d)'),

  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }
    next();
  }
];

module.exports = {
  validateReportQuery
};
