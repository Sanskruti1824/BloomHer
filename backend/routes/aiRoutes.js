import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { body } from 'express-validator';
import { checkAIModel, deleteConversation, getAIStatus, getConversation, listConversations, sendChatMessage } from '../controllers/aiController.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { authenticate } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';

const router = Router();
const chatLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20, standardHeaders: true, legacyHeaders: false, message: { success: false, error: { message: 'You have sent several messages in a short time. Please wait a few minutes before trying again.' } } });
const modelCheckLimiter = rateLimit({ windowMs: 60 * 1000, max: 3, standardHeaders: true, legacyHeaders: false, message: { success: false, error: { code: 'MODEL_CHECK_RATE_LIMITED', message: 'Several model availability checks were just requested. Please wait a minute before checking again.' } } });
router.use(authenticate);
router.get('/status', getAIStatus);
router.get('/model-status', modelCheckLimiter, asyncHandler(checkAIModel));
router.post('/chat', chatLimiter,
  body('message').isString().withMessage('Enter a message to continue.').bail().trim().isLength({ min: 1, max: 2000 }).withMessage('Messages must be between 1 and 2,000 characters.'),
  body('conversationId').optional().isMongoId().withMessage('Conversation ID is invalid.'),
  body('personalizedContext').optional().custom((value) => typeof value === 'boolean').withMessage('Personalized context must be enabled or disabled.'),
  validateRequest,
  asyncHandler(sendChatMessage),
);
router.get('/conversations', asyncHandler(listConversations));
router.get('/conversations/:id', asyncHandler(getConversation));
router.delete('/conversations/:id', asyncHandler(deleteConversation));
export default router;
