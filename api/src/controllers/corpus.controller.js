import { StatusCodes } from 'http-status-codes';
import { CorpusService } from '../services/corpus.service.js';

export const listCorpus = async (req, res, next) => {
  try {
    const result = await CorpusService.list(req.validatedQuery || req.query);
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
    const matches = await CorpusService.checkDuplicates(
      q.source_text,
      q.dialect,
      q.exclude_id
    );
    res.status(StatusCodes.OK).json({ success: true, data: matches });
  } catch (err) {
    next(err);
  }
};

export const createCorpus = async (req, res, next) => {
  try {
    const created = await CorpusService.create(req.body, req.user.id);
    res.status(StatusCodes.CREATED).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
};

export const updateCorpus = async (req, res, next) => {
  try {
    const updated = await CorpusService.update(req.params.id, req.body);
    res.status(StatusCodes.OK).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
};

export const deleteCorpus = async (req, res, next) => {
  try {
    await CorpusService.remove(req.params.id);
    res.status(StatusCodes.OK).json({ success: true, message: 'Corpus entry deleted.' });
  } catch (err) {
    next(err);
  }
};

