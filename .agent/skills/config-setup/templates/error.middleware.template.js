import { logger } from '../utils/logger.js';
import { env } from '../config/env.js';

const errorHandling = (err, req, res, next) => {
    const statusCode = err.statusCode || 500;
    const status = err.status || 'error';

    // Log the error securely on the server
    if (statusCode >= 500) {
        logger.error({
            event: 'unhandled_exception',
            url: req.originalUrl,
            method: req.method,
            err: {
                message: err.message,
                stack: err.stack
            }
        }, 'Internal Server Error Encountered');
    }

    // If it's a trusted operational error, send the message to the client
    if (err.isOperational) {
        return res.status(statusCode).json({
            success: false,
            status,
            message: err.message,
        });
    }

    // Mask internal error details from the client in production
    const clientMessage = env.NODE_ENV === 'production' 
        ? 'Something went very wrong!' 
        : err.message; 

    res.status(statusCode).json({
        success: false,
        status: 'error',
        message: clientMessage,
    });
};

export default errorHandling;
