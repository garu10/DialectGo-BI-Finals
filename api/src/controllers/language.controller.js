import { StatusCodes } from 'http-status-codes';
import { LanguageModel } from '../models/language.model.js';

export const getLanguages = async (_req, res, next) => {
  try {
    const data = await LanguageModel.findAllActive();
    res.status(StatusCodes.OK).json({ success: true, data });
  } catch (err) {
    next(err);
  }
};

