import { Router } from 'express';
import { body, query } from 'express-validator';
import {
  createOrSaveDailyLog,
  deleteSymptomLog,
  getSymptomInsights,
  getSymptomLog,
  listSymptomLogs,
  updateSymptomLog,
} from '../controllers/symptomController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { isDateOnly } from '../utils/dateOnly.js';
import { SYMPTOM_NAMES, SYMPTOM_SEVERITIES } from '../utils/symptomOptions.js';

const router = Router();
const dateFilterRules = [
  query('from').optional().isString().bail().custom(isDateOnly).withMessage('Filter start date must be a valid calendar date.'),
  query('to').optional().isString().bail().custom(isDateOnly).withMessage('Filter end date must be a valid calendar date.'),
  query('to').custom((to, { req }) => !to || !req.query?.from || to >= req.query.from)
    .withMessage('Filter end date cannot be earlier than the start date.'),
];
const symptomBodyRules = [
  body('date').custom(isDateOnly).withMessage('Choose a valid date for this symptom log.'),
  body('symptoms').isArray({ min: 1, max: SYMPTOM_NAMES.length }).withMessage('Select at least one symptom.'),
  body('symptoms.*.name').isIn(SYMPTOM_NAMES).withMessage('Choose a symptom from the available list.'),
  body('symptoms.*.severity').isIn(SYMPTOM_SEVERITIES).withMessage('Choose a severity for each symptom.'),
  body('symptoms').custom((symptoms) => Array.isArray(symptoms) && new Set(symptoms.map((item) => item?.name)).size === symptoms.length)
    .withMessage('Each symptom can only be selected once per day.'),
  body('notes').optional({ nullable: true }).isString().withMessage('Notes must be text.').bail().isLength({ max: 1000 }).withMessage('Notes must be 1,000 characters or fewer.'),
];

router.use(authenticate);
router.get('/insights', dateFilterRules, validateRequest, asyncHandler(getSymptomInsights));
router.post('/', ...symptomBodyRules, validateRequest, asyncHandler(createOrSaveDailyLog));
router.get('/', dateFilterRules, validateRequest, asyncHandler(listSymptomLogs));
router.get('/:id', asyncHandler(getSymptomLog));
router.put('/:id', ...symptomBodyRules, validateRequest, asyncHandler(updateSymptomLog));
router.delete('/:id', asyncHandler(deleteSymptomLog));

export default router;
