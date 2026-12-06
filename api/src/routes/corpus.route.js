import { Router } from 'express';
import * as CorpusController from '../controllers/corpus.controller.js';
import { verifyToken } from '../middlewares/auth.middleware.js';
import { authorizeRole } from '../middlewares/role.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  duplicateCorpusSchema,
  listCorpusQuerySchema,
  upsertCorpusSchema,
} from '../validators/corpus.validator.js';

const router = Router();
router.use(verifyToken, authorizeRole('admin'));

router.get('/', validate(listCorpusQuerySchema, 'query'), CorpusController.listCorpus);
router.get('/check-duplicate', validate(duplicateCorpusSchema, 'query'), CorpusController.checkDuplicate);
router.post('/', validate(upsertCorpusSchema), CorpusController.createCorpus);
router.put('/:id', validate(upsertCorpusSchema), CorpusController.updateCorpus);
router.delete('/:id', CorpusController.deleteCorpus);

export default router;

