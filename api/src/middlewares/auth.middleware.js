import jwt from 'jsonwebtoken';
import { StatusCodes } from 'http-status-codes';
import { env } from '../config/env.js';
import AppError from '../utils/AppError.js';

export const verifyToken = (req, res, next) => {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return next(new AppError('Unauthorized: No token provided', StatusCodes.UNAUTHORIZED));
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    req.user = {
      id: decoded.id,
      email: decoded.email,
      role: decoded.role,
    };
    return next();
  } catch (err) {
    const msg = err.name === 'TokenExpiredError'
      ? 'Unauthorized: Token expired'
      : 'Unauthorized: Invalid token';
    return next(new AppError(msg, StatusCodes.UNAUTHORIZED));
  }
};

