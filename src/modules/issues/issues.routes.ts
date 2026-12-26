import { Router } from 'express';
import { issuesController } from './issues.controller';
import { authenticate, authorizeRole } from '../../middleware/auth';
import { validateBody, validateQuery } from '../../middleware/validate';
import {
  createIssueSchema,
  updateIssueSchema,
  getIssuesQuerySchema,
} from './issues.validation';

const router = Router();

// 3. Create Issue - Authenticated (contributor, maintainer)
router.post(
  '/',
  authenticate,
  validateBody(createIssueSchema),
  issuesController.createIssue
);

// 4. Get All Issues - Public (Query Challenge)
router.get(
  '/',
  validateQuery(getIssuesQuerySchema),
  issuesController.getAllIssues
);

// 5. Get Single Issue - Public
router.get(
  '/:id',
  issuesController.getIssueById
);

// 6. Update Issue - Authenticated (Maintainer: any, Contributor: own open issue)
router.patch(
  '/:id',
  authenticate,
  validateBody(updateIssueSchema),
  issuesController.updateIssue
);

// 7. Delete Issue - Authenticated (Maintainer only)
router.delete(
  '/:id',
  authenticate,
  authorizeRole('maintainer'),
  issuesController.deleteIssue
);

export const issuesRoutes = router;

