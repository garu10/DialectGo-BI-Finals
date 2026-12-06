import { StatusCodes } from 'http-status-codes';
import { AuthService } from '../services/auth.service.js';

export const login = async (req, res, next) => {
  try {
    const result = await AuthService.login(req.body.email, req.body.password);
    res.status(StatusCodes.OK).json({
      success: true,
      token: result.token,
      data: result,
    });
  } catch (err) {
    next(err);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const profile = await AuthService.getMe(req.user.id);
    res.status(StatusCodes.OK).json({
      success: true,
      data: profile,
    });
  } catch (err) {
    next(err);
  }
};

