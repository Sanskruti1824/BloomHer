import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { body } from 'express-validator';
import { changePassword, deleteAccount, exportAccountData, getProfile, profileValidation, updateProfile } from '../controllers/profileController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { isDateOnly } from '../utils/dateOnly.js';

const router = Router();
const passwordLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 5, standardHeaders: true, legacyHeaders: false, message: { success: false, error: { message: 'Too many security changes. Please wait before trying again.' } } });
const deletionLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 3, standardHeaders: true, legacyHeaders: false, message: { success: false, error: { message: 'Too many account deletion attempts. Please try again later.' } } });
router.use(authenticate);
router.get('/export', asyncHandler(exportAccountData));
router.get('/', asyncHandler(getProfile));
router.put('/',
  body('name').optional().trim().isLength({ min: 2, max: 60 }).withMessage('Name must be between 2 and 60 characters.'),
  body('displayName').optional().trim().isLength({ max: 60 }).withMessage('Display name must be 60 characters or fewer.'),
  body('dateOfBirth').optional({ nullable: true }).custom((value) => isDateOnly(value) && value <= new Date().toISOString().slice(0, 10)).withMessage('Enter a valid date of birth that is not in the future.'),
  body('healthGoal').optional().isIn(profileValidation.HEALTH_GOALS).withMessage('Choose a listed health-tracking goal.'),
  body().custom((_, { req }) => ['name', 'displayName', 'dateOfBirth', 'healthGoal'].some((key) => Object.hasOwn(req.body, key))).withMessage('Choose at least one profile detail to update.'),
  validateRequest,
  asyncHandler(updateProfile),
);
router.post('/password', passwordLimiter,
  body('currentPassword').isString().isLength({ min: 1, max: 72 }).withMessage('Enter your current password.'),
  body('newPassword').isString().isLength({ min: 10, max: 72 }).withMessage('Use a new password between 10 and 72 characters.').bail().custom((value) => Buffer.byteLength(value, 'utf8') <= 72).withMessage('Password must be 72 bytes or fewer.'),
  validateRequest,
  asyncHandler(changePassword),
);
router.delete('/account', deletionLimiter,
  body('currentPassword').isString().isLength({ min: 1, max: 72 }).withMessage('Enter your current password to delete your account.'),
  body('confirmation').equals('DELETE MY ACCOUNT').withMessage('Type DELETE MY ACCOUNT to confirm.'),
  validateRequest,
  asyncHandler(deleteAccount),
);

export default router;
