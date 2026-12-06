import { StatusCodes } from 'http-status-codes';
import { DictionaryService } from '../services/dictionary.service.js';

export const listEntries = async (req, res, next) => {
  try {
    const result = await DictionaryService.listEntries(req.validatedQuery || req.query);
    res.status(StatusCodes.OK).json({
      success: true,
      data: result.rows,
      count: result.total,
      stats: result.stats,
    });
  } catch (err) {
    next(err);
  }
};

export const listPairs = async (req, res, next) => {
  try {
    const result = await DictionaryService.listPairs(req.validatedQuery || req.query);
    res.status(StatusCodes.OK).json({
      success: true,
      data: result.rows,
      count: result.total,
      stats: result.stats,
    });
  } catch (err) {
    next(err);
  }
};

export const checkDuplicate = async (req, res, next) => {
  try {
    const q = req.validatedQuery || req.query;
    const matches = await DictionaryService.checkDuplicates(
      q.term,
      q.language_id,
      q.exclude_id
    );
    res.status(StatusCodes.OK).json({ success: true, data: matches });
  } catch (err) {
    next(err);
  }
};

export const getEntry = async (req, res, next) => {
  try {
    const entry = await DictionaryService.getEntryWithPairs(Number(req.params.id));
    res.status(StatusCodes.OK).json({ success: true, data: entry });
  } catch (err) {
    next(err);
  }
};

export const createEntry = async (req, res, next) => {
  try {
    const created = await DictionaryService.createEntry(req.body, req.user.id);
    res.status(StatusCodes.CREATED).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
};

export const updateEntry = async (req, res, next) => {
  try {
    const updated = await DictionaryService.updateEntry(Number(req.params.id), req.body);
    res.status(StatusCodes.OK).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
};

export const deleteEntry = async (req, res, next) => {
  try {
    await DictionaryService.deleteEntry(Number(req.params.id));
    res.status(StatusCodes.OK).json({ success: true, message: 'Dictionary entry deleted.' });
  } catch (err) {
    next(err);
  }
};

export const addPair = async (req, res, next) => {
  try {
    const pairs = await DictionaryService.addPair(Number(req.params.id), req.body, req.user.id);
    res.status(StatusCodes.CREATED).json({ success: true, data: pairs });
  } catch (err) {
    next(err);
  }
};

export const removePair = async (req, res, next) => {
  try {
    await DictionaryService.removePair(Number(req.params.id), Number(req.params.linkId));
    res.status(StatusCodes.OK).json({ success: true, message: 'Translation pair removed.' });
  } catch (err) {
    next(err);
  }
};

