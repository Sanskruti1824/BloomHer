import { Router } from 'express';
import { body } from 'express-validator';
import { createAssessment, deleteAssessment, getAssessment, listAssessments } from '../controllers/assessmentController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';

const router = Router();
const answersRules = [
  body('consentGiven').equals('true').withMessage('Please confirm that you understand and agree before saving this assessment.'),
  body('ageYears').isInt({ min: 15, max: 55 }).withMessage('Enter an age from 15 to 55.'),
  body('yearsSinceMenarche').isIn(['under-1', '1-to-3', 'over-3', 'unsure']).withMessage('Choose an option for time since your first period.'),
  body('menstrualPattern').isIn(['regular', 'irregular', 'no-periods', 'not-sure', 'hormonal-contraception']).withMessage('Choose an option for your menstrual pattern.'),
  body('averageCycleLengthDays').optional({ nullable: true }).isInt({ min: 10, max: 120 }).withMessage('Average cycle length must be 10 to 120 days, or left blank.'),
  body('periodsPerYear').optional({ nullable: true }).isInt({ min: 0, max: 20 }).withMessage('Periods per year must be 0 to 20, or left blank.'),
  body('missedPeriodOver90Days').isIn(['yes', 'no', 'unsure']).withMessage('Answer whether you have had a gap over 90 days.'),
  body('excessFacialHair').isIn(['yes', 'no', 'unsure']).withMessage('Choose an option for unwanted facial hair.'),
  body('acneSeverity').isIn(['none', 'mild', 'moderate', 'severe', 'unsure']).withMessage('Choose an option for acne.'),
  body('scalpHairThinning').isIn(['yes', 'no', 'unsure']).withMessage('Choose an option for scalp hair thinning.'),
  body('familyHistory').isIn(['yes', 'no', 'unsure']).withMessage('Choose an option for family history.'),
  body('existingDiagnosis').isIn(['yes', 'no', 'unsure']).withMessage('Choose an option for previous diagnosis.'),
  body('hormonalContraception').isIn(['yes', 'no', 'unsure']).withMessage('Choose an option for hormonal contraception.'),
  body('activityPattern').isIn(['most-days', 'some-days', 'rarely', 'prefer-not-to-say']).withMessage('Choose an activity option.'),
  body('sleepPattern').isIn(['restful', 'variable', 'often-poor', 'prefer-not-to-say']).withMessage('Choose a sleep option.'),
];

router.use(authenticate);
router.post('/', ...answersRules, validateRequest, asyncHandler(createAssessment));
router.get('/', asyncHandler(listAssessments));
router.get('/:id', asyncHandler(getAssessment));
router.delete('/:id', asyncHandler(deleteAssessment));
export default router;
