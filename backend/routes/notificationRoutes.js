import { Router } from 'express';
import { body } from 'express-validator';
import {
  deleteNotification, getNotificationPreferences, listNotifications,
  markAllNotificationsRead, markNotificationRead, updateNotificationPreferences,
} from '../controllers/notificationController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';

const router = Router();
router.use(authenticate);
router.get('/', asyncHandler(listNotifications));
router.patch('/read-all', asyncHandler(markAllNotificationsRead));
router.patch('/:id/read', asyncHandler(markNotificationRead));
router.delete('/:id', asyncHandler(deleteNotification));
router.get('/preferences', asyncHandler(getNotificationPreferences));
router.put('/preferences', [
  body('periodRemindersEnabled').isBoolean(),
  body('periodReminderDays').isArray({ max: 4 }).bail(),
  body('periodReminderDays.*').isIn([1, 2, 3, 5]),
  body('periodReminderDays').custom((days) => Array.isArray(days) && new Set(days).size === days.length).withMessage('Remove duplicate reminder lead times.'),
  body('periodReminderDays').custom((days, { req }) => !req.body.periodRemindersEnabled || (Array.isArray(days) && days.length > 0)).withMessage('Choose at least one lead time or turn period reminders off.'),
  body('symptomRemindersEnabled').isBoolean(),
  body('checkInRemindersEnabled').isBoolean(),
  body('reminderTime').matches(/^([01]\d|2[0-3]):[0-5]\d$/).withMessage('Choose a valid reminder time.'),
  body('timeZone').isString().isLength({ min: 1, max: 64 }).bail().custom((zone) => { try { new Intl.DateTimeFormat('en-US', { timeZone: zone }); return true; } catch { return false; } }).withMessage('Choose a valid time zone.'),
], validateRequest, asyncHandler(updateNotificationPreferences));

export default router;
