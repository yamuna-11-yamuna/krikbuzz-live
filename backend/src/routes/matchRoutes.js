import { Router } from 'express';
import { askTheMatch } from '../controllers/aiController.js';
import { getChatMessages, postChatMessage } from '../controllers/chatController.js';
import {
  getMatchBalls,
  getMatchById,
  listMatches,
  simulateMatch,
} from '../controllers/matchController.js';
import {
  createPrediction,
  getLeaderboard,
  getUserPredictions,
} from '../controllers/predictionController.js';
import { requireAdmin, requireAuth } from '../middleware/auth.js';
import { chatRateLimiter } from '../middleware/rateLimit.js';

const router = Router();

// Public match endpoints
router.get('/', listMatches);
router.get('/:id', getMatchById);
router.get('/:id/balls', getMatchBalls);
router.get('/:id/leaderboard', getLeaderboard);
router.get('/:id/chat', getChatMessages);

// Authenticated fan endpoints
router.get('/:id/predictions', requireAuth, getUserPredictions);
router.post('/:id/predictions', requireAuth, createPrediction);
router.post('/:id/chat', requireAuth, chatRateLimiter.middleware, postChatMessage);

// Ask the Match AI assistant (accessible to everyone viewing the match)
router.post('/:id/ask', askTheMatch);

// Admin-only simulator control endpoint
router.post('/:id/simulate', requireAuth, requireAdmin, simulateMatch);

export default router;
