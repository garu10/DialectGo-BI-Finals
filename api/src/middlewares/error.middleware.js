import { StatusCodes } from 'http-status-codes';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

const MYSQL_ERROR_MAP = {
  ER_DUP_ENTRY: { status: StatusCodes.CONFLICT, message: 'A matching record already exists.' },
  ER_NO_REFERENCED_ROW_2: {
    status: StatusCodes.UNPROCESSABLE_ENTITY,
    message: 'Referenced language, user, or parent record does not exist.',
  },
  ER_ROW_IS_REFERENCED_2: {
    status: StatusCodes.CONFLICT,
    message: 'Cannot delete this record because other records reference it.',
  },
  ER_CHECK_CONSTRAINT_VIOLATED: {
    status: StatusCodes.UNPROCESSABLE_ENTITY,
    message: 'Submitted data violates a database integrity check.',
  },
};

export const errorHandler = (err, req, res, _next) => {
  if (err?.code && MYSQL_ERROR_MAP[err.code]) {
    const mapped = MYSQL_ERROR_MAP[err.code];
    return res.status(mapped.status).json({ success: false, message: mapped.message });
  }

  const statusCode = err.statusCode || StatusCodes.INTERNAL_SERVER_ERROR;

  if (statusCode >= 500) {
    logger.error(
      {
        event: 'unhandled_exception',
        url: req.originalUrl,
        method: req.method,
        err: { message: err.message, stack: err.stack },
      },
      'Internal Server Error'
    );
  }

  if (err.isOperational) {
    return res.status(statusCode).json({
      success: false,
      message: err.message,
    });
  }

  return res.status(statusCode).json({
    success: false,
    message: env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
  });
};

