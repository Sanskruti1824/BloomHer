import { Router } from 'express';
import { body } from 'express-validator';
import { createCycle, deleteCycle, getCycle, listCycles, updateCycle } from '../controllers/cycleController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { isDateOnly } from '../utils/dateOnly.js';

const router = Router();
const periodDateRules = [
  body('periodStartDate').custom(isDateOnly).withMessage('Enter a valid period start date.'),
  body('periodEndDate').custom(isDateOnly).withMessage('Enter a valid period end date.'),
  body('periodEndDate').custom((endDate, { req }) => isDateOnly(endDate) && isDateOnly(req.body?.periodStartDate) && endDate >= req.body.periodStartDate)
    .withMessage('Period end date cannot be earlier than the start date.'),
];

router.use(authenticate);
router.post('/', ...periodDateRules, validateRequest, asyncHandler(createCycle));
router.get('/', asyncHandler(listCycles));
router.get('/:id', asyncHandler(getCycle));
router.put('/:id', ...periodDateRules, validateRequest, asyncHandler(updateCycle));
router.delete('/:id', asyncHandler(deleteCycle));

export default router;
