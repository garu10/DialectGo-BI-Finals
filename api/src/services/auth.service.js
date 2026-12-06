import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { StatusCodes } from 'http-status-codes';
import { env } from '../config/env.js';
import AppError from '../utils/AppError.js';
import { ProfileModel } from '../models/profile.model.js';

export const AuthService = {
  async login(email, password) {
    const profile = await ProfileModel.findByEmail(email);
    if (!profile || !profile.password_hash) {
      throw new AppError('Invalid email or password.', StatusCodes.UNAUTHORIZED);
    }

    const valid = await bcrypt.compare(password, profile.password_hash);
    if (!valid) {
      throw new AppError('Invalid email or password.', StatusCodes.UNAUTHORIZED);
    }

    if (profile.is_disabled) {
      throw new AppError('This account is disabled.', StatusCodes.FORBIDDEN);
    }

    if (profile.role !== 'admin') {
      throw new AppError('Access denied: Administrator role required.', StatusCodes.FORBIDDEN);
    }

    const token = jwt.sign(
      { id: profile.id, email: profile.email, role: profile.role },
      env.JWT_SECRET,
      { expiresIn: env.JWT_EXPIRES_IN }
    );

    return {
      token,
      user: {
        id: profile.id,
        username: profile.username,
        first_name: profile.first_name,
        last_name: profile.last_name,
        email: profile.email,
        role: profile.role,
      },
    };
  },

  async getMe(userId) {
    const profile = await ProfileModel.findById(userId);
    if (!profile) {
      throw new AppError('Profile not found.', StatusCodes.NOT_FOUND);
    }
    return profile;
  },
};

