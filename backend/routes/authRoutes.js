import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { body } from 'express-validator';
import { login, logout, me, register } from '../controllers/authController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';

const router = Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 10, standardHeaders: true, legacyHeaders: false, message: { success: false, error: { message: 'Too many sign-in attempts. Please wait a few minutes and try again.' } } });
const registerLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 8, standardHeaders: true, legacyHeaders: false, message: { success: false, error: { message: 'Too many account attempts. Please try again later.' } } });

const emailRule = body('email').trim().isEmail().withMessage('Enter a valid email address.').bail().normalizeEmail();

router.post('/register', registerLimiter,
  body('name').trim().isLength({ min: 2, max: 60 }).withMessage('Name must be between 2 and 60 characters.'),
  emailRule,
  body('password').isString().withMessage('Enter a password.').bail().isLength({ min: 10, max: 72 }).withMessage('Use a password between 10 and 72 characters.').bail().custom((password) => Buffer.byteLength(password, 'utf8') <= 72).withMessage('Password must be 72 bytes or fewer.'),
  body('privacyConsent').custom((value) => value === true).withMessage('Please confirm how account information is used to continue.'),
  validateRequest,
  asyncHandler(register),
);

router.post('/login', loginLimiter,
  emailRule,
  body('password').isString().withMessage('Enter your password.').bail().isLength({ min: 1, max: 72 }).withMessage('Password must be 72 characters or fewer.'),
  validateRequest,
  asyncHandler(login),
);

router.post('/logout', authenticate, asyncHandler(logout));
router.get('/me', authenticate, me);

export default router;
