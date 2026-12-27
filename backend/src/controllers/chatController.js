import { ChatMessage } from '../models/ChatMessage.js';
import { Match } from '../models/Match.js';
import { moderateChatMessage } from '../services/aiService.js';
import { emitToMatch } from '../services/socketService.js';
import { validateChatInput } from '../utils/validators.js';

export async function getChatMessages(req, res, next) {
  try {
    const matchId = String(req.params.id).trim().toLowerCase();
    const match = await Match.findOne({ matchId });
    if (!match) {
      return res.status(404).json({ error: `Match "${matchId}" not found.` });
    }

    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
    const messages = await ChatMessage.find({ matchId })
      .sort({ createdAt: -1 })
      .limit(limit);

    // Return oldest -> newest for natural chat scroll
    messages.reverse();

    return res.status(200).json({
      matchId,
      count: messages.length,
      messages: messages.map((m) => m.toDTO()),
    });
  } catch (err) {
    return next(err);
  }
}

export async function postChatMessage(req, res, next) {
  try {
    const matchId = String(req.params.id).trim().toLowerCase();
    const match = await Match.findOne({ matchId });
    if (!match) {
      return res.status(404).json({ error: `Match "${matchId}" not found.` });
    }

    const validation = validateChatInput(req.body);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    // AI / local moderation BEFORE persisting — abusive messages MUST return HTTP 422
    const moderation = await moderateChatMessage(validation.text);
    if (!moderation.allowed) {
      return res.status(422).json({
        error: 'Message blocked by moderation.',
        reason: moderation.reason,
        flagged: true,
        moderationSource: moderation.source,
      });
    }

    const chatDoc = await ChatMessage.create({
      matchId,
      userId: req.user._id,
      userName: req.user.name,
      userRole: req.user.role,
      text: validation.text,
      moderationStatus: 'approved',
      moderationSource: moderation.source,
    });

    const dto = chatDoc.toDTO();
    emitToMatch(matchId, 'chat:message', dto);

    return res.status(201).json({
      message: dto,
      chat: dto,
    });
  } catch (err) {
    return next(err);
  }
}
