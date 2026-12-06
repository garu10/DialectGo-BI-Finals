import { Router } from 'express';
import { StatusCodes } from 'http-status-codes';
import { pingDb } from '../config/db.js';
import authRouter from './auth.route.js';
import languageRouter from './language.route.js';
import dictionaryRouter from './dictionary.route.js';
import corpusRouter from './corpus.route.js';
import wikiRouter from './wiki.route.js';

const router = Router();

router.get('/health', async (_req, res, next) => {
  try {
    await pingDb();
    res.status(StatusCodes.OK).json({
      success: true,
      db: 'up',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

router.use('/auth', authRouter);
router.use('/languages', languageRouter);
router.use('/dictionary', dictionaryRouter);
router.use('/corpus', corpusRouter);
router.use('/wiki', wikiRouter);

export default router;
