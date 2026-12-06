import { Router } from 'express';
import { getLanguages } from '../controllers/language.controller.js';
import { verifyToken } from '../middlewares/auth.middleware.js';
import { authorizeRole } from '../middlewares/role.middleware.js';

const router = Router();
router.use(verifyToken, authorizeRole('admin'));

router.get('/', getLanguages);

export default router;

