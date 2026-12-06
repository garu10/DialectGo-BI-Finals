import { StatusCodes } from 'http-status-codes';
import { WikiService } from '../services/wiki.service.js';

export const listWiki = async (req, res, next) => {
  try {
    const result = await WikiService.list(req.validatedQuery || req.query);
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

export const createWiki = async (req, res, next) => {
  try {
    const created = await WikiService.create(req.body, req.user.id);
    res.status(StatusCodes.CREATED).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
};

export const updateWiki = async (req, res, next) => {
  try {
    const updated = await WikiService.update(req.params.id, req.body);
    res.status(StatusCodes.OK).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
};

export const reviewWiki = async (req, res, next) => {
  try {
    const reviewed = await WikiService.review(req.params.id, req.body, req.user.id);
    res.status(StatusCodes.OK).json({ success: true, data: reviewed });
  } catch (err) {
    next(err);
  }
};

export const promoteWiki = async (req, res, next) => {
  try {
    const corpusEntry = await WikiService.promoteToCorpus(req.params.id, req.body, req.user.id);
    res.status(StatusCodes.CREATED).json({ success: true, data: corpusEntry });
  } catch (err) {
    next(err);
  }
};

export const deleteWiki = async (req, res, next) => {
  try {
    await WikiService.remove(req.params.id);
    res.status(StatusCodes.OK).json({ success: true, message: 'Wiki submission deleted.' });
  } catch (err) {
    next(err);
  }
};

