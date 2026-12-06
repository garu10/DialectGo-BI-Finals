import { Router } from 'express';
import * as WikiController from '../controllers/wiki.controller.js';
import { verifyToken } from '../middlewares/auth.middleware.js';
import { authorizeRole } from '../middlewares/role.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  listWikiQuerySchema,
  promoteWikiSchema,
  reviewWikiSchema,
  upsertWikiSchema,
} from '../validators/wiki.validator.js';

const router = Router();
router.use(verifyToken, authorizeRole('admin'));

router.get('/', validate(listWikiQuerySchema, 'query'), WikiController.listWiki);
router.post('/', validate(upsertWikiSchema), WikiController.createWiki);
router.put('/:id', validate(upsertWikiSchema), WikiController.updateWiki);
router.patch('/:id/review', validate(reviewWikiSchema), WikiController.reviewWiki);
router.post('/:id/promote', validate(promoteWikiSchema), WikiController.promoteWiki);
router.delete('/:id', WikiController.deleteWiki);

export default router;

