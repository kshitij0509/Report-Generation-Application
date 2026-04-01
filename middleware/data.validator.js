const { query, validationResult } = require('express-validator');

const ALLOWED_OPERATIONS = ['min', 'max', 'mean', 'first', 'last', 'consumption'];
const ALLOWED_INTERVALS  = ['hourly', 'daily'];

const validateDataQuery = [
  query('startTime')
    .notEmpty().withMessage('startTime is required')
    .isISO8601().withMessage('startTime must be a valid ISO 8601 date'),

  query('endTime')
    .notEmpty().withMessage('endTime is required')
    .isISO8601().withMessage('endTime must be a valid ISO 8601 date'),

  query('interval')
    .notEmpty().withMessage('interval is required (hourly | daily)')
    .isIn(ALLOWED_INTERVALS).withMessage(`interval must be one of: ${ALLOWED_INTERVALS.join(', ')}`),

  query('operations')
    .optional()
    .custom((value) => {
      if (!value) return true;
      const ops = value.split(',').map(op => op.trim().toLowerCase());
      for (const op of ops) {
        if (!ALLOWED_OPERATIONS.includes(op)) {
          throw new Error(`Invalid operation: "${op}". Allowed: ${ALLOWED_OPERATIONS.join(', ')}`);
        }
      }
      return true;
    }),

  query('deviceIds')
    .optional()
    .isString().withMessage('deviceIds must be a comma-separated string'),

  query('sensorNames')
    .optional()
    .isString().withMessage('sensorNames must be a comma-separated string'),

  (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ success: false, errors: errors.array() });
    }
    next();
  }
];

module.exports = { validateDataQuery };
