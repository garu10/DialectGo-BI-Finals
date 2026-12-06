import { StatusCodes } from 'http-status-codes';
import AppError from '../utils/AppError.js';

export const authorizeRole = (requiredRole) => (req, res, next) => {
  if (!req.user || req.user.role !== requiredRole) {
    return next(new AppError(`Access denied: Requires ${requiredRole} role`, StatusCodes.FORBIDDEN));
  }
  return next();
};

