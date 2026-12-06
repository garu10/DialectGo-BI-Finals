import { Router } from 'express';
import * as DictionaryController from '../controllers/dictionary.controller.js';
import { verifyToken } from '../middlewares/auth.middleware.js';
import { authorizeRole } from '../middlewares/role.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  addPairSchema,
  createEntrySchema,
  duplicateCheckSchema,
  listEntriesQuerySchema,
  listPairsQuerySchema,
  updateEntrySchema,
} from '../validators/dictionary.validator.js';

const router = Router();
router.use(verifyToken, authorizeRole('admin'));

router.get('/', validate(listEntriesQuerySchema, 'query'), DictionaryController.listEntries);
router.get('/pairs', validate(listPairsQuerySchema, 'query'), DictionaryController.listPairs);
router.get('/check-duplicate', validate(duplicateCheckSchema, 'query'), DictionaryController.checkDuplicate);
router.get('/:id', DictionaryController.getEntry);
router.post('/', validate(createEntrySchema), DictionaryController.createEntry);
router.put('/:id', validate(updateEntrySchema), DictionaryController.updateEntry);
router.delete('/:id', DictionaryController.deleteEntry);
router.post('/:id/translations', validate(addPairSchema), DictionaryController.addPair);
router.delete('/:id/translations/:linkId', DictionaryController.removePair);

export default router;

